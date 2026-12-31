// The strokes a figure is drawn by, of holo (figures.mjs) or described in a holo text (described-figures.mjs), written as text in a square
// of 100 by 100 px, its zero at the top left: a stroke a line, drawn in the order they are written, each a word of `STROKES` and then its
// points, `x,y`:
//   shape 4,16 96,16 50,98      a closed form, filled, from corner to corner
//   line 50,22 50,50 70,60      a line that goes straight from point to point
//   curve 4,16 50,30 96,16      a line that goes smoothly through its points
//   circle 50,50 15             a round form, filled: its centre and its radius
// A stroke read is `{ points, line, isFilled, isCurved }`: the points the page draws it through, and the line it draws, which is what is
// measured; a new word is a new row.
import assert from 'node:assert/strict';
import { curveThrough } from './curve.mjs';

const CIRCLE_STEPS = 24; // the points of a circle: round to the eye, and a multiple of 4, so it reaches its radius on its four sides

const POINT = /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/;
const LENGTH = /^\d+(?:\.\d+)?$/;
const arePoints = (places, least) => places.length >= least && places.every((place) => POINT.test(place));

const straight = (points, isFilled) => ({ points, line: points, isFilled, isCurved: false });
const closed = (points) => straight([...points, points[0]], true);

// Each word: what it `takes`, as a refusal says it, whether what is written after it is that, and the stroke it draws.
const STROKES = {
  shape: { takes: 'three points at least, each x,y', isTaken: (places) => arePoints(places, 3), drawn: closed },
  line: { takes: 'two points at least, each x,y', isTaken: (places) => arePoints(places, 2), drawn: (points) => straight(points, false) },
  curve: {
    takes: 'two points at least, each x,y',
    isTaken: (places) => arePoints(places, 2),
    // Of two points rough.js draws a straight line.
    drawn: (points) => ({ points, line: points.length > 2 ? curveThrough(points) : points, isFilled: false, isCurved: true }),
  },
  circle: {
    takes: 'its centre, x,y, and its radius, above 0',
    isTaken: ([centre, radius, ...more]) => POINT.test(centre) && LENGTH.test(radius) && Number(radius) > 0 && more.length === 0,
    drawn: ([[x, y], [radius]]) => closed(Array.from({ length: CIRCLE_STEPS }, (_, step) => {
      const angle = (2 * Math.PI * step) / CIRCLE_STEPS;
      return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
    })),
  },
};

/** The words a stroke is written with. */
export const STROKE_WORDS = Object.keys(STROKES);

/** The stroke the line `written` says, `{ stroke }`; or `{ problem }`, why it says none. */
export function readStroke(written) {
  const [word, ...places] = written.split(/\s+/);
  const kind = Object.hasOwn(STROKES, word) ? STROKES[word] : undefined;
  const problem = kind === undefined ? `holo has no stroke "${word}" in "${written}": it has ${STROKE_WORDS.join(', ')}`
    : !kind.isTaken(places) ? `holo does not read "${written}": ${word} takes ${kind.takes}` : undefined;
  return problem === undefined ? { stroke: kind.drawn(places.map((place) => place.split(',').map(Number))) } : { problem };
}

/** The strokes `written` says, in its order; written in the code of holo, it stops holo when a line of it says none. */
export const readStrokes = (written) => written.trim().split(/\s*\n\s*/).map((line) => {
  const { stroke, problem } = readStroke(line);
  assert(problem === undefined, problem);
  return stroke;
});

/** The smallest box around `strokes` as the page draws them, in their square. */
export function strokesBox(strokes) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  // Every place an arrow is tried at asks this again, so it walks the points and makes no list of them.
  for (const { line } of strokes) {
    for (const [x, y] of line) {
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}
