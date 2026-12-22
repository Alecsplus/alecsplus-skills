// Where the things of a holo text stand when the text is drawn again, from the positions its zone of holo carried
// (flowchart-positions.mjs), so that a small change to the text is drawn at once and nothing placed by hand moves:
// - a thing still in the text stands where it stood, found by its name; a card keeps its width when its words change,
//   and when they no longer fit it grows as much as they need, as do a person, Claude and a text: from its centre in a
//   column going down or up, from its left edge in one going sideways, where what stands at its right moves aside as
//   much as it grew wider; when its words take more lines, what is below it comes down as much as it grew taller; its
//   fence grows, and when the column the fence stands in goes sideways what stands at either side of the fence keeps
//   its gap too;
//   with no room there, or with an arrow passing over a thing there when a new place would have none, it is placed as
//   a new thing is;
// - a fence keeps its width when its name changes, and when the name no longer fits it grows as much as the name needs, from its
//   centre or its left edge as a card does; what it holds stays, what stands beside it moves aside as when what it holds makes it
//   grow, and it is never placed as a new thing, since what it holds would lose its place;
// - a thing gone from the text is gone;
// - a new fence around things already drawn wraps them where they stand;
// - a new thing, with what it holds as the first drawing would lay it out (layout.mjs), stands beside what an arrow
//   ties it to: below it if the first drawing puts it below, beside it if beside, with room for the labels of the
//   arrows between them as the first drawing keeps; when that place is taken, or an arrow or a label would pass over
//   something there, the other places beside what ties it are tried, then the bottom of its fence or drawing; when no place is
//   free of arrows and labels passing over things, it stands where the fewest do;
// - what stands below a new thing in the column comes down as much as needed, and a fence grows to hold what is new;
//   what stands beside a fence or legend that grew wider moves aside as much as needed.
// An arrow, or its label, passes over something as the page says it when it draws what stands so far (flowchart-page.mjs).
// Claude moves a thing by hand (moveThing) where the first drawing or a drawing made again put it badly.
import { fencesAround } from './fences.mjs';
import { drawText } from './flowchart-page.mjs';
import { holo } from './holo.mjs';
import { Refusal, sameCrossing } from './refusals.mjs';
import {
  BELOW_LABEL, COLUMN_GAP, FENCE_MARGIN, LANE_GAP, ORIGIN, SIDE_GAP, bounds, directionInside, footprint, headerOf, labelFits, labelRoom, legendFootprint, placeThings, sideGap,
} from './layout.mjs';
import { DIRECTIONS } from './directions.mjs';

const SIDES = ['below', 'right', 'left', 'above'];
const centred = (anchor, { width }) => anchor.x + anchor.width / 2 - width / 2;
// Where a new thing of this size stands on each side of what ties it, `gap` apart when beside it; only below does it
// push down what is under it.
const BESIDE = {
  below: (anchor, size) => ({ x: centred(anchor, size), y: anchor.y + anchor.height + COLUMN_GAP }),
  right: (anchor, size, gap) => ({ x: anchor.x + anchor.width + gap, y: anchor.y }),
  left: (anchor, size, gap) => ({ x: anchor.x - gap - size.width, y: anchor.y }),
  above: (anchor, size) => ({ x: centred(anchor, size), y: anchor.y - COLUMN_GAP - size.height }),
};
const PUSHES_DOWN = new Set(['below']);

const bottomOf = ({ y, height }) => y + height;
const across = (one, other) => one.x < other.x + other.width && other.x < one.x + one.width;
const alongside = (one, other) => one.y < other.y + other.height && other.y < one.y + one.height;
const overlaps = (one, other) => across(one, other) && alongside(one, other);
// A new thing comes down the column into its box: it pushes away what is below as if grown from a line a gap above.
const arrivedAt = (box) => ({ ...box, y: box.y - COLUMN_GAP, height: 0 });
// The ways a thing that grew or moved pushes away what stands beyond it in its container, measured along that way:
// `lead` is the edge of a box facing that way, `trail` the one facing back; `facing` tells what stands in its path.
const DOWN = { lead: bottomOf, trail: ({ y }) => y, facing: across, most: COLUMN_GAP, step: (by) => [0, by] };
const SIDEWAYS = [
  { lead: ({ x, width }) => x + width, trail: ({ x }) => x, facing: alongside, most: SIDE_GAP, step: (by) => [by, 0] },
  { lead: ({ x }) => -x, trail: ({ x, width }) => -(x + width), facing: alongside, most: SIDE_GAP, step: (by) => [-by, 0] },
];
const AWAY = [DOWN, ...SIDEWAYS];
const keepingGap = (away) => ({ ...away, most: Infinity });
// A push: the `ways` of AWAY it moves what stands beyond a thing, each at most its gap, and the push it becomes `into`
// the container a fence that grew in it stands in. A move is the same push in every container.
const MOVING = { ways: AWAY, into: () => MOVING };
// A growth in `container` moves what stands beyond it without bound the ways its column goes, `along`: to both sides
// when `sideways(container)` says the column goes sideways (down, the way of the page, `Sheet.grow` adds in every
// column); a fence that grows in it grows in the container it stands in, by the column there.
const growing = (sideways, container) => {
  const along = sideways(container) ? SIDEWAYS : [];
  return { along, ways: AWAY.map((away) => (along.includes(away) ? keepingGap(away) : away)), into: (outer) => growing(sideways, outer) };
};

const grown = ({ x, y, width, height }, by) => ({ x: x - by, y: y - by, width: width + 2 * by, height: height + 2 * by });

/** Where a thing at the provisional `box` stands from `anchor`, by the first drawing: the side to try first. */
function sideOf(box, anchor) {
  const vertical = box.y >= anchor.y ? 'below' : 'above';
  const horizontal = box.x >= anchor.x + anchor.width ? 'right' : 'left';
  return across(box, anchor) ? vertical : horizontal;
}

const legendKey = (items) => `legend ${items[0].name}`; // a space: no name of a text has one


/**
 * The drawing being made: a box for every thing and legend placed so far, by key (a thing's name, or a legend key).
 * Every change happens on a copy, so a place that is not free leaves nothing behind.
 */
class Sheet {
  constructor(byName, boxes = new Map(), legends = new Map()) {
    this.byName = byName;
    this.boxes = boxes;
    this.legends = legends;
  }

  copy() {
    return new Sheet(this.byName, new Map([...this.boxes].map(([key, box]) => [key, { ...box }])), new Map(this.legends));
  }

  without(key) {
    const trial = this.copy();
    trial.boxes.delete(key);
    return trial;
  }

  // A legend belongs to the drawing, never to a fence (holo-text.mjs refuses one inside a fence).
  containerOf(key) {
    return this.legends.has(key) ? null : this.byName.get(key).parent;
  }

  fencesAround(key) {
    return fencesAround(key, (name) => this.containerOf(name));
  }

  blocksIn(container) {
    return [...this.boxes.keys()].filter((key) => this.containerOf(key) === container);
  }

  under(key) {
    return [...this.boxes.keys()].filter((other) => this.fencesAround(other).includes(key));
  }


  setLegend(items, x, y) {
    this.legends.set(legendKey(items), items);
    this.boxes.set(legendKey(items), { x, y, ...legendFootprint(items) });
  }

  shift(key, dx, dy) {
    [key, ...this.under(key)].forEach((moved) => {
      const box = this.boxes.get(moved);
      Object.assign(box, { x: box.x + dx, y: box.y + dy });
    });
  }

  /** The boxes as they stand now, with `key` back in its box `before`: where things stood before `key` pushed them. */
  standingBefore(key, before) {
    const start = this.copy().boxes;
    start.set(key, before);
    return start;
  }

  /** `key` grew or moved from the box `before`: what stands beyond it moves away to keep the gap it had, and its fence grows. */
  makeRoom(key, before) {
    this.spread(key, this.standingBefore(key, before));
  }

  /**
   * `key` grew from the box `before`: what stood below it comes down as much as it grew taller, and what stood beyond it
   * the ways its column goes, both sideways when `sideways` says its container goes sideways, as much as it grew; the
   * push goes on `growing`.
   */
  grow(key, before, sideways) {
    const start = this.standingBefore(key, before);
    const push = growing(sideways, this.containerOf(key));
    [DOWN, ...push.along].forEach((away) => this.pushAway(key, start, keepingGap(away), push));
    this.growAround(key, start, push);
  }

  /** The fence `key` grew wider from the box `before`: what stood beyond it moves away as when what it holds makes it grow (`growAround`). */
  growFence(key, before, sideways) {
    this.spread(key, this.standingBefore(key, before), growing(sideways, this.containerOf(key)));
  }

  /** `key` moved or grew in the `push` that began with the boxes `start`: what stood beyond it moves away, and its fence grows. */
  spread(key, start, push = MOVING) {
    push.ways.forEach((away) => this.pushAway(key, start, away, push));
    this.growAround(key, start, push);
  }

  /**
   * What stood beyond `key` one way, in its path, when the `push` began (the boxes `start`) moves that way to keep the
   * gap it had then (at most `most`), and spreads the push. What the push itself brought beyond `key` was not beyond
   * it, so is not pushed back.
   */
  pushAway(key, start, { lead, trail, facing, most, step }, push) {
    const box = this.boxes.get(key);
    const line = lead(start.get(key));
    const beyond = this.blocksIn(this.containerOf(key))
      .filter((other) => other !== key && trail(start.get(other)) >= line && facing(this.boxes.get(other), box))
      .sort((one, other) => trail(start.get(one)) - trail(start.get(other)))
      .map((other) => ({ other, gap: Math.min(most, trail(start.get(other)) - line) }));
    for (const { other, gap } of beyond) {
      const by = lead(box) + gap - trail(this.boxes.get(other));
      if (by > 0) {
        this.shift(other, ...step(by));
        this.spread(other, start, push);
      }
    }
  }

  /**
   * The fence `key` is in grows, never shrinks, to hold what it holds with its margin, and makes room in turn, from
   * where things stood when the `push` began (`start`, by default now), the push it becomes in the fence's container.
   */
  growAround(key, start = this.copy().boxes, push = MOVING) {
    const fence = this.containerOf(key);
    if (fence !== null) {
      const box = this.boxes.get(fence);
      const was = { ...box };
      const held = bounds(this.blocksIn(fence).map((inside) => this.boxes.get(inside)));
      const left = Math.min(was.x, held.x - FENCE_MARGIN);
      const right = Math.max(was.x + was.width, held.x + held.width + FENCE_MARGIN);
      Object.assign(box, { x: left, width: right - left, height: Math.max(bottomOf(was), bottomOf(held) + FENCE_MARGIN) - was.y });
      if (box.x !== was.x || box.width !== was.width || box.height !== was.height) this.spread(fence, start, push.into(this.containerOf(fence)));
    }
  }

  /** Whether `key`, just placed, has room: `gap` below the label of its fence (no more than the first drawing keeps) and from what stands beside it, its fences grown over nothing. */
  hasRoom(key, gap = LANE_GAP) {
    const box = this.boxes.get(key);
    const fence = this.containerOf(key);
    const around = this.fencesAround(key);
    const belowLabel = fence === null || box.y >= this.boxes.get(fence).y + headerOf(this.byName.get(fence), Math.min(gap, BELOW_LABEL));
    const apart = this.blocksIn(fence).every((other) => other === key || !overlaps(grown(box, gap), this.boxes.get(other)));
    const fencesApart = around.every((outer) => this.blocksIn(this.containerOf(outer))
      .every((other) => other === outer || !overlaps(this.boxes.get(outer), this.boxes.get(other))));
    return belowLabel && apart && fencesApart;
  }

  /**
   * What the `arrows` (as `readFlowchart` gives them) whose two things stand on the sheet, and their labels, pass over
   * when the page draws what stands on the sheet (`drawText`), as the page says it (`crossings`, holo.mjs).
   */
  crossings(arrows) {
    const things = [...this.byName.values()].filter(({ name }) => this.boxes.has(name));
    const drawn = arrows.filter(({ from, to }) => this.boxes.has(from) && this.boxes.has(to));
    return drawText({ things, arrows: drawn }, { boxes: this.boxes, legends: [] }, holo).crossings();
  }

  /** How many arrows or labels pass over something on the sheet that did not on the sheet whose `crossings` were `before`. */
  countCrossingsAnew(before, arrows) {
    return this.crossings(arrows).filter((crossing) => !before.some(sameCrossing(crossing))).length;
  }

  /** Where something new goes when nothing beside what ties it has room: below everything in `container`, at its left. */
  bottomPlace(container) {
    const held = this.blocksIn(container).map((key) => this.boxes.get(key));
    const fence = container === null ? undefined : this.boxes.get(container);
    const start = fence === undefined ? { x: ORIGIN, y: ORIGIN } : { x: fence.x + FENCE_MARGIN, y: fence.y + headerOf(this.byName.get(container)) };
    const x = fence === undefined && held.length > 0 ? Math.min(...held.map((box) => box.x)) : start.x;
    const y = held.length > 0 ? Math.max(...held.map(bottomOf)) + COLUMN_GAP : start.y;
    return { x, y };
  }

  /** A new fence around things already on the sheet, wrapping them where they stand. */
  wrap(fence) {
    const held = bounds(this.blocksIn(fence.name).map((key) => this.boxes.get(key)));
    const header = headerOf(fence);
    this.boxes.set(fence.name, {
      x: held.x - FENCE_MARGIN, y: held.y - header, width: Math.max(held.width + 2 * FENCE_MARGIN, labelRoom(fence)), height: header + held.height + FENCE_MARGIN,
    });
  }

  /** A new legend entry joins the legend of the drawing, which grows; with none, it starts one at the bottom. Says where. */
  addLegendEntry(entry) {
    const key = this.legends.keys().next().value;
    const was = key === undefined ? this.bottomPlace(null) : this.boxes.get(key);
    const items = key === undefined ? [entry] : [...this.legends.get(key), entry];
    this.setLegend(items, was.x, was.y);
    this.makeRoom(legendKey(items), key === undefined ? arrivedAt(this.boxes.get(legendKey(items))) : was);
    return key === undefined ? atTheBottom(null) : 'in the legend';
  }

  /** The places of the things of the text, in its order, and the legends: what `drawText` draws. */
  places(things) {
    return {
      boxes: new Map(things.filter(({ name }) => this.boxes.has(name)).map(({ name }) => [name, this.boxes.get(name)])),
      legends: [...this.legends].map(([key, items]) => ({ x: this.boxes.get(key).x, y: this.boxes.get(key).y, items })),
    };
  }
}

// The size the words of a kept thing take now, by kind: a card keeps the width it had unless they need more, and so does a
// fence, whose height is that of what it holds. A slot is not in the table: it keeps the size it had. `was` is the box it stands in.
const sizeOfWords = (thing) => { const { width, height } = footprint(thing); return { width, height }; };
const SIZE_NOW = {
  card: (thing, was) => ({ ...sizeOfWords(thing), width: Math.max(was.width, sizeOfWords(thing).width) }),
  person: sizeOfWords, claude: sizeOfWords, text: sizeOfWords, start: sizeOfWords, end: sizeOfWords,
  fence: (fence, was) => ({ width: labelFits(fence, was.width) ? was.width : labelRoom(fence), height: was.height }),
};
const sameSize = (one, other) => one.width === other.width && one.height === other.height;

const atTheBottom = (container) => (container === null ? 'at the bottom' : `at the bottom of ${container}`);

/** Who holds whom in the text: what a fence holds, at any depth, and how deep a thing is. */
function treeOf(things) {
  const parentOf = new Map(things.map(({ name, parent }) => [name, parent]));
  const around = (name) => fencesAround(name, (asked) => parentOf.get(asked));
  return { under: (name) => things.filter((thing) => around(thing.name).includes(name)), depth: (name) => around(name).length };
}

/**
 * A copy of the sheet with a new thing and what it holds, as the first drawing lays them out, its top left corner at
 * `at`; what is below it pushed down when it comes down the column, its fences grown to hold it.
 */
function setNew(sheet, root, at, pushesDown, { layout, tree }) {
  const trial = sheet.copy();
  const from = layout.boxes.get(root.name);
  const [dx, dy] = [at.x - from.x, at.y - from.y];
  [root, ...tree.under(root.name)].forEach(({ name }) => {
    const box = layout.boxes.get(name);
    trial.boxes.set(name, { ...box, x: box.x + dx, y: box.y + dy });
  });
  if (pushesDown) trial.makeRoom(root.name, arrivedAt(trial.boxes.get(root.name)));
  else trial.growAround(root.name);
  return trial;
}

const fewer = (one, other) => (other.crossingsAnew < one.crossingsAnew ? other : one);

/**
 * The sheet with a new thing placed beside what ties it, or at the bottom when nothing beside has room; where it went;
 * and how many arrows or labels pass over something that did not on the sheet whose `crossings` were `before`. The first place with
 * room and none is taken, else the one with the fewest, the first of them.
 */
function placeNew(sheet, root, context, before = sheet.crossings(context.arrows)) {
  const own = new Set([root.name, ...context.tree.under(root.name).map(({ name }) => name)]);
  const siblingOf = (key) => {
    const outer = sheet.containerOf(key);
    return outer === root.parent ? key : outer === null ? undefined : siblingOf(outer);
  };
  const ties = context.arrows.filter(({ from, to }) => own.has(from) !== own.has(to))
    .map((arrow) => ({ arrow, other: own.has(arrow.from) ? arrow.to : arrow.from })).filter(({ other }) => sheet.boxes.has(other))
    .map(({ arrow, other }) => ({ arrow, anchor: siblingOf(other) })).filter(({ anchor }) => anchor);
  const anchors = [...new Set(ties.map(({ anchor }) => anchor))];
  const size = context.layout.boxes.get(root.name);
  const tries = anchors.flatMap((anchor) => {
    const first = sideOf(size, context.layout.boxes.get(anchor));
    const gap = sideGap(ties.filter((tie) => tie.anchor === anchor).map(({ arrow }) => arrow));
    return [first, ...SIDES.filter((side) => side !== first)].map((side) => ({ anchor, side, gap }));
  });
  const placing = (trial, where) => ({ sheet: trial, where, crossingsAnew: trial.countCrossingsAnew(before, context.arrows) });
  const roomy = [];
  const freeFound = () => roomy.at(-1)?.crossingsAnew === 0;
  for (let index = 0; !freeFound() && index < tries.length; index += 1) {
    const { anchor, side, gap } = tries[index];
    const trial = setNew(sheet, root, BESIDE[side](sheet.boxes.get(anchor), size, gap), PUSHES_DOWN.has(side), context);
    if (trial.hasRoom(root.name)) roomy.push(placing(trial, `beside ${anchor}`));
  }
  const noRoom = anchors.length === 0 ? '' : `: no place beside ${anchors.join(', ')} had room`;
  const bottom = () => placing(setNew(sheet, root, sheet.bottomPlace(root.parent), true, context), `${atTheBottom(root.parent)}${noRoom}`);
  return freeFound() ? roomy.at(-1) : [...roomy, bottom()].reduce(fewer);
}

/** Says whether the column of a container goes sideways (`goesSideways`), in the drawing of `context`. */
const sidewaysIn = ({ byName, direction }) => (container) => directionInside(container, byName, direction).goesSideways;

/** The box of a thing that stood in `was` given its `size` now: it keeps its top edge, and its left edge in a column going sideways, else the middle of its top edge. */
const resized = (was, size, goesSideways) => ({ x: goesSideways ? was.x : was.x - (size.width - was.width) / 2, y: was.y, ...size });

/** The sheet with a kept fence given the `size` its name needs now, where it stood (`where` null, as `refit` says it): what it holds stays, what stands beside it moves aside. */
function widenFence(sheet, fence, size, context) {
  const was = sheet.boxes.get(fence.name);
  const sideways = sidewaysIn(context);
  const widened = sheet.copy();
  widened.boxes.set(fence.name, resized(was, size, sideways(fence.parent)));
  widened.growFence(fence.name, was, sideways);
  return { sheet: widened, where: null };
}

/**
 * The sheet with a kept thing given the `size` its words take now, and where it went (null: where it stood). It stands
 * as `resized` puts it: what stands below it, and at its sides in a column going sideways, moves as much as it grew, its fence grows to hold it. A
 * thing that grew stays when it has room there, nothing under it, and no arrow or label passes over something anew;
 * else it is placed as a new thing is, unless it has room where it stood and no new place has fewer arrows or labels
 * passing over something.
 * A thing that only shrank stays.
 */
function refit(sheet, thing, size, context) {
  const was = sheet.boxes.get(thing.name);
  const trial = sheet.copy();
  const sideways = sidewaysIn(context);
  const box = resized(was, size, sideways(thing.parent));
  trial.boxes.set(thing.name, box);
  trial.grow(thing.name, sideways(thing.parent) ? was : { ...box, height: was.height }, sideways);
  const grew = size.width > was.width || size.height > was.height;
  const before = sheet.crossings(context.arrows);
  const stay = { sheet: trial, where: null, crossingsAnew: grew ? trial.countCrossingsAnew(before, context.arrows) : 0 };
  const roomy = !grew || trial.hasRoom(thing.name, 0);
  const elsewhere = roomy && stay.crossingsAnew === 0 ? stay : placeNew(sheet.without(thing.name), thing, context, before);
  return roomy ? fewer(stay, elsewhere) : elsewhere;
}

/**
 * Where the things of a flowchart block (as `readFlowchart` gives them) stand when it is drawn again from the positions `before`
 * (as `readPositionLines` gives them): `{ places, news, stayed, moved }`, with `places` as `placeThings` gives them, for
 * `drawText`, and three lists of what changed, each thing in one:
 * `news` the things the drawing before did not have, `{ name, where }`, in the order they were placed;
 * `stayed` the things the drawing before had whose words changed their size and that stand where they stood,
 * `{ name, was, size }`, the `{ width, height }` they had and the one they have;
 * `moved` the things the drawing before had whose words changed their size and that were placed as new things are,
 * `{ name, where }`;
 * and `kept` the names of the things that stand where the drawing before put them (those of `stayed` among them).
 */
export function placeAgain(text, before) {
  const { things, arrows } = text;
  const byName = new Map(things.map((thing) => [thing.name, thing]));
  const tree = treeOf(things);
  const context = { layout: placeThings(text), tree, arrows, byName, direction: DIRECTIONS[text.direction ?? 'TB'] };
  const kept = new Sheet(byName);
  const standing = things.filter(({ name, kind }) => kind !== 'legend' && before.boxes.get(name)?.kind === kind);
  standing.forEach((thing) => {
    const { x, y, width, height } = before.boxes.get(thing.name);
    kept.boxes.set(thing.name, { x, y, width, height });
  });
  before.legends.map(({ names, x, y }) => ({ x, y, items: names.map((name) => byName.get(name)).filter((thing) => thing?.kind === 'legend') }))
    .filter(({ items }) => items.length > 0).forEach(({ x, y, items }) => kept.setLegend(items, x, y));
  const news = [];
  const wraps = things.filter(({ name, kind }) => kind === 'fence' && !kept.boxes.has(name) && tree.under(name).some((inside) => kept.boxes.has(inside.name)))
    .sort((one, other) => tree.depth(other.name) - tree.depth(one.name));
  wraps.forEach((fence) => {
    kept.wrap(fence);
    news.push({ name: fence.name, where: 'around its things' });
  });
  const stayed = [];
  const moved = [];
  const settled = (current, thing, was, size, settle) => {
    const { sheet: next, where } = settle(current, thing, size, context);
    if (where === null) stayed.push({ name: thing.name, was, size });
    else moved.push({ name: thing.name, where });
    return next;
  };
  const fit = (settle) => (current, thing) => {
    const { width, height } = current.boxes.get(thing.name);
    const was = { width, height };
    const size = SIZE_NOW[thing.kind](thing, was);
    return sameSize(size, was) ? current : settled(current, thing, was, size, settle);
  };
  // The fences last, from the inmost: what they hold may have made them wide enough for their names.
  const fitting = things.filter(({ name, kind }) => kind in SIZE_NOW && kept.boxes.has(name));
  const fitted = fitting.filter(({ kind }) => kind === 'fence').sort((one, other) => tree.depth(other.name) - tree.depth(one.name))
    .reduce(fit(widenFence), fitting.filter(({ kind }) => kind !== 'fence').reduce(fit(refit), kept));
  const roots = things.filter(({ name, kind, parent }) => kind !== 'legend' && !fitted.boxes.has(name) && (parent === null || fitted.boxes.has(parent)));
  const sheet = roots.reduce((current, root) => {
    const { sheet: next, where } = placeNew(current, root, context);
    news.push({ name: root.name, where });
    return next;
  }, fitted);
  const inLegends = new Set([...sheet.legends.values()].flat().map(({ name }) => name));
  things.filter(({ name, kind }) => kind === 'legend' && !inLegends.has(name)).forEach((entry) => news.push({ name: entry.name, where: sheet.addLegendEntry(entry) }));
  const placedNow = new Set(moved.map(({ name }) => name));
  return { places: sheet.places(things), news, stayed, moved, kept: standing.map(({ name }) => name).filter((name) => !placedNow.has(name)) };
}

// The size a thing moved by hand can be given, by kind: a card's height and the size of the rest come from their words.
const GIVEN_SIZE = { card: ['width'], slot: ['width', 'height'], fence: ['width', 'height'] };

function assertMovable(name, thing, size) {
  const takes = ['x', 'y', ...(GIVEN_SIZE[thing?.kind] ?? [])];
  const problem = thing === undefined ? `the text has no thing named "${name}"`
    : `"${name}" is a ${thing.kind}: it takes ${takes.slice(0, -1).join(', ')} and ${takes.at(-1)}`;
  if (thing === undefined || size.length > takes.length - 2) throw new Refusal(`draw.mjs did not move anything: ${problem}`);
}

/**
 * `{ places, arrows }`: the places (as `placeAgain` gives them) with the thing `name` moved by hand: its top left corner
 * to (x, y) and, in `size`, the width a card takes, or the width and height of a fence or slot; the size stays in later
 * drawings. A fence takes what it holds along, with the bends of the `arrows` that have both ends inside it, except
 * those in `kept`, whose bends are given as they stand; a legend entry takes its legend; nothing else moves. Throws a
 * Refusal for a name the text does not have, or a size the thing does not take.
 */
export function moveThing({ boxes, legends }, things, { name, x, y, size }, arrows, kept = []) {
  const thing = things.find((candidate) => candidate.name === name);
  assertMovable(name, thing, size);
  const legend = legends.find(({ items }) => items.some((item) => item.name === name));
  const moved = thing.kind === 'legend' ? legend : boxes.get(name);
  const [dx, dy] = [x - moved.x, y - moved.y];
  const inside = new Set(treeOf(things).under(name).map((thing) => thing.name));
  const carried = new Set([name, ...inside]);
  const given = Object.fromEntries((GIVEN_SIZE[thing.kind] ?? []).map((key, index) => [key, size[index]]).filter(([, value]) => value !== undefined));
  const along = (box) => ({ ...box, x: box.x + dx, y: box.y + dy });
  const bendsAlong = ({ from, to }) => inside.has(from) && inside.has(to);
  return {
    places: {
      boxes: new Map([...boxes].map(([other, box]) => [other, other === name ? { ...box, x, y, ...given } : carried.has(other) ? along(box) : box])),
      legends: legends.map((each) => (each === legend ? along(each) : each)),
    },
    arrows: arrows.map((arrow) => (bendsAlong(arrow) && !kept.includes(arrow)
      ? { ...arrow, bends: arrow.bends.map(([bendX, bendY]) => [bendX + dx, bendY + dy]) } : arrow)),
  };
}
