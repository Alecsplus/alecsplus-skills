// Where each thing of a holo text stands when the text gives no positions: the first drawing, which Claude then retouches.
// The rules are the ones the drawings made from a text outside holo followed, along the direction of the block, or of a fence
// that says its own (directions.mjs; the words below say them top to bottom, and left and right are across the column):
// - the chain the arrows make, from the first arrow the block writes, goes down a column in the middle;
// - a thing tied to one of the column stands beside it, at its height: persons, and what goes to a person, on the left,
//   the rest on the right; a thing tied to nothing stands beside the last one of the column declared before it;
// - a fence wraps its things with a margin, nested too, and its label, at its top left in every direction, stays clear
//   of the column the arrows come down; a fence that says its own direction is placed whole, as one thing;
// - the titles and the legend, that of a page of one block (page-legend.mjs), stand above the drawing, down the page, in every direction;
// - two or more scenes, sibling fences no arrow crosses, stand side by side, the same things in the same place;
// - sibling fences that all end in one thing, or that one thing sends to, stand in a row across the column (fence-rows.mjs), side
//   by side in the order of the text and as long as the longest, and what they share comes after the row, or before it;
// - a card is as wide as its words; the label of an arrow down the column stands beside it, and the label of an arrow
//   from what stands beside it has its room where the drawing writes it, along the column when the column goes sideways;
//   two things one after the other beside the column stand far enough apart for the label of an arrow between them.
// The steps work in the frame of the direction, along the column and across it (layout-column.mjs), and turn it into the page at the end.
// Every thing is placed in a column or in a lane beside it, below the one before, so none overlaps another and none
// crosses a fence it is not in: the drawing passes the measures of refusals.mjs at the first go. An arrow that passes
// over a thing it does not join stays where it is laid out too: the first drawing turns it around that thing with a bend
// (detours.mjs), and draw.mjs says by name the ones no detour clears, for Claude to retouch with --move or --bend.
import { DIRECTIONS, DOWN } from './directions.mjs';
import { FENCE_ROW, withFenceRows } from './fence-rows.mjs';
import { fencesAround } from './fences.mjs';
import { ARROW_LABEL_SIZE, measure } from './holo.mjs';
import { LABEL_REACH } from './drawn-line.mjs';
import { boxBlock, fenceBlock, keptRoom, laidOut, laidOutBlock, leafBlock, legendBlock, placedBlock } from './layout-blocks.mjs';
import { chainOf } from './layout-chain.mjs';
import { HEAD, frameBounds, frameBoxAt, gapFor, labelSize, laneOf, reachToColumn, spreadAcross, stackAlong } from './layout-column.mjs';
import { rowBlock, scenesBlock } from './layout-side-by-side.mjs';
import { contextOf, directionIn, isRow, namesUnder } from './layout-things.mjs';
import { kindNamed } from './thing-kinds.mjs';
import { COLUMN_GAP, LANE_GAP, ORIGIN, SIDE_GAP } from './thing-room.mjs';

// The block (layout-blocks.mjs) of a thing that is not a leaf, by its kind.
const BLOCKS = {
  fence: (fence, context, direction) => fenceBlock(fence, insideBlock(fence, context, direction)),
  [FENCE_ROW]: (row, context, direction) => rowBlock(row, context, direction, insideBlock),
};
const thingBlock = (thing, context, direction) => (BLOCKS[thing.kind] ?? leafBlock)(thing, context, direction);

/** What a fence that stands along `direction` holds, laid out along its own. */
const insideBlock = (fence, context, direction) => unitBlock(context.childrenOf.get(fence.name), context, directionIn(fence, direction));

/**
 * The gap between a thing and what stands beside it, across a column going `direction` (a drawing made again,
 * place-again.mjs, asks it to the left or right on the page: across a column going down), wide enough for the labels of
 * the arrows that join them.
 */
export const sideGap = (arrows, direction = DOWN) => Math.max(SIDE_GAP, ...arrows.filter(({ label }) => label)
  .map(({ label }) => direction.frameSize(measure(label, ARROW_LABEL_SIZE)).breadth + 40));

/** Whether a thing stands beside the column of the arrows, never in it, as its kind says. */
const isBesideColumn = (thing) => !isRow(thing) && kindNamed(thing.kind).isBesideColumn;

/**
 * What the steps of a column layout share: the unit's things, its arrows, the thing each name stands for, its direction, and the
 * `meetings`, `[from, to]`, where the arrows go between a row of fences and what its fences share.
 * A fence an arrow names, or that says its own direction, and a row of fences stand for what they hold: they are placed whole.
 */
function unitOf(items, arrows, context, direction) {
  const inUnit = new Set(items.flatMap((item) => namesUnder(item, context)));
  const named = new Set(arrows.flatMap(({ from, to }) => [from, to]));
  const standsFor = new Map();
  const visit = (thing, closed) => {
    const placedWhole = isRow(thing) || (thing.kind === 'fence' && (named.has(thing.name) || thing.direction !== undefined));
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
  const rows = [...standsFor].filter(([name, whole]) => name === whole).map(([name]) => context.byName.get(name)).filter(isRow);
  const meetings = rows.flatMap(({ name, outOf, into }) => [
    ...outOf.filter((shared) => inUnit.has(shared)).map((shared) => [standsFor.get(shared), name]),
    ...into.filter((shared) => inUnit.has(shared)).map((shared) => [name, standsFor.get(shared)]),
  ]);
  return { items, arrows, context, standsFor, meetings, fencesAround: fencesInUnitAround, direction };
}

/** The column: the chain of the arrows (layout-chain.mjs), with the block of each of its things and its size in the frame. */
function columnOf({ arrows, context, standsFor, meetings, fencesAround, direction }) {
  const links = arrows.map((arrow) => ({ ...arrow, from: standsFor.get(arrow.from), to: standsFor.get(arrow.to) })).filter(({ from, to }) => from !== to);
  const walks = (name) => !isBesideColumn(context.byName.get(name));
  const names = chainOf({ links, meetings, walks, order: context.order, fencesAround });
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
 * along the column the labels of its arrows take from where they cross the gap (none when they lie across it, and none
 * for an arrow to a thing of its own lane, which runs along the lane and crosses no gap).
 * The anchor: the highest column thing an arrow ties it to, else the anchor of a side thing it is tied to, else the
 * last column thing declared before it; within a column fence, one of that fence's. What the fences of a row of the column all
 * end in is tied to what comes after the row, and what they all start from to what comes before it.
 */
function sidesOf({ items, arrows, context, standsFor, meetings, fencesAround, direction }, column) {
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
  const tiedAt = (side, name) => {
    const index = column.index.get(name);
    const isAfter = meetings.some(([from, to]) => from === name && side.inside.has(to));
    const isBefore = meetings.some(([from, to]) => to === name && side.inside.has(from));
    const beyondRow = index + Number(isAfter) - Number(isBefore);
    return column.names[beyondRow] === undefined ? index : beyondRow;
  };
  const anchors = new Map(sides.map((side) => {
    const tied = side.crossing.map(({ other }) => tiedAt(side, standsFor.get(other))).filter((index) => index !== undefined);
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
  const standing = sides.map((side) => {
    const toBesideColumn = side.crossing.some(({ other, outward }) => outward && isBesideColumn(context.byName.get(other)));
    return {
      ...side,
      anchor: withinContainer(side, anchors.get(side) ?? declaredBefore(side)),
      side: isBesideColumn(side.thing) || toBesideColumn ? 'acrossStart' : 'acrossEnd',
    };
  });
  const inOrder = beforeTheirRows(standing, meetings);
  const laneOfName = new Map(inOrder.flatMap((side) => [...side.inside].map((name) => [name, laneOf(side)])));
  return inOrder.map((side) => {
    const isAlongLane = ({ other }) => laneOfName.get(other) === laneOf(side);
    const acrossGap = side.crossing.filter((arrow) => !isAlongLane(arrow));
    return {
      ...side,
      gap: Math.max(sideGap(acrossGap, direction), ...side.crossing.filter(isAlongLane).filter(({ label }) => label).map(({ label }) => reachToColumn(side, label, direction))),
      labelsAlong: acrossGap.filter(({ label }) => label)
        .flatMap(({ label }) => direction.labelAlong(direction.frameSize(measure(label, ARROW_LABEL_SIZE)).length + LABEL_REACH)),
    };
  });
}

/**
 * The `sides` in the order they stand along the column, each thing a whole row of fences starts from before that row when neither is in
 * the column: beside the column thing before the one the row stands beside, or first beside the same one when there is none before.
 */
function beforeTheirRows(sides, meetings) {
  return meetings.reduce((standing, [from, to]) => {
    const [first, row] = [from, to].map((name) => standing.find(({ thing }) => thing.name === name));
    const isLate = first !== undefined && row !== undefined && (first.anchor > row.anchor || (first.anchor === row.anchor && standing.indexOf(first) > standing.indexOf(row)));
    const others = standing.filter((side) => side !== first);
    const at = others.indexOf(row);
    return isLate ? [...others.slice(0, at), { ...first, anchor: row.anchor === HEAD ? HEAD : Math.max(0, row.anchor - 1) }, ...others.slice(at)] : standing;
  }, sides);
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
  const { acrosses, fenceBoxes, laneLabelBoxes } = spreadAcross(unit, column, sides, stacked);
  const at = (name) => [stacked.alongs.get(name), acrosses.get(name)];
  const laid = [
    ...column.names.map((name) => laidOut(column.blocks.get(name), at(name), direction)),
    ...sides.filter(({ anchor }) => anchor !== HEAD).map(({ thing, block }) => laidOut(block, at(thing.name), direction)),
    ...[...fenceBoxes].map(([name, box]) => ({ block: boxBlock(name, direction.pageBox(box)), ...box })),
    ...[...stacked.labels.map(({ ends, ...box }) => box), ...laneLabelBoxes].map((box) => ({ block: keptRoom(direction.pageBox(box)), ...box })),
    ...stacked.besideLabels.map(({ side, along, length }) => {
      const across = side.side === 'acrossEnd' ? acrosses.get(side.thing.name) - side.gap : acrosses.get(side.thing.name) + side.size.breadth;
      const box = frameBoxAt([along, across], { length, breadth: side.gap });
      return { block: keptRoom(direction.pageBox(box)), ...box };
    }),
  ];
  const head = sides.filter(({ anchor }) => anchor === HEAD).map(({ thing, ...side }) => ({ ...side, order: context.order.get(thing.name) }));
  return { laid, head };
}

/**
 * What stands before the column, one under the other down the page in every direction: `{ placed, height }`, its blocks and the room kept
 * for the labels of the arrows between two that follow, each at its place, and how high it all is. A `heading` is `{ block }`, with what
 * it holds (`inside`) and its arrows (`crossing`) when it is a thing an arrow can name, as `sidesOf` gives them.
 */
function stackedHeading(heading) {
  const placed = [];
  let height = 0;
  heading.forEach(({ block, crossing = [] }, index) => {
    const before = heading[index - 1];
    const labels = crossing.filter(({ other, label }) => label && before?.inside?.has(other)).map(({ label }) => labelSize(label, DOWN));
    const top = before === undefined ? 0 : height + gapFor(labels, LANE_GAP);
    const middle = before === undefined ? 0 : (before.block.width + block.width) / 4;
    placed.push({ block, x: 0, y: top }, ...labels.map(({ length, breadth }) => ({
      block: keptRoom(DOWN.pageBox({ length, breadth })), x: middle + DOWN.labelAcross(breadth), y: (height + top - length) / 2,
    })));
    height = top + block.height;
  });
  return { placed, height };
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
  const drawing = [...laid, ...(scenes.length > 0 ? [laidOut(scenesBlock(scenes, context, direction, unitBlock), [after, body.across], direction)] : [])];
  const { placed, height } = stackedHeading(heading);
  const top = placed.length === 0 ? 0 : height + COLUMN_GAP;
  return placedBlock([...placed, ...(drawing.length > 0 ? [{ block: laidOutBlock(drawing, direction), x: 0, y: top }] : [])]);
}

/**
 * Where every thing of a flowchart block stands, `{ things, arrows }` as `readFlowchart` gives them:
 * `{ boxes, legends }`, with `boxes` a box
 * `{ x, y, width, height }` by name for every thing but legend entries, and `legends` the legends `{ x, y, items }`. `room` is how far
 * some things stand from the one before them more than the rules above leave, by name (`contextOf`, layout-things.mjs): none, when not given.
 */
export function placeThings({ things, arrows, direction = 'TB' }, room) {
  const context = contextOf(withFenceRows(things, arrows), arrows, room);
  const out = { boxes: new Map(), legends: [] };
  unitBlock(context.childrenOf.get(null), context, DIRECTIONS[direction]).placeAt(ORIGIN, ORIGIN, out);
  return out;
}
