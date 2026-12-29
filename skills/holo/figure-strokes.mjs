// The strokes a figure is drawn by, written as text in a square of 100 by 100 px, its zero at the top left: a stroke a line, drawn in
// the order they are written, each a word of `STROKES` and then its points, `x,y`:
//   shape 4,16 96,16 50,98      a closed form, filled, from corner to corner
//   curve 4,16 50,30 96,16      a line that goes smoothly through its points
// A stroke read is `{ points, isFilled, isCurved }`, its points as the page draws them; a new word is a new row.
import assert from 'node:assert/strict';

const STROKES = {
  shape: (points) => ({ points: [...points, points[0]], isFilled: true, isCurved: false }),
  curve: (points) => ({ points, isFilled: false, isCurved: true }),
};

function strokeOf(line) {
  const [word, ...places] = line.split(/\s+/);
  assert(Object.hasOwn(STROKES, word), `holo has no stroke "${word}" in "${line}": it has ${Object.keys(STROKES).join(', ')}`);
  return STROKES[word](places.map((place) => place.split(',').map(Number)));
}

/** The strokes `written` says, in its order. */
export const readStrokes = (written) => written.trim().split(/\s*\n\s*/).map(strokeOf);

/** The smallest box around `strokes`, in their square. */
export function strokesBox(strokes) {
  const [xs, ys] = [0, 1].map((axis) => strokes.flatMap(({ points }) => points.map((point) => point[axis])));
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}
