// The figures a holo text describes: a figure holo has not (figures.mjs) is written in the text, in a box of its own outside the Mermaid
// blocks, which Mermaid does not see:
//   ```figure till
//   shape 22,4 78,4 78,34 22,34
//   line 28,52 74,52
//   ```
// Its first line gives its name, and each other line that is not blank is a stroke, drawn in the order written (figure-strokes.mjs). A block
// then uses it as a figure of holo written with a class, `a["the till"]:::till`, as many times as it likes. Whatever does not read is a problem
// with its line in the file, so nothing is drawn by half.
import { STROKE_WORDS, readStroke, strokesBox } from './figure-strokes.mjs';
import { isNameOfHoloFigure } from './figures.mjs';
import { MARKS } from './flowchart-text.mjs';
import { isTakenAsClassName } from './mermaid-words.mjs';
import { at } from './problem-at.mjs';

/** The line that opens the box of a figure, with what it gives for a name. */
export const FIGURE_OPENING = /^```figure(?:\s+(.*?))?\s*$/;

const NAME = /^[A-Za-z0-9_]+$/;
const SQUARE = 100;
// The figures of holo take over 90 of the square; under this one looks like a mistake beside them, as one written in a grid of 24.
const LONGEST_SIDE_AT_LEAST = 50;
const ROUNDING = 1e-6; // of the points computed along a circle or a curve that touches the border of the square

const isOutOfSquare = ({ x, y, width, height }) => Math.min(x, y) < -ROUNDING || Math.max(x + width, y + height) > SQUARE + ROUNDING;

/** The stroke of the line `{ line, text }` of a box, `{ stroke }`, or its problem, `{ problem }`. */
function strokeIn({ line, text }) {
  const { stroke, problem } = readStroke(text);
  const wrong = problem ?? (isOutOfSquare(strokesBox([stroke]))
    ? `"${text}" goes out of the square of a figure, ${SQUARE} by ${SQUARE} with its zero at the top left` : undefined);
  return wrong === undefined ? { stroke } : { problem: at(line, wrong) };
}

/** What is wrong with the figure `name` drawn by `strokes`, all of them read: undefined for a figure as large as the others. */
function sizeProblem(name, strokes) {
  const { width, height } = strokesBox(strokes);
  return Math.max(width, height) >= LONGEST_SIDE_AT_LEAST ? undefined
    : `the figure "${name}" is ${Math.round(width)} by ${Math.round(height)}: its longest side is ${LONGEST_SIDE_AT_LEAST} at least, in a square of ${SQUARE} by ${SQUARE}, or it comes out smaller than the others`;
}

/** The figure of a `box` that has a name of its own and is closed: `{ strokes, problems }`, the strokes that read. */
function drawnIn(name, { opening, first, last }, lines) {
  const written = lines.slice(first, last + 1).map((text, offset) => ({ line: first + offset + 1, text: text.trim() })).filter(({ text }) => text !== '');
  const read = written.map(strokeIn);
  const strokes = read.flatMap(({ stroke }) => stroke ?? []);
  const problems = read.flatMap(({ problem }) => problem ?? []);
  const whole = written.length === 0 ? `the figure "${name}" has no strokes: each line of its box is one, ${STROKE_WORDS.slice(0, -1).join(', ')} or ${STROKE_WORDS.at(-1)}`
    : problems.length === 0 ? sizeProblem(name, strokes) : undefined;
  return { strokes, problems: whole === undefined ? problems : [at(opening + 1, whole)] };
}

/**
 * The figures the `boxes` of a text describe, in the order of its `lines`: `{ figures, problems }`. A box is `{ opening, first, last, isClosed }`, the
 * line that opens it and its first and last line inside, counted from 0. A figure is `{ name, line, strokes }`, the line of its box in the
 * file and what it is drawn by, as `readStrokes` gives the strokes of one of holo; one whose strokes do not all read, or whose name is a word of
 * Mermaid, is there too, so that what names it is not refused for that.
 */
export function readDescribedFigures(lines, boxes) {
  const figures = new Map();
  const problems = [];
  for (const box of boxes) {
    const line = box.opening + 1;
    const [, name = ''] = FIGURE_OPENING.exec(lines[box.opening]);
    const refused = !NAME.test(name) ? 'a figure has a name, of letters, digits and "_", to be written after ":::", as in ```figure till'
      : MARKS.has(name) ? `"${name}" is already a mark of holo, and not a figure: give the figure another name`
        : figures.has(name) ? `the figure "${name}" is described again, after line ${figures.get(name).line}: one name, one figure` : undefined;
    const { strokes, problems: ofStrokes } = box.isClosed ? drawnIn(name, box, lines) : { strokes: [], problems: [at(line, `the box of the figure "${name}" has no closing \`\`\``)] };
    const unreadable = isTakenAsClassName(name) ? [at(line, `Mermaid reads "${name}" as a word of its own, and would not read the block that uses it: give the figure another name`)] : [];
    problems.push(...(refused === undefined ? [...unreadable, ...ofStrokes] : [at(line, refused)]));
    if (refused === undefined) figures.set(name, { name, line, strokes });
  }
  return { figures: [...figures.values()], problems };
}

/** The problems of the `figures` (as `readDescribedFigures` gives them) that no thing of `things` is drawn by: the text would say what the drawing does not. */
export function unusedProblems(figures, things) {
  const used = new Set(things.map(({ figure }) => figure));
  return figures.filter(({ strokes }) => !used.has(strokes))
    .map(({ name, line }) => at(line, `no block uses the figure "${name}": write :::${name} after a thing, or take its box away`));
}

/** The lines the command says of `figures`: one for each that takes the place of a figure of holo. */
export const describedSaid = (figures) => figures.filter(({ name }) => isNameOfHoloFigure(name))
  .map(({ name }) => `the figure "${name}" is the one the text describes, not the one holo has`);
