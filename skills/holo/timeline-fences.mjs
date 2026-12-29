// The fence round the moments of a section of a timeline: where it stands round them now, what each of them saves of it, and where it
// stood in the drawing before.
//
// A fence is as wide as the moments it holds, or as its name when that is wider: it then goes past them on the right. Each moment of
// a section saves how far the fence goes on its two sides (`fenceLeft`, `fenceRight`), so the drawing after knows where the fence
// stood, whichever moments the text still has.

import { SAME } from './columns.mjs';
import { fenceLabelBox } from './holo.mjs';
import { bounds } from './thing-room.mjs';
import { overlaps } from './strokes.mjs';

/** How far the side of the fence of a section stands from the moments it holds. */
export const FENCE_SIDE = 18;
const FENCE_TOP_GAP = 12;
const FENCE_BOTTOM = 16;

/** The room a fence needs for its name: how far its left edge is from its right edge at least. */
export const nameRoom = (text) => { const { x, width } = fenceLabelBox(text); return x + width + x; };

/** The fence round the columns `held` (each `{ x, y, width, height }`) of the section `{ name, text }`, wide enough for its words. */
export function fenceOf({ name, text }, held) {
  const { y, height } = fenceLabelBox(text);
  const around = bounds(held);
  const top = around.y - (y + height + FENCE_TOP_GAP);
  return { name, text, x: around.x - FENCE_SIDE, y: top, width: Math.max(around.width + 2 * FENCE_SIDE, nameRoom(text)), height: around.y + around.height + FENCE_BOTTOM - top };
}

/** What the line of a moment that takes `box` saves of the `fence` of its section: how far it goes on the two sides of the box; nothing with no fence. */
export const fenceBeside = (box, fence) => (fence === undefined ? {}
  : { fenceLeft: box.x - fence.x, fenceRight: fence.x + fence.width - (box.x + box.width) });

/** Whether the fences `one` and `other` stand one over the other: two that touch, but for the error of the sums, do not. */
export const isFenceOver = (one, other) => overlaps(one, { x: other.x + SAME, y: other.y + SAME, width: other.width - 2 * SAME, height: other.height - 2 * SAME });

/** Whether a moment, from its box saved, had a fence round it in the drawing before. */
export const isFenced = ({ fenceLeft }) => fenceLeft !== undefined;

/** Whether two moments, from their boxes saved, had the same fence round them in the drawing before. */
export const isSameFence = (one, other) => [({ x, fenceLeft }) => x - fenceLeft, ({ x, width, fenceRight }) => x + width + fenceRight]
  .every((side) => Math.abs(side(one) - side(other)) < SAME);

/**
 * The fence of a section in the drawing before, from the boxes saved of the moments it still holds: how wide it was, and how far `past`
 * them it went for its name or for a moment taken away since. A drawing that saved no fence had smaller names: it counts as wide as its moments.
 */
export function fenceBefore(boxes) {
  const left = Math.min(...boxes.map(({ x, fenceLeft = FENCE_SIDE }) => x - fenceLeft));
  const right = Math.max(...boxes.map(({ x, width, fenceRight = FENCE_SIDE }) => x + width + fenceRight));
  return { width: right - left, past: right - FENCE_SIDE - Math.max(...boxes.map(({ x, width }) => x + width)) };
}
