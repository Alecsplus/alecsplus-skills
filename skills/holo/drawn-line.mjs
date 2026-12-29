// Where an arrow drawn along a path passes on the page: one place for the page that draws it (holo.mjs) and for the
// judgment of what it passes over (strokes.mjs), so that what is said crossed is what is seen crossed (MEASURED in THE-WAY.md).

import { distanceToClear, passingOver } from './strokes.mjs';

// An arrow is drawn by hand, never with a ruler: with no bends it bows to its left by a twentieth of its length, 36 px at
// most, a light arc and not a belly; with bends it passes smoothly through them. Both are Excalidraw's curved arrow.
const BOW_SHARE = 0.05;
const BOW_AT_MOST = 36;
// Points of the drawn line along each stretch of its curve. The straight lines between them stray from the curve, measured,
// by under a tenth of a pixel with no bends, and with bends by under a quarter of one percent of the longest stretch:
// under a pixel up to 400 px, 2.3 px at 1000 px. Even, so the middle of a stretch is one of them.
const STEPS = 16;

// How far from the drawn line its label stands, square to the stretch it stands by: one that goes across, one that goes
// down the page.
const LABEL_GAP = 8;
const LABEL_BESIDE = 14;
/** How far from the straight line of an arrow going down the page its label can start, by the middle: beside the arc as far as it bows. */
export const LABEL_REACH = LABEL_BESIDE + BOW_AT_MOST;
// Where along its stretch, from its start, a label stands when the places by the middle are closed, nearest the middle
// first; never in the fifth of the stretch near an end, where it would look the card's.
const LABEL_SLIDES = [0.3, 0.7, 0.2, 0.8];

const lengthOf = ([[ax, ay], [bx, by]]) => Math.hypot(bx - ax, by - ay);

/** The unit step to the left of the way from `from` to `to`, the side an arrow with no bends bows to; (0, 0) for no way. */
const leftOf = ([ax, ay], [bx, by]) => {
  const length = Math.hypot(bx - ax, by - ay) || 1;
  return [(by - ay) / length, -(bx - ax) / length];
};

/** How far, and which way, an arrow with no bends from `from` to `to` bows at its middle: `[x, y]` from the straight line. */
const bowOf = (from, to) => {
  const bow = Math.min(Math.hypot(to[0] - from[0], to[1] - from[1]) * BOW_SHARE, BOW_AT_MOST);
  return leftOf(from, to).map((step) => step * bow);
};

/** The points the arrow along `path` is drawn through: `path` when it bends, else its two ends with a point beside their middle. */
export function handDrawnPoints(path) {
  const [from, to] = [path[0], path.at(-1)];
  const [bowX, bowY] = bowOf(from, to);
  const beside = [(from[0] + to[0]) / 2 + bowX, (from[1] + to[1]) / 2 + bowY];
  return path.length > 2 ? path : [from, beside, to];
}

/** The index of the longest stretch of `path`, `[start, ...bends, end]`; the first of those equally long. */
export function longestStretchIndex(path) {
  const lengths = path.slice(1).map((point, index) => lengthOf([path[index], point]));
  return lengths.indexOf(Math.max(...lengths));
}

// How much each of the four points of a Bézier curve weighs at each of the `STEPS` points of a stretch.
const WEIGHTS = Array.from({ length: STEPS }, (_, index) => (index + 1) / STEPS)
  .map((t) => [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3]);
const weighed = ([ofStart, ofFirst, ofSecond, ofEnd], start, first, second, end) => ofStart * start + ofFirst * first + ofSecond * second + ofEnd * end;

/**
 * The line the page draws for the arrow along `path` (`[start, ...bends, end]`), `[[x, y], ...]` from its start to its
 * end: the curve rough.js draws through `handDrawnPoints(path)` for an element with roundness, as render.mjs and
 * Excalidraw do (a Catmull-Rom spline, curveTightness 0, its two ends doubled), in points `STEPS` to a stretch.
 */
export function drawnLine(path) {
  const points = handDrawnPoints(path);
  const doubled = [points[0], ...points, points.at(-1)];
  return [points[0], ...points.slice(1).flatMap((end, index) => {
    const [before, start, , after] = doubled.slice(index, index + 4);
    const first = [0, 1].map((axis) => start[axis] + (end[axis] - before[axis]) / 6);
    const second = [0, 1].map((axis) => end[axis] - (after[axis] - start[axis]) / 6);
    return WEIGHTS.map((weights) => [weighed(weights, start[0], first[0], second[0], end[0]), weighed(weights, start[1], first[1], second[1], end[1])]);
  })];
}

/** Of `line`, the line the page draws along `path` (`drawnLine`), stretch `index`: with bends, the points of that stretch; with none, the whole arc. */
export const drawnStretch = (path, index, line = drawnLine(path)) => (path.length > 2 ? line.slice(index * STEPS, (index + 1) * STEPS + 1) : line);

/**
 * The places the label of the arrow along `path` can stand, one by one as they are asked for, each `{ x, y, width, height }` for a label of `width` ×
 * `height`, the one it takes when nothing is in the way first; all by the longest stretch of the arrow, on its two sides,
 * square to the straight line between the two points of the stretch, whichever way it goes: 14 px from it, the side toward
 * the right of the page first, when it goes down the page more than across; 8 px when it goes across, the upper side first
 * with bends, else the side the arc does not bow to.
 * The first two stand by the middle of the stretch. With bends that is the middle as the page draws it, which strays from
 * the straight line by as much as the curve through the bends swings out. With no bends it is the middle of the straight
 * line between the ends; the arc stays on one side of that line, bowing most at its middle: on that side the label stands
 * as far again, past the arc. Where the drawn line of the stretch (with no bends, the whole arc) still passes over a
 * place, as a curve that bends toward it does, the place goes on along its side until it stands as far past the line: the
 * drawn line never passes over any of them, whatever its length.
 * The others stand further along the same stretch, `LABEL_SLIDES` of the way from its start, the nearest to the middle
 * first and each on the two sides: a label that both places by the middle leave covered goes on along its arrow, where it
 * still says whose it is and does not look the card's.
 * Last come the same places laid flat, in the same order, for a slanting arrow whose label, square to it, climbs or
 * drops out of the room there is: beside the arrow at its height when it goes down the page more than across, above or
 * below it when it goes across.
 * `drawn` is the line of the arrow (`drawnLine`), given by who has it already.
 */
export function* labelBoxes(path, { width, height }, drawn = drawnLine(path)) {
  const bends = path.length > 2;
  const index = longestStretchIndex(path);
  const [start, end] = [path[index], path[index + 1]];
  const steep = Math.abs(end[1] - start[1]) > Math.abs(end[0] - start[0]);
  const line = drawnStretch(path, index, drawn);
  const [x, y] = bends ? line[STEPS / 2] : [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
  const [bowX, bowY] = bends ? [0, 0] : bowOf(start, end);
  const left = leftOf(start, end);
  const right = left.map((step) => -step);
  const leftFirst = steep ? left[0] > 0 : bends && left[1] < 0;
  const gap = steep ? LABEL_BESIDE : LABEL_GAP;
  const passing = passingOver(line);
  const sides = leftFirst ? [left, right] : [right, left];
  const flat = sides.map(([acrossX, acrossY]) => (steep ? [Math.sign(acrossX), 0] : [0, Math.sign(acrossY)]));
  const besideAt = (share, away) => {
    const [alongX, alongY] = [x + (end[0] - start[0]) * (share - 0.5), y + (end[1] - start[1]) * (share - 0.5)];
    const placed = (distance) => ({ x: alongX + away[0] * distance - width / 2, y: alongY + away[1] * distance - height / 2, width, height });
    const distance = gap + Math.max(0, bowX * away[0] + bowY * away[1]) + Math.abs(away[0]) * width / 2 + Math.abs(away[1]) * height / 2;
    const beside = placed(distance);
    return passing(beside) ? placed(distance + distanceToClear(line, beside, away) + gap) : beside;
  };
  for (const ways of [sides, flat]) {
    for (const share of [0.5, ...LABEL_SLIDES]) {
      for (const away of ways) yield besideAt(share, away);
    }
  }
}
