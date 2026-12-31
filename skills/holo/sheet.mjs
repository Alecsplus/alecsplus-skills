// The sheet a flowchart is placed again on (place-again.mjs, fence-names.mjs): a box for every thing and legend, and how what
// grows or moves on it makes room, pushing away what stands beyond it and growing the fences around it. It says how far each thing went
// from where another sheet has it (`wentByItself`, `standsApart`); what the drawing says of it is not its own (changes.mjs).
import { fencesAround } from './fences.mjs';
import { drawText } from './flowchart-page.mjs';
import { holo, legendSize } from './holo.mjs';
import { sameCrossing } from './crossings.mjs';
import {
  BELOW_LABEL, COLUMN_GAP, FENCE_MARGIN, LANE_GAP, ORIGIN, SIDE_GAP, bounds, headerOf, labelFits, labelRoom, nameBoxAt,
} from './thing-room.mjs';
import { overlaps } from './strokes.mjs';

const bottomOf = ({ y, height }) => y + height;
/** Whether two boxes share some width: one stands above or below the other. */
export const across = (one, other) => one.x < other.x + other.width && other.x < one.x + one.width;
const alongside = (one, other) => one.y < other.y + other.height && other.y < one.y + one.height;
/** Where a new thing that comes down the column into its `box` came from: it pushes away what is below as if grown from a line a gap above. */
export const arrivedAt = (box) => ({ ...box, y: box.y - COLUMN_GAP, height: 0 });
// The ways a thing that grew or moved pushes away what stands beyond it in its container, measured along that way:
// `lead` is the edge of a box facing that way, `trail` the one facing back; `facing` tells what stands in its path.
const DOWN = { lead: bottomOf, trail: ({ y }) => y, facing: across, most: COLUMN_GAP, step: (by) => [0, by] };
const SIDEWAYS = [
  { lead: ({ x, width }) => x + width, trail: ({ x }) => x, facing: alongside, most: SIDE_GAP, step: (by) => [by, 0] },
  { lead: ({ x }) => -x, trail: ({ x, width }) => -(x + width), facing: alongside, most: SIDE_GAP, step: (by) => [-by, 0] },
];
const AWAY = [DOWN, ...SIDEWAYS];
const keepingGap = (away) => ({ ...away, most: Infinity });
// The box of a fence that stood in `was`, grown to hold the box `held` with its margin on every side but the top, its name's.
function wrapped(was, held) {
  const left = Math.min(was.x, held.x - FENCE_MARGIN);
  const right = Math.max(was.x + was.width, held.x + held.width + FENCE_MARGIN);
  return { x: left, y: was.y, width: right - left, height: Math.max(bottomOf(was), bottomOf(held) + FENCE_MARGIN) - was.y };
}
// A push: the `ways` of AWAY it moves what stands beyond a thing, each at most its gap, how a fence grows `around` what it
// holds, and the push it becomes `into` the container a fence that grew in it stands in. A move is the same push in every container.
const MOVING = { ways: AWAY, around: wrapped, into: () => MOVING };
// A growth in `container` moves what stands beyond it without bound the ways its column goes, `along`: to both sides
// when `sideways(container)` says the column goes sideways (down, the way of the page, `Sheet.grow` adds in every
// column); a fence that grows in it grows in the container it stands in, by the column there.
const growing = (sideways, container) => {
  const along = sideways(container) ? SIDEWAYS : [];
  return { along, ways: AWAY.map((away) => (along.includes(away) ? keepingGap(away) : away)), around: wrapped, into: (outer) => growing(sideways, outer) };
};
// The push of what a fence does to give its name room: one way only, so nothing comes over what stood beside it, and each fence
// grows by its `side` that way alone, to keep between it and what it holds the margin it had when the push began (`before`), at most
// the one a first drawing gives. A person or a text across the border of a fence goes with the border, or the fence
// would take it in.
function oneWay(away, side) {
  const { lead } = away;
  const reaching = (was, held, before) => {
    const spare = Math.max(0, lead(before.fence) - lead(before.held) - FENCE_MARGIN);
    return { ...was, [side]: Math.max(was[side], before.fence[side] + (lead(held) - lead(before.held)) - spare) };
  };
  const push = { ways: [{ ...away, isBeyond: (box, line) => lead(box) > line }], around: reaching, into: () => push };
  return push;
}
const COMING_DOWN = oneWay(DOWN, 'height');
const TO_THE_RIGHT = oneWay(SIDEWAYS[0], 'width');

const grown = ({ x, y, width, height }, by) => ({ x: x - by, y: y - by, width: width + 2 * by, height: height + 2 * by });

const legendKey = (items) => `legend ${items[0].name}`; // a space: no name of a text has one

/** The box of a thing that stood in `was` given its `size` now: it keeps its top edge, and its left edge when `fromLeft`, as in a column going sideways, else the middle of its top edge. */
export const resized = (was, size, fromLeft) => ({ x: fromLeft ? was.x : was.x - (size.width - was.width) / 2, y: was.y, ...size });

// How a box reaches along each axis of the page: where it starts and how far it goes.
const REACH = { x: 'width', y: 'height' };
/** Two moves of the same thing told by different sums differ by the error of the sums, far less than this. */
export const SAME = 1e-6;
/** Whether both ends of a box, gone as far as `start` and `end`, went the same way: else it stayed, grew or shrank where it stood. */
const wentOneWay = (start, end) => Math.min(start, end) > SAME || Math.max(start, end) < -SAME;

/**
 * The drawing being made: a box for every thing and legend placed so far, by key (a thing's name, or a legend key).
 * Every change happens on a copy, so a place that is not free leaves nothing behind.
 * `corner` is the top left corner of the drawing: where a sheet with nothing on it starts, and where what is new goes
 * first when no thing of the drawing before stays, a legend standing or not (place-again.mjs).
 */
export class Sheet {
  constructor(byName, boxes = new Map(), legends = new Map(), corner = { x: ORIGIN, y: ORIGIN }) {
    this.byName = byName;
    this.boxes = boxes;
    this.legends = legends;
    this.corner = corner;
  }

  /** The sheet of `places`, as `placeThings` gives them, of these things. */
  static of({ boxes, legends }, things) {
    const sheet = new Sheet(new Map(things.map((thing) => [thing.name, thing])), new Map([...boxes].map(([name, box]) => [name, { ...box }])));
    legends.forEach(({ items, x, y }) => sheet.setLegend(items, x, y));
    return sheet;
  }

  copy() {
    return new Sheet(this.byName, new Map([...this.boxes].map(([key, box]) => [key, { ...box }])), new Map(this.legends), this.corner);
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

  /** The names of the text `key` stands for: the thing's, or those of the entries of the legend. */
  namesOf(key) {
    return this.legends.get(key)?.map(({ name }) => name) ?? [key];
  }

  blocksIn(container) {
    return [...this.boxes.keys()].filter((key) => this.containerOf(key) === container);
  }

  under(key) {
    return [...this.boxes.keys()].filter((other) => this.fencesAround(other).includes(key));
  }

  setLegend(items, x, y) {
    this.legends.set(legendKey(items), items);
    this.boxes.set(legendKey(items), { x, y, ...legendSize(items) });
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

  /** `key` moved or grew in the `push` that began with the boxes `start`: what stood beyond it moves away, and its fence grows. */
  spread(key, start, push = MOVING) {
    push.ways.forEach((away) => this.pushAway(key, start, away, push));
    this.growAround(key, start, push);
  }

  /**
   * What stood beyond `key` one way, in its path, when the `push` began (the boxes `start`) moves that way to keep the
   * gap it had then (at most `most`), and spreads the push. What the push itself brought beyond `key` was not beyond
   * it, so is not pushed back. What is beyond, `isBeyond` says: by default what stood wholly past the edge of `key`.
   */
  pushAway(key, start, { lead, trail, facing, most, step, isBeyond = (box, line) => trail(box) >= line }, push) {
    const box = this.boxes.get(key);
    const line = lead(start.get(key));
    const beyond = this.blocksIn(this.containerOf(key))
      .filter((other) => other !== key && isBeyond(start.get(other), line) && facing(this.boxes.get(other), box))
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
      const heldIn = (boxes) => bounds(this.blocksIn(fence).map((inside) => boxes.get(inside)));
      Object.assign(box, push.around(was, heldIn(this.boxes), { fence: start.get(fence), held: heldIn(start) }));
      if (box.x !== was.x || box.width !== was.width || box.height !== was.height) this.spread(fence, start, push.into(this.containerOf(fence)));
    }
  }

  /** The things the fence `key` holds that its name covers, where it is written. */
  underName(key) {
    const name = nameBoxAt(this.byName.get(key), this.boxes.get(key));
    return this.blocksIn(key).filter((held) => overlaps(name, this.boxes.get(held)));
  }

  /** Whether the fence `key` is as wide as its name needs. */
  holdsName(key) {
    return labelFits(this.byName.get(key), this.boxes.get(key).width);
  }

  /**
   * The fence `key`, narrower than its name, is made as wide as the name needs, and what stands beside it moves aside. With `sideways`, which says
   * whether the column of a container goes sideways, it grows as its column goes, and so does the push; with none, the command gave
   * its left edge: that stays, and only what stands at its right moves.
   */
  widenForName(key, sideways) {
    const start = this.copy().boxes;
    const container = this.containerOf(key);
    const was = start.get(key);
    const size = { width: labelRoom(this.byName.get(key)), height: was.height };
    const { fromLeft, push } = sideways === undefined ? { fromLeft: true, push: TO_THE_RIGHT } : { fromLeft: sideways(container), push: growing(sideways, container) };
    this.boxes.set(key, resized(was, size, fromLeft));
    this.spread(key, start, push);
  }

  /**
   * What the fence `key` holds comes down together, as it stands, until what its name covers is as far below it as a first drawing puts it.
   * A thing of `namesOfMoves`, whose place the command gives, comes down only when the name covers it or what comes down needs its room.
   */
  clearName(key, namesOfMoves) {
    const start = this.copy().boxes;
    const covered = this.underName(key);
    const by = this.boxes.get(key).y + headerOf(this.byName.get(key)) - Math.min(...covered.map((held) => this.boxes.get(held).y));
    const comingDown = this.blocksIn(key).filter((held) => covered.includes(held) || !namesOfMoves.has(held));
    comingDown.forEach((held) => this.shift(held, 0, by));
    comingDown.forEach((held) => this.spread(held, start, COMING_DOWN));
  }

  /**
   * Whether `key`, just placed, has room: `gap` below the label of its fence (no more than the first drawing keeps) and
   * from what stands beside it, its fences grown over nothing.
   */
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
    const start = fence === undefined ? this.corner : { x: fence.x + FENCE_MARGIN, y: fence.y + headerOf(this.byName.get(container)) };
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

  /**
   * A new legend entry joins the legend of the drawing, which grows, or takes the box `emptied` of the one that lost every entry it had; with
   * neither, it starts one at the bottom. Says whether there was one.
   */
  addLegendEntry(entry, emptied) {
    const key = this.legends.keys().next().value;
    const was = key === undefined ? emptied : this.boxes.get(key);
    const { x, y } = was ?? this.bottomPlace(null);
    const items = key === undefined ? [entry] : [...this.legends.get(key), entry];
    this.setLegend(items, x, y);
    this.makeRoom(legendKey(items), was ?? arrivedAt(this.boxes.get(legendKey(items))));
    return was !== undefined;
  }

  /** How far each end of the box `key` went along `axis` from where the sheet `before` has it, further than `by`. */
  endsGone(key, axis, before, by = 0) {
    const [was, now] = [before.boxes.get(key), this.boxes.get(key)];
    const start = now[axis] - was[axis];
    return [start - by, start + now[REACH[axis]] - was[REACH[axis]] - by];
  }

  /** Whether `key` stands elsewhere along `axis` than on the sheet `before`, and not because the fence around it took it along. */
  wentAlong(key, axis, before) {
    const container = this.containerOf(key);
    return wentOneWay(...this.endsGone(key, axis, before))
      && (container === null || wentOneWay(...this.endsGone(key, axis, before, this.takesAlong(container, axis, before))));
  }

  /** How far the fence `key` took along `axis` what it holds from where the sheet `before` has it: as far as it went, or the fence around it did. */
  takesAlong(key, axis, before) {
    const container = this.containerOf(key);
    const asItsFence = container === null ? 0 : this.takesAlong(container, axis, before);
    return this.wentAlong(key, axis, before) ? this.endsGone(key, axis, before)[0] : asItsFence;
  }

  /** Whether the top left corner of `key` stands elsewhere than on the sheet `before`. */
  standsApart(key, before) {
    return Object.keys(REACH).some((axis) => Math.abs(this.endsGone(key, axis, before)[0]) > SAME);
  }

  /**
   * Whether the thing or legend `key` went elsewhere than where the sheet `before` has it: one that grew or shrank where it stood did not, and
   * what a fence took along did not either, since the fence did.
   */
  wentByItself(key, before) {
    return Object.keys(REACH).some((axis) => this.wentAlong(key, axis, before));
  }

  /** The places of the things of the text, in its order, and the legends: what `drawText` draws. */
  places() {
    return {
      boxes: new Map([...this.byName.keys()].filter((name) => this.boxes.has(name)).map((name) => [name, { ...this.boxes.get(name) }])),
      legends: [...this.legends].map(([key, items]) => ({ x: this.boxes.get(key).x, y: this.boxes.get(key).y, items })),
    };
  }
}
