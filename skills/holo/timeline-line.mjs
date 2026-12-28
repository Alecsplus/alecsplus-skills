// The line of a timeline, that goes straight from the dot of a moment to the dot of the next: the points it passes, which neighbours stand
// too near for it to pass under their words, and how far apart they stand when it does.
//
// The words of a moment stand above its dot, so a line that comes to it from a row above passes over them unless it comes from far enough.

import { passingOver } from './strokes.mjs';

const LINE_AFTER = 40;
/** How far before the first dot the line starts. */
export const LINE_BEFORE = 24;
/** How far from the corner of the words of a moment a line that made room for them passes, across: it is drawn by hand, and strays a little. */
const WORDS_CLEAR = 4;

/** The dot of a column `{ x, y, anchor, dotAt }`. */
const dotOf = ({ x, y, anchor, dotAt }) => [x + anchor, y + dotAt];

/** The points of the line through the dots of `columns`, with a stretch before the first dot and one after the last. */
export function lineThrough(columns) {
  const dots = columns.map(dotOf);
  return [[dots[0][0] - LINE_BEFORE, dots[0][1]], ...dots, [dots.at(-1)[0] + LINE_AFTER, dots.at(-1)[1]]];
}

/** The indexes of the columns, each with the `words` above its dot, that stand so near the next one that the line between the two passes over the words of either. */
export const nearUnderLine = (columns) => [...columns.keys()].slice(0, -1).filter((index) => {
  const pair = columns.slice(index, index + 2);
  return pair.map(({ x, y, words }) => ({ ...words, x: x + words.x, y: y + words.y })).some(passingOver(pair.map(dotOf)));
});

/** How far apart across the dots of the neighbours `one` and `other` stand for the line between them to pass under the words of the lower one. */
export function clearOfWords(one, other) {
  const [upper, lower] = [one, other].sort((first, second) => dotOf(first)[1] - dotOf(second)[1]);
  const { words, dotAt } = lower;
  const down = dotOf(lower)[1] - dotOf(upper)[1];
  return (words.width / 2 + WORDS_CLEAR) * (down / (dotAt - words.y - words.height));
}
