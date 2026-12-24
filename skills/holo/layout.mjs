// Where each thing of a holo text stands when the text gives no positions: the first drawing, which Claude then retouches.
// The rules are the ones the drawings made by hand from a text followed, along the direction of the block, or of a fence
// that says its own (directions.mjs; the words below say them top to bottom, and left and right are across the column):
// - the chain the arrows make, from the first arrow the block writes, goes down a column in the middle;
// - a thing tied to one of the column stands beside it, at its height: persons, and what goes to a person, on the left,
//   the rest on the right; a thing tied to nothing stands beside the last one of the column declared before it;
// - a fence wraps its things with a margin, nested too, and its label, at its top left in every direction, stays clear
//   of the column the arrows come down; a fence that says its own direction is placed whole, as one thing;
// - the titles and the legend stand above the drawing, down the page, in every direction;
// - two or more scenes, sibling fences no arrow crosses, stand side by side, the same things in the same place;
// - a card is as wide as its words; the label of an arrow down the column stands beside it, and the label of an arrow
//   from what stands beside it has its room where the drawing writes it, along the column when the column goes sideways.
// The steps work in the frame of the direction, along the column and across it, and turn it into the page at the end.
// Every thing is placed in a column or in a lane beside it, below the one before, so none overlaps another and none
// crosses a fence it is not in: the drawing passes the measures of refusals.mjs at the first go. An arrow that passes
// over a thing it does not join stays where it is laid out too: the first drawing turns it around that thing with a bend
// (detours.mjs), and draw.mjs says by name the ones no detour clears, for Claude to retouch with --move or --bend.
import { DIRECTIONS, DOWN } from './directions.mjs';
import { fencesAround } from './fences.mjs';
import {
  ARROW_LABEL_SIZE, BULLSEYE_SIZE, DOT_SIZE, cardHeight, cardWidth, claudeParts, fenceLabelBox, legendSize, measure, personParts, slotSize,
} from './holo.mjs';
import { CARD_SHAPES } from './card-shapes.mjs';
import { LABEL_REACH } from './drawn-line.mjs';

/** The room the first drawing leaves, which a drawing made again keeps for what it adds. */
export const ORIGIN = 20;
export const COLUMN_GAP = 60;      // between two things of the column: the arrow between them
export const LANE_GAP = 24;        // between two things one above the other beside the column
export const SIDE_GAP = 80;        // between the column and what stands beside it, if no label asks for more
export const FENCE_MARGIN = 24;    // between the border of a fence and what it holds
export const BELOW_LABEL = 14;     // between the label of a fence and what it holds
const LABEL_CLEARANCE = 20; // between the label of a fence and the column that comes down through it
const SCENE_GAP = 40;
const HEAD = -1;            // the anchor of what stands before the column: titles, the legend, what nothing ties

const boxAt = ([x, y], { width, height }) => ({ x, y, width, height });
const frameBoxAt = ([along, across], { length, breadth }) => ({ along, across, length, breadth });
const shifted = (box, dx, dy) => ({ ...box, x: box.x + dx, y: box.y + dy });

const PAGE_AXES = [['x', 'width'], ['y', 'height']];
const FRAME_AXES = [['along', 'length'], ['across', 'breadth']];
/** The smallest box around these boxes, on two axes, each `[where a box starts, how far it reaches]`; a box of nothing at 0 for none. */
function boundsOn(axes, boxes) {
  const ends = axes.map(([start, size]) => [Math.min(...boxes.map((box) => box[start])), Math.max(...boxes.map((box) => box[start] + box[size]))]);
  const [[first, firstEnd], [second, secondEnd]] = boxes.length === 0 ? [[0, 0], [0, 0]] : ends;
  const [[firstStart, firstSize], [secondStart, secondSize]] = axes;
  return { [firstStart]: first, [secondStart]: second, [firstSize]: firstEnd - first, [secondSize]: secondEnd - second };
}
/** The smallest box of the page around these boxes; a box of nothing at (0, 0) for none. */
export const bounds = (boxes) => boundsOn(PAGE_AXES, boxes);
const frameBounds = (boxes) => boundsOn(FRAME_AXES, boxes);

const single = (width, height) => ({ width, height, parts: [{ x: 0, y: 0, width, height }], at: [0, 0] });
function fromParts(parts) {
  const { x, y, width, height } = bounds(parts);
  return { width, height, parts: parts.map((part) => shifted(part, -x, -y)), at: [-x, -y] };
}
// A segment has no words to take its size from: a first drawing makes it thin, for the command to give it its size.
const SEGMENT_SIZE = { width: 60, height: 14 };
const FIGURE_PARTS = { person: personParts, claude: claudeParts };
const FOOTPRINTS = {
  card: ({ text, corner, shape }, leastWidth) => {
    const width = Math.max(leastWidth, cardWidth(text, { corner, shape }));
    return single(width, cardHeight(text, { corner, shape, width }));
  },
  segment: () => single(SEGMENT_SIZE.width, SEGMENT_SIZE.height),
  slot: ({ text }) => { const { width, height } = slotSize(text); return single(width, height); },
  text: ({ text, style }) => { const { width, height } = measure(text, style.fontSize ?? 18); return single(width, height); },
  person: ({ text }) => fromParts(FIGURE_PARTS.person(text)),
  claude: ({ text }) => fromParts(FIGURE_PARTS.claude(text)),
  start: () => single(DOT_SIZE, DOT_SIZE),
  end: () => single(BULLSEYE_SIZE, BULLSEYE_SIZE),
};

/**
 * The room a thing that is not a fence takes: its width and height, the parts an arrow lands on (relative to its
 * top left corner), and `at`, where the page's call puts it (for a person and Claude, the figure, not the corner).
 * A card is at least `leastWidth` wide; the other kinds take no width.
 */
export function footprint(thing, leastWidth = 0) {
  return FOOTPRINTS[thing.kind](thing, leastWidth);
}

/** The parts an arrow lands on, for a thing placed in `box`: the figure and caption of a person or Claude, else the box. */
export function partsAt(thing, box) {
  return thing.kind in FIGURE_PARTS ? footprint(thing).parts.map((part) => shifted(part, box.x, box.y)) : [box];
}


/** The outline of a thing placed in `box`, as points of the page, which an arrow lands on; undefined when it lands on the box (a card with no shape, and everything that is not a card). */
export const outlineAt = (thing, box) => CARD_SHAPES[thing.shape ?? 'plain'].outline?.(box.width, box.height).map(([x, y]) => [x + box.x, y + box.y]);

/** Whether the height of a thing follows the width it is given: a card whose shape keeps a proportion. */
export const heightFollowsWidth = (thing) => CARD_SHAPES[thing.shape ?? 'plain'].heightFor !== undefined;

/** How far below the top of a fence what it holds starts, `gap` below its label. */
export const headerOf = (fence, gap = BELOW_LABEL) => { const label = fenceLabelBox(fence.text); return label.y + label.height + gap; };
/** The box the label of a fence that stands in `box` is written in, on the page. */
export const nameBoxAt = (fence, box) => shifted(fenceLabelBox(fence.text), box.x, box.y);
/** Whether a fence `width` wide holds its label: it ends within the right border. */
export const labelFits = (fence, width) => { const label = fenceLabelBox(fence.text); return label.x + label.width <= width; };
/** How wide a fence is laid out to hold its label, with a margin after it. */
export const labelRoom = (fence) => { const label = fenceLabelBox(fence.text); return label.x + label.width + 14; };

/** The page in which a layout works: the things by name, the children of each fence (null: the top), the arrows, the order. */
function contextOf(things, arrows) {
  const childrenOf = new Map([[null, []], ...things.map(({ name }) => [name, []])]);
  things.forEach((thing) => childrenOf.get(thing.parent).push(thing));
  return { byName: new Map(things.map((thing) => [thing.name, thing])), childrenOf, arrows, order: new Map(things.map(({ name }, index) => [name, index])) };
}

const namesUnder = (thing, context) => [thing.name, ...context.childrenOf.get(thing.name).flatMap((child) => namesUnder(child, context))];

/** The direction what a fence holds is laid out along: the one it says, else the one it stands in. */
const directionIn = (fence, around) => DIRECTIONS[fence.direction] ?? around;

/**
 * The direction the things in `container` (the name of a fence, null for the drawing) go along: that of the nearest
 * fence around them that says its own, else `block`, the one of the drawing.
 */
export function directionInside(container, byName, block) {
  const fence = container === null ? undefined : byName.get(container);
  return fence === undefined ? block : directionIn(fence, directionInside(fence.parent, byName, block));
}

// A block is something placed whole: a thing, a fence with what it holds, a legend, a unit. placeAt writes its boxes.
function thingBlock(thing, context, direction) {
  return thing.kind === 'fence' ? fenceBlock(thing, unitBlock(context.childrenOf.get(thing.name), context, directionIn(thing, direction))) : leafBlock(thing);
}

function leafBlock(thing) {
  const { width, height } = footprint(thing);
  return { width, height, placeAt: (x, y, out) => out.boxes.set(thing.name, { x, y, width, height }) };
}

function fenceBlock(fence, inside) {
  const header = headerOf(fence);
  const width = Math.max(inside.width + 2 * FENCE_MARGIN, labelRoom(fence));
  const height = header + inside.height + FENCE_MARGIN;
  return {
    width, height,
    placeAt(x, y, out) {
      out.boxes.set(fence.name, { x, y, width, height });
      inside.placeAt(x + FENCE_MARGIN, y + header, out);
    },
  };
}

/** The width and height of the legend of these legend entries of a holo text, each shown as a card of its colour. */
export const legendFootprint = (items) => legendSize(items.map(({ text }) => ({ sample: 'card', text })));
/**
 * The gap between a thing and what stands beside it, across a column going `direction` (a drawing made again,
 * place-again.mjs, asks it to the left or right on the page: across a column going down), wide enough for the labels of
 * the arrows that join them.
 */
export const sideGap = (arrows, direction = DOWN) => Math.max(SIDE_GAP, ...arrows.filter(({ label }) => label)
  .map(({ label }) => direction.frameSize(measure(label, ARROW_LABEL_SIZE)).breadth + 40));

function legendBlock(items) {
  const { width, height } = legendFootprint(items);
  return { width, height, placeAt: (x, y, out) => out.legends.push({ x, y, items }) };
}

/** Blocks already placed, as one block whose top left corner is where the first of them starts. */
function placedBlock(placed) {
  const { x: left, y: top, width, height } = bounds(placed.map(({ block, x, y }) => boxAt([x, y], block)));
  return { width, height, placeAt: (x, y, out) => placed.forEach((item) => item.block.placeAt(x + item.x - left, y + item.y - top, out)) };
}

/** A block laid out in the frame of `direction`, at `along` and `across`: its box in that frame. */
const laidOut = (block, [along, across], direction) => ({ block, ...frameBoxAt([along, across], direction.frameSize(block)) });
/** Blocks laid out in the frame of `direction`, each `{ block, along, across, length, breadth }`, as one block of the page. */
const laidOutBlock = (laid, direction) => placedBlock(laid.map(({ block, ...box }) => ({ block, ...direction.pageBox(box) })));
/** A block that only takes the place of the page `box` for the thing `name`: a fence the column goes through. */
const boxBlock = (name, { width, height }) => ({ width, height, placeAt: (x, y, out) => out.boxes.set(name, { x, y, width, height }) });
/** A block that writes nothing: room kept free of the page, for the label of an arrow. */
const keptRoom = ({ width, height }) => ({ width, height, placeAt: () => {} });

/**
 * The room a fence the column goes through keeps around what it holds, in the frame of `direction`: its sides
 * (`alongStart`, `alongEnd`, `acrossStart`, `acrossEnd`), its name on top and a margin on the others, and `least`, the
 * length and breadth it cannot go below and still hold its name.
 */
const fenceRoom = (fence, direction) => ({
  ...direction.frameSides({ top: headerOf(fence), right: FENCE_MARGIN, bottom: FENCE_MARGIN, left: FENCE_MARGIN }),
  least: direction.frameSize({ width: labelRoom(fence), height: 0 }),
});

/** The first chain of the arrows: from the first that starts or ends on a thing that is not a person, the longest of the shortest roads. */
function chainOf(links, context) {
  const walks = (name) => context.byName.get(name).kind !== 'person';
  const start = links.map(({ from, to }) => [from, to].find(walks)).find(Boolean);
  const distance = new Map(start === undefined ? [] : [[start, 0]]);
  const previous = new Map();
  const queue = [...distance.keys()];
  while (queue.length > 0) {
    const at = queue.shift();
    for (const { from, to } of links.filter((link) => link.from === at && walks(link.to) && !distance.has(link.to))) {
      distance.set(to, distance.get(at) + 1);
      previous.set(to, from);
      queue.push(to);
    }
  }
  const [last] = [...distance.keys()].sort((one, other) => distance.get(other) - distance.get(one) || context.order.get(one) - context.order.get(other));
  const chain = [];
  for (let at = last; at !== undefined; at = previous.get(at)) chain.unshift(at);
  return chain;
}

/**
 * What the steps of a column layout share: the unit's things, its arrows, the thing each name stands for, its direction.
 * A fence an arrow names, or that says its own direction, stands for what it holds: it is placed whole.
 */
function unitOf(items, arrows, context, direction) {
  const inUnit = new Set(items.flatMap((item) => namesUnder(item, context)));
  const named = new Set(arrows.flatMap(({ from, to }) => [from, to]));
  const standsFor = new Map();
  const visit = (thing, closed) => {
    const placedWhole = thing.kind === 'fence' && (named.has(thing.name) || thing.direction !== undefined);
    const whole = closed ?? (placedWhole ? thing.name : undefined);
    standsFor.set(thing.name, whole ?? thing.name);
    context.childrenOf.get(thing.name).forEach((child) => visit(child, whole));
  };
  items.forEach((item) => visit(item, undefined));
  const fenceInUnit = (name) => {
    const parent = context.byName.get(name).parent;
    return inUnit.has(parent) ? parent : null;
  };
  // Outermost first, as the steps of the layout read them.
  const fencesInUnitAround = (name) => fencesAround(name, fenceInUnit).reverse();
  return { items, arrows, context, standsFor, fencesAround: fencesInUnitAround, direction };
}

/**
 * The column: the chain of the arrows, stopped where it would go back into a fence it has left (a fence is one rectangle),
 * with the block of each of its things and its size in the frame.
 */
function columnOf({ arrows, context, standsFor, fencesAround, direction }) {
  const links = arrows.map((arrow) => ({ ...arrow, from: standsFor.get(arrow.from), to: standsFor.get(arrow.to) })).filter(({ from, to }) => from !== to);
  const chain = chainOf(links, context);
  const left = new Set();
  let end = chain.length;
  chain.reduce((before, name, index) => {
    const around = fencesAround(name);
    before.filter((fence) => !around.includes(fence)).forEach((fence) => left.add(fence));
    if (end === chain.length && around.some((fence) => left.has(fence))) end = index;
    return around;
  }, []);
  const names = chain.slice(0, end);
  const blocks = new Map(names.map((name) => [name, thingBlock(context.byName.get(name), context, direction)]));
  return {
    names,
    index: new Map(names.map((name, index) => [name, index])),
    fences: new Set(names.flatMap(fencesAround)),
    blocks,
    sizes: new Map([...blocks].map(([name, block]) => [name, direction.frameSize(block)])),
  };
}

/**
 * What stands beside the column, each with its block and its size in the frame, its container (null: the unit; else the
 * column fence it is in), its anchor (the index of the column thing it stands beside, or HEAD), its side across the
 * column (`acrossStart`, where persons stand, or `acrossEnd`), its gap from the column and `labelsAlong`, the stretches
 * along the column the labels of its arrows take from where they cross the gap (none when they lie across it).
 * The anchor: the highest column thing an arrow ties it to, else the anchor of a side thing it is tied to, else the
 * last column thing declared before it; within a column fence, one of that fence's.
 */
function sidesOf({ items, arrows, context, standsFor, fencesAround, direction }, column) {
  const childrenIn = (container) => (container === null ? items : context.childrenOf.get(container));
  const sides = [null, ...column.fences].flatMap((container) => childrenIn(container)
    .filter(({ name }) => !column.index.has(name) && !column.fences.has(name))
    .map((thing) => {
      const inside = new Set(namesUnder(thing, context));
      const crossing = arrows.filter(({ from, to }) => inside.has(from) !== inside.has(to))
        .map(({ from, to, label }) => ({ other: inside.has(from) ? to : from, outward: inside.has(from), label }));
      const block = thingBlock(thing, context, direction);
      return { thing, container, inside, crossing, block, size: direction.frameSize(block) };
    }));
  const ownerOf = new Map(sides.flatMap((side) => [...side.inside].map((name) => [name, side])));
  const anchors = new Map(sides.map((side) => {
    const tied = side.crossing.map(({ other }) => column.index.get(standsFor.get(other))).filter((index) => index !== undefined);
    return [side, tied.length === 0 ? undefined : Math.min(...tied)];
  }));
  let found = true;
  while (found) {
    const through = sides.filter((side) => anchors.get(side) === undefined)
      .map((side) => [side, side.crossing.map(({ other }) => anchors.get(ownerOf.get(other))).find((anchor) => anchor !== undefined)])
      .filter(([, anchor]) => anchor !== undefined);
    through.forEach(([side, anchor]) => anchors.set(side, anchor));
    found = through.length > 0;
  }
  const declaredBefore = (side) => {
    const before = column.names.filter((name) => context.order.get(name) < context.order.get(side.thing.name));
    return before.length === 0 ? HEAD : column.index.get(before.at(-1));
  };
  const withinContainer = (side, anchor) => {
    const range = column.names.map((name, index) => [name, index]).filter(([name]) => fencesAround(name).includes(side.container)).map(([, index]) => index);
    return side.container === null ? anchor : Math.min(Math.max(anchor, range[0]), range.at(-1));
  };
  return sides.map((side) => {
    const toPerson = side.crossing.some(({ other, outward }) => outward && context.byName.get(other).kind === 'person');
    return {
      ...side,
      anchor: withinContainer(side, anchors.get(side) ?? declaredBefore(side)),
      side: side.thing.kind === 'person' || toPerson ? 'acrossStart' : 'acrossEnd',
      gap: sideGap(side.crossing, direction),
      labelsAlong: side.crossing.filter(({ label }) => label)
        .flatMap(({ label }) => direction.labelAlong(direction.frameSize(measure(label, ARROW_LABEL_SIZE)).length + LABEL_REACH)),
    };
  });
}

/** The size in the frame of `direction` the label of an arrow of the column takes beside it, with room from the arrow. */
const labelSize = (label, direction) => {
  const { length, breadth } = direction.frameSize(measure(label, ARROW_LABEL_SIZE));
  return { length, breadth: breadth + 30 };
};

/**
 * Along the column: each column fence opening before its first thing and closing after its last and its lanes; each
 * side thing level with its anchor, after the one before it in its lane and the labels of its arrows. Gives each placed
 * thing where it stands along, each column fence its `start` and `end` along, the boxes of the frame the labels of the
 * column's arrows take beside it, and `besideLabels`, the stretches along the labels of the side things' arrows take.
 */
function stackAlong({ arrows, context, standsFor, fencesAround, direction }, column, sides) {
  const alongs = new Map();
  const spans = new Map();
  const laneEnd = new Map();
  const lane = (container, side) => `${container}\u0000${side}`;
  const labels = [];
  const besideLabels = [];
  const roomOf = (fence) => fenceRoom(context.byName.get(fence), direction);
  const close = (fence, along) => {
    const span = spans.get(fence);
    const inside = [
      ...column.names.filter((name) => fencesAround(name).includes(fence)).map((name) => alongs.get(name) + column.sizes.get(name).length),
      ...['acrossStart', 'acrossEnd'].map((side) => laneEnd.get(lane(fence, side)) ?? -Infinity),
      ...[...column.fences].filter((other) => fencesAround(other).includes(fence)).map((other) => spans.get(other).end),
    ];
    const room = roomOf(fence);
    span.end = Math.max(Math.max(...inside) + room.alongEnd, span.start + room.least.length);
    return Math.max(along, span.end + COLUMN_GAP);
  };
  let along = 0;
  const open = [];
  column.names.forEach((name, index) => {
    const around = fencesAround(name);
    while (open.length > 0 && !around.includes(open.at(-1))) along = close(open.pop(), along);
    const opening = around.filter((fence) => !open.includes(fence));
    let start = opening.length > 0 ? along - COLUMN_GAP / 2 : along;
    for (const fence of opening) {
      spans.set(fence, { start });
      start += roomOf(fence).alongStart;
      open.push(fence);
    }
    alongs.set(name, start);
    for (const side of sides.filter(({ container, anchor }) => anchor === index && (container === null || around.includes(container)))) {
      const floor = side.container === null ? -Infinity : spans.get(side.container).start + roomOf(side.container).alongStart;
      const earliest = Math.max((laneEnd.get(lane(side.container, side.side)) ?? -Infinity) + LANE_GAP, floor);
      // Its arrows cross the gap about halfway between its middle and its anchor's, which moves half as far as it does.
      const anchorMiddle = start + column.sizes.get(name).length / 2;
      const crossesAt = (along) => (along + side.size.length / 2 + anchorMiddle) / 2;
      const sideAlong = Math.max(start, earliest, ...side.labelsAlong.map(([from]) => 2 * (earliest - from) - side.size.length / 2 - anchorMiddle));
      const stretches = side.labelsAlong.map(([from, to]) => ({ side, along: crossesAt(sideAlong) + from, length: to - from }));
      alongs.set(side.thing.name, sideAlong);
      laneEnd.set(lane(side.container, side.side), Math.max(sideAlong + side.size.length, ...stretches.map(({ along, length }) => along + length)));
      besideLabels.push(...stretches);
    }
    const next = column.names[index + 1];
    const between = arrows.filter(({ from, to, label }) => label && [standsFor.get(from), standsFor.get(to)].sort().join() === [name, next].sort().join())
      .map(({ label }) => labelSize(label, direction));
    const labelLength = Math.max(0, ...between.map(({ length }) => length));
    const end = start + column.sizes.get(name).length;
    along = end + Math.max(COLUMN_GAP, labelLength + 2 * LANE_GAP);
    between.forEach(({ breadth }) => labels.push({
      ends: [name, next], ...frameBoxAt([(end + along) / 2 - labelLength / 2, direction.labelAcross(breadth)], { length: labelLength, breadth }),
    }));
  });
  while (open.length > 0) along = close(open.pop(), along);
  return { alongs, spans, labels, besideLabels };
}

/**
 * Across the column: the column in the middle, each lane beside what it stands next to, column fences from the innermost
 * out, each wrapping what it holds, its name clear of the column when the column passes over it.
 * Gives each placed thing where it stands across, and each column fence its box of the frame.
 */
function spreadAcross({ context, fencesAround, direction }, column, sides, { alongs, spans, labels }) {
  const acrosses = new Map(column.names.map((name) => [name, -column.sizes.get(name).breadth / 2]));
  const fenceBoxes = new Map();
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
    if (container !== null) {
      const room = fenceRoom(context.byName.get(container), direction);
      const ownLabels = labels.filter(({ ends }) => ends.every((name) => fencesAround(name).includes(container)));
      const contents = frameBounds([...held, ...ownLabels, ...lanes.map((side) => boxOf(side.thing.name, side.size))]);
      const inFence = column.names.map((name) => fencesAround(name).includes(container));
      const crossed = direction.crossesName({ comesIn: inFence.indexOf(true) > 0, goesOut: inFence.lastIndexOf(true) < inFence.length - 1 });
      const startEdge = Math.min(contents.across - room.acrossStart, crossed ? -(room.least.breadth + LABEL_CLEARANCE) : Infinity);
      const endEdge = Math.max(contents.across + contents.breadth + room.acrossEnd, startEdge + room.least.breadth);
      const { start, end } = spans.get(container);
      fenceBoxes.set(container, frameBoxAt([start, startEdge], { length: end - start, breadth: endEdge - startEdge }));
    }
  }
  return { acrosses, fenceBoxes };
}

/**
 * The column and what stands beside it, for the things of one unit (the top, or what a fence holds), along `direction`:
 * the blocks laid out in its frame, and the blocks that stand before the column (titles, what nothing ties), with their order.
 * A fence an arrow names is placed whole, as one thing; a fence the column goes through opens around it.
 */
function columnLayout(items, arrows, context, direction) {
  const unit = unitOf(items, arrows, context, direction);
  const column = columnOf(unit);
  const sides = sidesOf(unit, column);
  const stacked = stackAlong(unit, column, sides);
  const { acrosses, fenceBoxes } = spreadAcross(unit, column, sides, stacked);
  const at = (name) => [stacked.alongs.get(name), acrosses.get(name)];
  const laid = [
    ...column.names.map((name) => laidOut(column.blocks.get(name), at(name), direction)),
    ...sides.filter(({ anchor }) => anchor !== HEAD).map(({ thing, block }) => laidOut(block, at(thing.name), direction)),
    ...[...fenceBoxes].map(([name, box]) => ({ block: boxBlock(name, direction.pageBox(box)), ...box })),
    ...stacked.labels.map(({ ends, ...box }) => ({ block: keptRoom(direction.pageBox(box)), ...box })),
    ...stacked.besideLabels.map(({ side, along, length }) => {
      const across = side.side === 'acrossEnd' ? acrosses.get(side.thing.name) - side.gap : acrosses.get(side.thing.name) + side.size.breadth;
      const box = frameBoxAt([along, across], { length, breadth: side.gap });
      return { block: keptRoom(direction.pageBox(box)), ...box };
    }),
  ];
  const head = sides.filter(({ anchor }) => anchor === HEAD).map(({ thing, block }) => ({ order: context.order.get(thing.name), block }));
  return { laid, head };
}

/**
 * Sibling fences no arrow crosses, as variants: one layout of all their things, keyed by what they are and where, along
 * the direction they say, side by side across `direction`.
 * The keys start with the names of the scenes, so the keys of scenes inside scenes never meet the names around them.
 */
function scenesBlock(scenes, context, direction) {
  const keyOf = new Map();
  const merged = [];
  const sceneNames = scenes.map(({ name }) => name);
  for (const scene of scenes) {
    const seen = new Map();
    const walk = (thing, parentKey) => {
      const what = JSON.stringify([sceneNames, thing.kind, thing.text, thing.corner, thing.style.fontSize, thing.direction, parentKey]);
      const key = `${what}#${seen.get(what) ?? 0}`;
      seen.set(what, (seen.get(what) ?? 0) + 1);
      keyOf.set(thing.name, key);
      if (!merged.some(({ name }) => name === key)) merged.push({ ...thing, name: key, parent: parentKey });
      context.childrenOf.get(thing.name).forEach((child) => walk(child, key));
    };
    context.childrenOf.get(scene.name).forEach((child) => walk(child, null));
  }
  const arrows = context.arrows.filter(({ from, to }) => keyOf.has(from) && keyOf.has(to))
    .map((arrow) => ({ ...arrow, from: keyOf.get(arrow.from), to: keyOf.get(arrow.to) }));
  const mergedContext = contextOf(merged, arrows);
  const inside = unitBlock(mergedContext.childrenOf.get(null), mergedContext, directionIn(scenes[0], direction));
  const broadest = Math.max(...scenes.map((scene) => direction.frameSize(fenceBlock(scene, inside)).breadth));
  const variants = scenes.map((scene) => {
    const room = fenceRoom(scene, direction);
    const insideSize = { ...direction.frameSize(inside), breadth: broadest - (room.acrossStart + room.acrossEnd) };
    const { width, height } = direction.pageBox(frameBoxAt([0, 0], insideSize));
    const frame = fenceBlock(scene, { ...inside, width, height });
    return {
      ...frame,
      placeAt(x, y, out) {
        const all = { boxes: new Map(), legends: [] };
        frame.placeAt(x, y, all);
        const own = namesUnder(scene, context);
        own.filter((name) => context.byName.get(name).kind !== 'legend')
          .forEach((name) => out.boxes.set(name, all.boxes.get(name === scene.name ? name : keyOf.get(name))));
        const ownKeys = new Map(own.map((name) => [keyOf.get(name), context.byName.get(name)]));
        all.legends.map((legend) => ({ ...legend, items: legend.items.filter(({ name }) => ownKeys.has(name)).map(({ name }) => ownKeys.get(name)) }))
          .filter(({ items }) => items.length > 0).forEach((legend) => out.legends.push(legend));
      },
    };
  });
  return laidOutBlock(variants.map((block, index) => laidOut(block, [0, index * (broadest + SCENE_GAP)], direction)), direction);
}

/**
 * The things of one unit, in one block: first, down the page in every direction, the titles and the legend; then the
 * column and what is beside it, and last the scenes, along `direction`.
 */
function unitBlock(items, context, direction) {
  const inUnit = new Set(items.flatMap((item) => namesUnder(item, context)));
  const arrows = context.arrows.filter(({ from, to }) => inUnit.has(from) && inUnit.has(to));
  const isolated = items.filter((item) => {
    const inside = new Set(namesUnder(item, context));
    return item.kind === 'fence' && arrows.every(({ from, to }) => inside.has(from) === inside.has(to));
  });
  // Scenes are laid out as one: they say one direction, or none.
  const scenes = isolated.length >= 2 && isolated.every((fence) => fence.direction === isolated[0].direction) ? isolated : [];
  const legend = items.filter(({ kind }) => kind === 'legend');
  const { laid, head } = columnLayout(items.filter((item) => !scenes.includes(item) && item.kind !== 'legend'), arrows, context, direction);
  const heading = [...head, ...(legend.length > 0 ? [{ order: context.order.get(legend[0].name), block: legendBlock(legend) }] : [])]
    .sort((one, other) => one.order - other.order);
  const body = frameBounds(laid);
  const after = body.along + body.length + (laid.length > 0 ? COLUMN_GAP : 0);
  const drawing = [...laid, ...(scenes.length > 0 ? [laidOut(scenesBlock(scenes, context, direction), [after, body.across], direction)] : [])];
  const stacked = [];
  let top = 0;
  for (const { block } of heading) {
    stacked.push({ block, x: 0, y: top });
    top += block.height + LANE_GAP;
  }
  const headingHeight = stacked.length === 0 ? 0 : top - LANE_GAP + COLUMN_GAP;
  return placedBlock([...stacked, ...(drawing.length > 0 ? [{ block: laidOutBlock(drawing, direction), x: 0, y: headingHeight }] : [])]);
}

/**
 * Where every thing of a flowchart block stands, `{ things, arrows }` as `readFlowchart` gives them:
 * `{ boxes, legends }`, with `boxes` a box
 * `{ x, y, width, height }` by name for every thing but legend entries, and `legends` the legends `{ x, y, items }`.
 */
export function placeThings({ things, arrows, direction = 'TB' }) {
  const context = contextOf(things, arrows);
  const out = { boxes: new Map(), legends: [] };
  unitBlock(context.childrenOf.get(null), context, DIRECTIONS[direction]).placeAt(ORIGIN, ORIGIN, out);
  return out;
}
