// The blocks a first drawing is made of (layout.mjs): a block is something placed whole, a thing, a fence with what it holds, a row of
// fences, a legend, a unit, `{ width, height, placeAt }`, and `placeAt(x, y, out)` writes its boxes and its legends in `out` with its top left
// corner at (x, y).
import { legendSize } from './holo.mjs';
import { frameBoxAt } from './layout-column.mjs';
import { FENCE_MARGIN, bounds, footprint, headerOf, labelRoom } from './thing-room.mjs';

const boxAt = ([x, y], { width, height }) => ({ x, y, width, height });

export function leafBlock(thing) {
  const { width, height } = footprint(thing);
  return { width, height, placeAt: (x, y, out) => out.boxes.set(thing.name, { x, y, width, height }) };
}

export function fenceBlock(fence, inside) {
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

export function legendBlock(items) {
  const { width, height } = legendSize(items);
  return { width, height, placeAt: (x, y, out) => out.legends.push({ x, y, items }) };
}

/** Blocks already placed, as one block whose top left corner is where the first of them starts. */
export function placedBlock(placed) {
  const { x: left, y: top, width, height } = bounds(placed.map(({ block, x, y }) => boxAt([x, y], block)));
  return { width, height, placeAt: (x, y, out) => placed.forEach((item) => item.block.placeAt(x + item.x - left, y + item.y - top, out)) };
}

/** A block laid out in the frame of `direction`, at `along` and `across`: its box in that frame. */
export const laidOut = (block, [along, across], direction) => ({ block, ...frameBoxAt([along, across], direction.frameSize(block)) });
/** Blocks laid out in the frame of `direction`, each `{ block, along, across, length, breadth }`, as one block of the page. */
export const laidOutBlock = (laid, direction) => placedBlock(laid.map(({ block, ...box }) => ({ block, ...direction.pageBox(box) })));
/** A block that only takes the place of the page `box` for the thing `name`: a fence the column goes through. */
export const boxBlock = (name, { width, height }) => ({ width, height, placeAt: (x, y, out) => out.boxes.set(name, { x, y, width, height }) });
/** A block that writes nothing: room kept free of the page, for the label of an arrow. */
export const keptRoom = ({ width, height }) => ({ width, height, placeAt: () => {} });
