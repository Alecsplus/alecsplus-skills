// The strokes a figure is drawn by, written as text in a square of 100 by 100 px, its zero at the top left: a stroke a line, drawn in
// the order they are written, each a word of `STROKES` and then its points, `x,y`:
//   shape 4,16 96,16 50,98      a closed form, filled, from corner to corner
//   line 50,22 50,50 70,60      a line that goes straight from point to point
//   curve 4,16 50,30 96,16      a line that goes smoothly through its points
//   circle 50,50 15             a round form, filled: its centre and its radius
// A stroke read is `{ points, line, isFilled, isCurved }`: the points the page draws it through, and the line it draws, which is what is
// measured; a new word is a new row.
import assert from 'node:assert/strict';
import { curveThrough } from './curve.mjs';

const CIRCLE_STEPS = 24; // the points of a circle: round to the eye, and a multiple of 4, so it reaches its radius on its four sides

const straight = (points, isFilled) => ({ points, line: points, isFilled, isCurved: false });

const STROKES = {
  shape: (points) => straight([...points, points[0]], true),
  line: (points) => straight(points, false),
  // Of two points rough.js draws a straight line.
  curve: (points) => ({ points, line: points.length > 2 ? curveThrough(points) : points, isFilled: false, isCurved: true }),
  circle: ([[x, y], [radius]]) => STROKES.shape(Array.from({ length: CIRCLE_STEPS }, (_, step) => {
    const angle = (2 * Math.PI * step) / CIRCLE_STEPS;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  })),
};

function strokeOf(line) {
  const [word, ...places] = line.split(/\s+/);
  assert(Object.hasOwn(STROKES, word), `holo has no stroke "${word}" in "${line}": it has ${Object.keys(STROKES).join(', ')}`);
  return STROKES[word](places.map((place) => place.split(',').map(Number)));
}

/** The strokes `written` says, in its order. */
export const readStrokes = (written) => written.trim().split(/\s*\n\s*/).map(strokeOf);

/** The smallest box around `strokes` as the page draws them, in their square. */
export function strokesBox(strokes) {
  const [xs, ys] = [0, 1].map((axis) => strokes.flatMap(({ line }) => line.map((point) => point[axis])));
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}
