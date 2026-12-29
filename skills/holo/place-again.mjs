// Where the things of a holo text stand when the text is drawn again, from the positions its zone of holo carried
// (flowchart-positions.mjs), so that a small change to the text is drawn at once and nothing placed by the command moves:
// - a thing still in the text stands where it stood, found by its name; a card keeps its width when its words change,
//   and when they no longer fit it grows as much as they need, as do a person, Claude, a figure and a text: from its centre in a
//   column going down or up, from its left edge in one going sideways, where what stands at its right moves aside as
//   much as it grew wider; when its words take more lines, what is below it comes down as much as it grew taller; its
//   fence grows, and when the column the fence stands in goes sideways what stands at either side of the fence keeps
//   its gap too;
//   with no room there, or with an arrow passing over a thing there when a new place would have none, it is placed as
//   a new thing is;
// - a card that is a figure now, or a figure that is a card now (`takesPlaceOf`, thing-kinds.mjs), as every database drawn before holo had
//   its figure, stays with its middle and its top where they were, whatever its size: what is below it and at its sides makes room;
// - a fence keeps its width when its name changes, and when the name no longer fits it grows as much as the name needs, from its
//   centre or its left edge as a card does; one a --move of the command places then takes its width back and grows again once it is there; what it
//   holds stays, what stands beside it moves aside as when what it holds makes it grow, and it is never placed as a new thing, since what it holds would
//   lose its place; what it holds comes down only when its name covers some of it, after every --move (fence-names.mjs);
// - a thing gone from the text is gone;
// - a new fence around things already drawn wraps them where they stand;
// - a new thing, with what it holds as the first drawing would lay it out (layout.mjs), stands beside what an arrow
//   ties it to: below it if the first drawing puts it below, beside it if beside, with room for the labels of the
//   arrows between them as the first drawing keeps; when that place is taken, or an arrow or a label would pass over
//   something there, the other places beside what ties it are tried, then the bottom of its fence or drawing; when no place is
//   free of arrows and labels passing over things, it stands where the fewest do;
// - a new entry joins the legend there is, or takes the place of one that lost every entry it had, as when all change their names: then it takes it
//   before anything grows or is new, which makes way for it as for a legend that stayed; with no legend it starts one at the bottom;
// - when no thing of the drawing before stays, what is new and tied to nothing starts at the corner of the drawing, unless a legend stands there;
// - what stands below a new thing in the column comes down as much as needed, and a fence grows to hold what is new;
//   what stands beside a fence or legend that grew wider moves aside as much as needed.
// An arrow, or its label, passes over something as the page says it when it draws what stands so far (flowchart-page.mjs).
// Claude moves a thing with --move (moveThing) where the first drawing or a drawing made again put it badly.
import { DIRECTIONS } from './directions.mjs';
import { widenedForNames } from './fence-names.mjs';
import { fencesAround } from './fences.mjs';
import { legendHeight } from './holo.mjs';
import { placeThings, sideGap } from './layout.mjs';
import { directionInside } from './layout-things.mjs';
import { COLUMN_GAP, footprint, heightFollowsWidth } from './thing-room.mjs';
import { Refusal } from './refusals.mjs';
import { Sheet, across, arrivedAt, resized } from './sheet.mjs';
import { kindNamed } from './thing-kinds.mjs';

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

/** Where a thing at the provisional `box` stands from `anchor`, by the first drawing: the side to try first. */
function sideOf(box, anchor) {
  const vertical = box.y >= anchor.y ? 'below' : 'above';
  const horizontal = box.x >= anchor.x + anchor.width ? 'right' : 'left';
  return across(box, anchor) ? vertical : horizontal;
}

/** The size the words of a kept thing take now, `was` being the one it had: a card keeps its width unless they need more. */
const sizeNow = (thing, was) => { const { width, height } = footprint(thing, was.width); return { width, height }; };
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
  const beside = anchors.flatMap((anchor) => {
    const first = sideOf(size, context.layout.boxes.get(anchor));
    const gap = sideGap(ties.filter((tie) => tie.anchor === anchor).map(({ arrow }) => arrow));
    return [first, ...SIDES.filter((side) => side !== first)]
      .map((side) => ({ at: BESIDE[side](sheet.boxes.get(anchor), size, gap), pushesDown: PUSHES_DOWN.has(side), where: `beside ${anchor}` }));
  });
  // The bottom of a sheet that has a legend alone is below it, while the corner may be free.
  // Nothing standing, no fence is on the sheet for `root` to be in: the corner is the top of the drawing.
  const atCorner = { at: sheet.corner, pushesDown: false, where: 'at the top' };
  const tries = context.isNothingStanding && anchors.length === 0 ? [atCorner] : beside;
  const placing = (trial, where) => ({ sheet: trial, where, crossingsAnew: trial.countCrossingsAnew(before, context.arrows) });
  const roomy = [];
  const freeFound = () => roomy.at(-1)?.crossingsAnew === 0;
  for (let index = 0; !freeFound() && index < tries.length; index += 1) {
    const { at, pushesDown, where } = tries[index];
    const trial = setNew(sheet, root, at, pushesDown, context);
    if (trial.hasRoom(root.name)) roomy.push(placing(trial, where));
  }
  const noRoom = anchors.length === 0 ? '' : `: no place beside ${anchors.join(', ')} had room`;
  const bottom = () => placing(setNew(sheet, root, sheet.bottomPlace(root.parent), true, context), `${atTheBottom(root.parent)}${noRoom}`);
  return freeFound() ? roomy.at(-1) : [...roomy, bottom()].reduce(fewer);
}

/** Says whether the column of a container goes sideways (`goesSideways`), in the drawing of `context`. */
const sidewaysIn = ({ byName, direction }) => (container) => directionInside(container, byName, direction).goesSideways;

/**
 * The sheet with a kept thing given the `size` its words take now, and where it went (null: where it stood). It stands
 * as `resized` puts it: what stands below it, and at its sides in a column going sideways, moves as much as it grew, its fence grows to hold it. A
 * thing that grew stays when it has room there, nothing under it, and no arrow or label passes over something anew;
 * else it is placed as a new thing is, unless it has room where it stood and no new place has fewer arrows or labels
 * passing over something. A thing that only shrank stays.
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
 * The sheet with a kept thing that the drawing before had as another kind, in the `size` it takes now: its middle and its top stay where they
 * were, and what stands below it and at its sides moves as much as it grew, its fence grows to hold it. It is never placed
 * elsewhere: its place is one somebody approved, and it is its kind that changed, not its words.
 */
function becomeAnotherKind(sheet, thing, size, context) {
  const was = sheet.boxes.get(thing.name);
  const trial = sheet.copy();
  const sideways = sidewaysIn(context);
  trial.boxes.set(thing.name, resized(was, size, false));
  trial.grow(thing.name, was, (container) => container === thing.parent || sideways(container));
  return trial;
}

/**
 * Where the things of a flowchart block (as `readFlowchart` gives them) stand when it is drawn again from the positions `before`
 * (as `readPositionLines` gives them): `{ places, stood, news, moved, steps, widened, kept }`, with `places` as `placeThings` gives them, for
 * `drawText`, `stood` the places of what the drawing before had, where it had it, and why what stands elsewhere does:
 * `news` the things the drawing before did not have, `{ name, where }`, in the order they were placed;
 * `moved` the things the drawing before had whose words changed their size and that were placed as new things are,
 * `{ name, where }`;
 * `steps` `{ places }`, the places from `stood` to these, one thing at a time that moved them: the words of the things, the name of each fence narrower than
 * it (its `fence`, as `widenedForNames` gives it), what is new; `widened` the names of those fences: those of `namesOfMoves`, the names of the things
 * a --move of the launch places, take their width back, to grow again from where it puts them (`roomForNames`);
 * and `kept` the names of the things, and of the entries of the legends, that stand where the drawing before put them, those whose words changed their size there among them.
 * When nothing of the drawing before stays, what is new starts at `corner`, the top left corner of the drawing (`Sheet`).
 * What the drawing says of all this changes.mjs decides, from the places.
 */
export function placeAgain(text, before, namesOfMoves = new Set(), corner) {
  const { things, arrows } = text;
  const byName = new Map(things.map((thing) => [thing.name, thing]));
  const tree = treeOf(things);
  const kept = new Sheet(byName, new Map(), new Map(), corner);
  const isAnotherKind = ({ name, kind }) => kindNamed(kind).takesPlaceOf.includes(before.boxes.get(name)?.kind);
  const standing = things.filter((thing) => thing.kind !== 'legend' && (before.boxes.get(thing.name)?.kind === thing.kind || isAnotherKind(thing)));
  const context = { layout: placeThings(text), tree, arrows, byName, direction: DIRECTIONS[text.direction ?? 'TB'], isNothingStanding: standing.length === 0 };
  standing.forEach((thing) => {
    const { x, y, width, height } = before.boxes.get(thing.name);
    kept.boxes.set(thing.name, { x, y, width, height });
  });
  const legends = before.legends.map(({ names, ...box }) => ({ box: { ...box, height: legendHeight(names.length) }, items: names.map((name) => byName.get(name)).filter((thing) => thing?.kind === 'legend') }));
  legends.filter(({ items }) => items.length > 0).forEach(({ box, items }) => kept.setLegend(items, box.x, box.y));
  const emptiedLegend = legends.find(({ items }) => items.length === 0)?.box;
  const stood = kept.places();
  const keptEntries = new Set([...kept.legends.values()].flat().map(({ name }) => name));
  const addEntries = (sheet) => things.filter(({ name, kind }) => kind === 'legend' && !keptEntries.has(name))
    .map((entry) => ({ name: entry.name, where: sheet.addLegendEntry(entry, emptiedLegend) ? 'in the legend' : atTheBottom(null) }));
  const news = [];
  const wraps = things.filter(({ name, kind }) => kind === 'fence' && !kept.boxes.has(name) && tree.under(name).some((inside) => kept.boxes.has(inside.name)))
    .sort((one, other) => tree.depth(other.name) - tree.depth(one.name));
  wraps.forEach((fence) => {
    kept.wrap(fence);
    news.push({ name: fence.name, where: 'around its things' });
  });
  // The place of a legend that lost every entry it had is theirs before anything grows or is new; with no place for one they come last.
  const inEmptiedLegend = keptEntries.size === 0 && emptiedLegend !== undefined ? addEntries(kept) : undefined;
  const moved = [];
  const settled = (current, thing, size) => {
    const { sheet: next, where } = isAnotherKind(thing) ? { sheet: becomeAnotherKind(current, thing, size, context), where: null } : refit(current, thing, size, context);
    if (where !== null) moved.push({ name: thing.name, where });
    return next;
  };
  const fit = (current, thing) => {
    const { width, height } = current.boxes.get(thing.name);
    const was = { width, height };
    const size = sizeNow(thing, was);
    return sameSize(size, was) ? current : settled(current, thing, size);
  };
  const worded = things.filter(({ name, kind }) => kept.boxes.has(name) && kindNamed(kind).isSizedByWords).reduce(fit, kept);
  // The fences after: what they hold may have made them wide enough for their names.
  const { sheet: fitted, steps: named } = widenedForNames(worded, things.filter(({ name, kind }) => kind === 'fence' && kept.boxes.has(name)), sidewaysIn(context));
  const widened = named.map(({ fence }) => fence);
  // One the command places takes its width back, what stands beside it having made room: it grows again from where it is put.
  widened.filter((name) => namesOfMoves.has(name)).forEach((name) => { fitted.boxes.get(name).width = worded.boxes.get(name).width; });
  const roots = things.filter(({ name, kind, parent }) => kind !== 'legend' && !fitted.boxes.has(name) && (parent === null || fitted.boxes.has(parent)));
  const sheet = roots.reduce((current, root) => {
    const { sheet: next, where } = placeNew(current, root, context);
    news.push({ name: root.name, where });
    return next;
  }, fitted);
  news.push(...inEmptiedLegend ?? addEntries(sheet));
  const placedNow = new Set(moved.map(({ name }) => name));
  const places = sheet.places();
  const steps = [{ places: worded.places() }, ...named, { places }];
  return { places, stood, news, moved, steps, widened, kept: [...standing.map(({ name }) => name).filter((name) => !placedNow.has(name)), ...keptEntries] };
}

/** The sides a --move can give a thing: a legend entry takes none, its legend being as large as its entries need. */
const sidesTaken = ({ kind }) => (kind === 'legend' ? [] : kindNamed(kind).givenSize);

/**
 * The sides the command gives a thing, from the `size` of its --move, with the height of a card whose shape makes it follow the width given. Any other
 * card keeps the height of its box: when its words changed it, changes.mjs says so.
 */
function sidesGiven(thing, size) {
  const sides = Object.fromEntries(sidesTaken(thing).map((side, index) => [side, size[index]]).filter(([, value]) => value !== undefined));
  return sides.width !== undefined && heightFollowsWidth(thing) ? { ...sides, height: footprint(thing, sides.width).height } : sides;
}

function assertMovable(name, thing, size) {
  const takes = ['x', 'y', ...(thing === undefined ? [] : sidesTaken(thing))];
  const problem = thing === undefined ? `the text has no thing named "${name}"`
    : `"${name}" is a ${thing.kind}: it takes ${takes.slice(0, -1).join(', ')} and ${takes.at(-1)}`;
  if (thing === undefined || size.length > takes.length - 2) throw new Refusal(`draw.mjs did not move anything: ${problem}`);
}

/**
 * `{ places, arrows }`: the places (as `placeAgain` gives them) with the thing `name` moved by the command: its top left corner
 * to (x, y) and, in `size`, the width a card takes, which the height of some shapes follows, or the width and height of a fence, slot or
 * segment; the size stays in later drawings. A fence takes what it holds along, with the bends of the `arrows` that have both ends inside it, except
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
  const sides = sidesGiven(thing, size);
  const along = (box) => ({ ...box, x: box.x + dx, y: box.y + dy });
  const bendsAlong = ({ from, to }) => inside.has(from) && inside.has(to);
  return {
    places: {
      boxes: new Map([...boxes].map(([other, box]) => [other, other === name ? { ...box, x, y, ...sides } : carried.has(other) ? along(box) : box])),
      legends: legends.map((each) => (each === legend ? along(each) : each)),
    },
    arrows: arrows.map((arrow) => (bendsAlong(arrow) && !kept.includes(arrow)
      ? { ...arrow, bends: arrow.bends.map(([bendX, bendY]) => [bendX + dx, bendY + dy]) } : arrow)),
  };
}
