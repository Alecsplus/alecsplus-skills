// The room each thing of a drawing takes, and the room left around it: its box and the parts an arrow lands on, the gaps
// between a thing and the next, what a fence keeps for its label and its margins. Where a thing stands is said by who
// places it: the first drawing (layout.mjs), or a drawing made again (place-again.mjs).
import { CARD_SHAPES, judgedBox, outlineOn } from './card-shapes.mjs';
import { fenceLabelBox } from './holo.mjs';
import { kindNamed } from './thing-kinds.mjs';

/** The room the first drawing leaves, which a drawing made again keeps for what it adds. */
export const ORIGIN = 20;
export const COLUMN_GAP = 60;      // between two things of the column: the arrow between them
export const LANE_GAP = 24;        // between two things one above the other beside the column
export const SIDE_GAP = 80;        // between the column and what stands beside it, if no label asks for more
export const FENCE_MARGIN = 24;    // between the border of a fence and what it holds
export const BELOW_LABEL = 14;     // between the label of a fence and what it holds

const shifted = (box, dx, dy) => ({ ...box, x: box.x + dx, y: box.y + dy });
/** A part of a thing (`partsAt`) moved with the lines it is drawn by, when it has them. */
const partShifted = ({ lines, ...box }, dx, dy) => ({
  ...shifted(box, dx, dy), ...(lines === undefined ? {} : { lines: lines.map((line) => line.map(([x, y]) => [x + dx, y + dy])) }),
});

const PAGE_AXES = [['x', 'width'], ['y', 'height']];
/** The smallest box around these boxes, on two axes, each `[where a box starts, how far it reaches]`; a box of nothing at 0 for none. */
export function boundsOn(axes, boxes) {
  const ends = axes.map(([start, size]) => [Math.min(...boxes.map((box) => box[start])), Math.max(...boxes.map((box) => box[start] + box[size]))]);
  const [[first, firstEnd], [second, secondEnd]] = boxes.length === 0 ? [[0, 0], [0, 0]] : ends;
  const [[firstStart, firstSize], [secondStart, secondSize]] = axes;
  return { [firstStart]: first, [secondStart]: second, [firstSize]: firstEnd - first, [secondSize]: secondEnd - second };
}
/** The smallest box of the page around these boxes; a box of nothing at (0, 0) for none. */
export const bounds = (boxes) => boundsOn(PAGE_AXES, boxes);
/** The middle of a box, `[x, y]`. */
export const centre = ({ x, y, width, height }) => [x + width / 2, y + height / 2];

/**
 * The room a thing that is not a fence takes: its width and height, the parts an arrow lands on (relative to its
 * top left corner), and `at`, where the page's call puts it (for a person, Claude and a figure, the figure, not the corner).
 * A card is at least `leastWidth` wide; the other kinds take no width.
 */
export function footprint(thing, leastWidth = 0) {
  const parts = kindNamed(thing.kind).parts(thing, leastWidth);
  const { x, y, width, height } = bounds(parts);
  return { width, height, parts: parts.map((part) => partShifted(part, -x, -y)), at: [-x, -y] };
}

/** The outline of a thing placed in `box`, as points of the page, which an arrow lands on; undefined when it lands on the box (a card with no shape, and everything that is not a card). */
export const outlineAt = (thing, box) => outlineOn(thing.shape ?? 'plain', box);

/**
 * The parts an arrow lands on, for a thing placed in `box`: the figure and caption of a person, Claude or a figure, else the box. A part
 * drawn by lines an arrow lands on, and not on its border, has them as `lines`, each a list of points of the page. Each part is also what
 * an arrow passing by is judged on (`judgedBox`).
 */
export function partsAt(thing, box) {
  const outline = outlineAt(thing, box);
  return kindNamed(thing.kind).isFigure ? footprint(thing).parts.map((part) => partShifted(part, box.x, box.y))
    : [outline === undefined ? box : { ...judgedBox(thing.shape, box), lines: [outline] }];
}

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

/**
 * The room a fence the column goes through keeps around what it holds, in the frame of `direction`: its sides
 * (`alongStart`, `alongEnd`, `acrossStart`, `acrossEnd`), its name on top and a margin on the others, and `least`, the
 * length and breadth it cannot go below and still hold its name.
 */
export const fenceRoom = (fence, direction) => ({
  ...direction.frameSides({ top: headerOf(fence), right: FENCE_MARGIN, bottom: FENCE_MARGIN, left: FENCE_MARGIN }),
  least: direction.frameSize({ width: labelRoom(fence), height: 0 }),
});
