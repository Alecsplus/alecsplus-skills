// Where each thing of a column stands in a first drawing, once layout.mjs has chosen the column, what stands beside it
// and the size of each: first along the column (`stackAlong`), then across it (`spreadAcross`). Both work in the frame of
// the direction (directions.mjs), and take the unit, the column and the sides as `unitOf`, `columnOf` and `sidesOf` of
// layout.mjs give them.
import { pairOf } from './arrow-ends.mjs';
import { ARROW_LABEL_SIZE, measure } from './holo.mjs';
import { roomBefore } from './layout-things.mjs';
import { COLUMN_GAP, LANE_GAP, boundsOn, fenceRoom } from './thing-room.mjs';

/** The anchor of what stands before the column: titles, the legend, what nothing ties. */
export const HEAD = -1;
const LABEL_CLEARANCE = 20; // between the label of a fence and the column that comes down through it

const FRAME_AXES = [['along', 'length'], ['across', 'breadth']];
/** The box of the frame that starts at `along` and `across`. */
export const frameBoxAt = ([along, across], { length, breadth }) => ({ along, across, length, breadth });
/** The smallest box of the frame around these boxes; a box of nothing at (0, 0) for none. */
export const frameBounds = (boxes) => boundsOn(FRAME_AXES, boxes);

/** The lane a thing beside the column stands in, as one word: one for each side of the column, in each container. */
export const laneOf = ({ container, side }) => `${container}\u0000${side}`;

/** The size in the frame of `direction` the label of an arrow along it takes beside the arrow, with room from it. */
const labelSize = (label, direction) => {
  const { length, breadth } = direction.frameSize(measure(label, ARROW_LABEL_SIZE));
  return { length, breadth: breadth + 30 };
};

/**
 * The room kept for each label of `arrows`, all of those that go from one place to the next along `direction`: `{ length, breadth, across }`,
 * `across` from the arrows. It starts where the drawing writes the label (`labelAcross`); of two labels or more between the same two things
 * (`pairOf`), going down or up, the drawing writes one on each side of the arrows (drawn-line.mjs), whichever goes where: each then keeps
 * its breadth on both. Two things and not two places: a group placed whole is one place, and the arrows to two things of it are not a pair.
 */
export const labelRooms = (arrows, direction) => {
  const labelled = arrows.filter(({ label }) => label);
  return labelled.map((arrow) => {
    const { length, breadth } = labelSize(arrow.label, direction);
    const isOneOfMore = labelled.filter((other) => pairOf(other) === pairOf(arrow)).length > 1;
    return isOneOfMore && !direction.goesSideways
      ? { length, breadth: 2 * breadth, across: -breadth }
      : { length, breadth, across: direction.labelAcross(breadth) };
  });
};

/**
 * How far apart two things one after the other stand, for the labels of the arrows between them, `rooms`
 * as `labelRooms` gives them: `least`, or what the longest asks with `LANE_GAP` before and after it, when that is more.
 */
export const gapFor = (rooms, least) => Math.max(least, ...rooms.map(({ length }) => length + 2 * LANE_GAP));

/**
 * Where a column that goes along `direction` can start the fences that open around its next thing, `inside` how far in them the thing
 * stands, for the label of the arrow to it to stand clear of the borders between the two things. The label, `labelLength` long, stands by the
 * middle of its arrow, from the `end` of the thing before to the next; `border` is where the last fence around the one before ends. Only a
 * column that goes sideways asks for more: in one that goes up or down a label is one line high, and finds a place along its arrow.
 */
const clearOfBorders = ({ end, border, labelLength }, inside, direction) => (direction.goesSideways && labelLength > 0
  ? Math.max(2 * (border + LANE_GAP) + labelLength - end - inside, end + inside + labelLength + 2 * LANE_GAP) : -Infinity);

/**
 * How far the labels of `arrows`, those of `side` along its lane, reach toward the column past the edge of `side`, whose middle
 * the arrows leave or meet: `-Infinity` when there is none.
 */
export const reachToColumn = ({ side, size }, arrows, direction) => Math.max(...labelRooms(arrows, direction)
  .map(({ across, breadth }) => (side === 'acrossEnd' ? -across : across + breadth) - size.breadth / 2));

/**
 * Along the column: each column fence opening before its first thing and closing after its last and its lanes; each
 * side thing level with its anchor, after the one before it in its lane and the labels of its arrows, far enough from that
 * one for the labels of the arrows between the two. Gives each placed thing where it stands along, each column fence its
 * `start` and `end` along, the boxes of the frame the labels of the column's arrows take beside it, `besideLabels`,
 * the stretches along the labels of the side things' arrows take, and `laneLabels`, those the labels of the arrows between two
 * things of a lane take, each with its room across (`labelRooms`) and the two `sides` it stands between.
 */
export function stackAlong({ arrows, context, standsFor, fencesAround, direction }, column, sides) {
  const alongs = new Map();
  const spans = new Map();
  const laneEnd = new Map();
  const lastInLane = new Map();
  const labels = [];
  const besideLabels = [];
  const laneLabels = [];
  const roomOf = (fence) => fenceRoom(context.byName.get(fence), direction);
  const close = (fence, along) => {
    const span = spans.get(fence);
    const inside = [
      ...column.names.filter((name) => fencesAround(name).includes(fence)).map((name) => alongs.get(name) + column.sizes.get(name).length),
      ...['acrossStart', 'acrossEnd'].map((side) => laneEnd.get(laneOf({ container: fence, side })) ?? -Infinity),
      ...[...column.fences].filter((other) => fencesAround(other).includes(fence)).map((other) => spans.get(other).end),
    ];
    const room = roomOf(fence);
    span.end = Math.max(Math.max(...inside) + room.alongEnd, span.start + room.least.length);
    return Math.max(along, span.end + COLUMN_GAP);
  };
  let along = 0;
  const open = [];
  // The end of the thing before in the column, that of the last fence closed after it, and the longest label between it and the next.
  let last = { end: -Infinity, border: -Infinity, labelLength: 0 };

  column.names.forEach((name, index) => {
    const around = fencesAround(name);
    while (open.length > 0 && !around.includes(open.at(-1))) {
      const closing = open.pop();
      along = close(closing, along);
      last.border = spans.get(closing).end;
    }
    const opening = around.filter((fence) => !open.includes(fence));
    const moreRoom = index === 0 ? 0 : roomBefore([...opening, name], context);
    let start = moreRoom + Math.max(opening.length > 0 ? along - COLUMN_GAP / 2 : along, clearOfBorders(last, opening.reduce((room, fence) => room + roomOf(fence).alongStart, 0), direction));
    for (const fence of opening) {
      spans.set(fence, { start });
      start += roomOf(fence).alongStart;
      open.push(fence);
    }
    alongs.set(name, start);
    for (const side of sides.filter(({ container, anchor }) => anchor === index && (container === null || around.includes(container)))) {
      const floor = side.container === null ? -Infinity : spans.get(side.container).start + roomOf(side.container).alongStart;
      const key = laneOf(side);
      const earliest = Math.max((laneEnd.get(key) ?? -Infinity) + LANE_GAP, floor);
      const previous = lastInLane.get(key) ?? { end: -Infinity, inside: new Set() };
      const joining = labelRooms(side.crossing.filter(({ other }) => previous.inside.has(other)), direction);
      const clearOfPrevious = previous.end + gapFor(joining, LANE_GAP);
      // Its arrows cross the gap about halfway between its middle and its anchor's, which moves half as far as it does.
      const anchorMiddle = start + column.sizes.get(name).length / 2;
      const crossesAt = (along) => (along + side.size.length / 2 + anchorMiddle) / 2;
      const sideAlong = roomBefore([side.thing.name], context) + Math.max(start, earliest, clearOfPrevious, ...side.labelsAlong.map(([from]) => 2 * (earliest - from) - side.size.length / 2 - anchorMiddle));
      const stretches = side.labelsAlong.map(([from, to]) => ({ side, along: crossesAt(sideAlong) + from, length: to - from }));
      alongs.set(side.thing.name, sideAlong);
      laneEnd.set(key, Math.max(sideAlong + side.size.length, ...stretches.map(({ along, length }) => along + length)));
      lastInLane.set(key, { end: sideAlong + side.size.length, inside: side.inside, side });
      besideLabels.push(...stretches);
      laneLabels.push(...joining.map((room) => ({ ...room, sides: [previous.side, side], along: (previous.end + sideAlong - room.length) / 2 })));
    }
    const next = column.names[index + 1];
    const toNext = arrows.filter(({ from, to }) => pairOf({ from: standsFor.get(from), to: standsFor.get(to) }) === pairOf({ from: name, to: next }));
    const between = labelRooms(toNext, direction);
    const labelLength = Math.max(0, ...between.map(({ length }) => length));
    const end = start + column.sizes.get(name).length;
    along = end + gapFor(between, COLUMN_GAP);
    last = { end, border: end, labelLength };
    between.forEach(({ across, breadth }) => labels.push({
      ends: [name, next], ...frameBoxAt([(end + along) / 2 - labelLength / 2, across], { length: labelLength, breadth }),
    }));
  });
  while (open.length > 0) along = close(open.pop(), along);
  return { alongs, spans, labels, besideLabels, laneLabels };
}

/**
 * Across the column: the column in the middle, each lane beside what it stands next to, column fences from the innermost
 * out, each wrapping what it holds, its name clear of the column when the column passes over it.
 * Gives each placed thing where it stands across, each column fence its box of the frame, and the boxes the labels of the arrows
 * along the lanes take (`laneLabels`, as `stackAlong` gives them), beside the way between the middles of the two things.
 */
export function spreadAcross({ context, fencesAround, direction }, column, sides, { alongs, spans, labels, laneLabels }) {
  const acrosses = new Map(column.names.map((name) => [name, -column.sizes.get(name).breadth / 2]));
  const fenceBoxes = new Map();
  const laneLabelBoxes = [];
  const boxOf = (name, size) => frameBoxAt([alongs.get(name), acrosses.get(name)], size);
  const depth = (fence) => fencesAround(fence).length;
  for (const container of [...[...column.fences].sort((one, other) => depth(other) - depth(one)), null]) {
    const direct = (name) => (fencesAround(name).at(-1) ?? null) === container;
    const held = [
      ...column.names.filter(direct).map((name) => boxOf(name, column.sizes.get(name))),
      ...[...column.fences].filter(direct).map((fence) => fenceBoxes.get(fence)),
    ];
    const lanes = sides.filter((side) => side.container === container && side.anchor !== HEAD);
    for (const side of lanes) {
      const along = alongs.get(side.thing.name);
      const beside = [...held, ...labels].filter((box) => box.along < along + side.size.length + LANE_GAP / 2 && along - LANE_GAP / 2 < box.along + box.length);
      acrosses.set(side.thing.name, side.side === 'acrossEnd'
        ? Math.max(0, ...beside.map((box) => box.across + box.breadth)) + side.gap
        : Math.min(0, ...beside.map((box) => box.across)) - side.gap - side.size.breadth);
    }
    const middleOf = (side) => acrosses.get(side.thing.name) + side.size.breadth / 2;
    const alongLanes = laneLabels.filter(({ sides: [first] }) => lanes.includes(first))
      .map(({ sides: [first, second], along, across, length, breadth }) => frameBoxAt([along, (middleOf(first) + middleOf(second)) / 2 + across], { length, breadth }));
    laneLabelBoxes.push(...alongLanes);
    if (container !== null) {
      const room = fenceRoom(context.byName.get(container), direction);
      const ownLabels = labels.filter(({ ends }) => ends.every((name) => fencesAround(name).includes(container)));
      const contents = frameBounds([...held, ...ownLabels, ...alongLanes, ...lanes.map((side) => boxOf(side.thing.name, side.size))]);
      const inFence = column.names.map((name) => fencesAround(name).includes(container));
      const crossed = direction.crossesName({ comesIn: inFence.indexOf(true) > 0, goesOut: inFence.lastIndexOf(true) < inFence.length - 1 });
      const startEdge = Math.min(contents.across - room.acrossStart, crossed ? -(room.least.breadth + LABEL_CLEARANCE) : Infinity);
      const endEdge = Math.max(contents.across + contents.breadth + room.acrossEnd, startEdge + room.least.breadth);
      const { start, end } = spans.get(container);
      fenceBoxes.set(container, frameBoxAt([start, startEdge], { length: end - start, breadth: endEdge - startEdge }));
    }
  }
  return { acrosses, fenceBoxes, laneLabelBoxes };
}
