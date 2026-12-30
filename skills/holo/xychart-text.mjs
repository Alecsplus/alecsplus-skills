// The reader of an xychart block of a holo text: from the lines of the block it gives its title, its axes, its bar and
// its line, and its problems; the drawer (xychart.mjs) places and draws what it gives.
//
// An xychart is a chart of bars standing, with a bar or a line or both. Every other line of the block is a problem with
// its line number in the file, so nothing is drawn by half.
//
// What the block can say, one statement per line (`xychart` opens it as well as `xychart-beta`):
//   title "the words"                    the title of the chart
//   x-axis ["title"] [one, "two words"]  the categories, and optionally the title of the axis
//   y-axis ["title"] 0 --> 100           the range of the values, and optionally the title of the axis
//   bar [1, 2]   line [1, 2]             a value for each category, inside the range: one bar and one line at most
// Words Mermaid shows other than as they are written are a problem too, whether of a title or of a category (interpreted-words.mjs).

import { problemInChart } from './interpreted-words.mjs';
import { at } from './problem-at.mjs';

const NUMBER = '-?\\d+(?:\\.\\d+)?';
const ITEM = '"[^"]*"|[^\\s,"\\[\\]]+';
const LIST = (item) => `\\[\\s*(?:${item})(?:\\s*,\\s*(?:${item}))*\\s*\\]`;
const HEADER = /^xychart(?:-beta)?$/;
const STATEMENTS = {
  title: /^title\s+"([^"]*)"$/,
  'x-axis': new RegExp(`^x-axis\\s*(?:"([^"]*)"\\s*)?(${LIST(ITEM)})$`),
  'y-axis': new RegExp(`^y-axis\\s*(?:"([^"]*)"\\s*)?(${NUMBER})\\s*-->\\s*(${NUMBER})$`),
  bar: new RegExp(`^bar\\s*(${LIST(NUMBER)})$`),
  line: new RegExp(`^line\\s*(${LIST(NUMBER)})$`),
};
// What holo says of a line that opens with the word of a statement and does not have its form.
const FORMS = {
  title: 'title takes its words in quotes, title "the words"',
  'x-axis': 'the x-axis takes categories, x-axis ["title"] [one, two, "three words"]: an axis of numbers is not drawn',
  'y-axis': 'the y-axis takes its range, y-axis ["title"] 0 --> 100',
  bar: 'bar takes numbers, bar [1, 2, 3]',
  line: 'line takes numbers, line [1, 2, 3]',
};
const KEYWORD = new RegExp(`^(${Object.keys(STATEMENTS).join('|')})(?=[\\s["]|$)`);

/** What this reader reads, by the name of the construct, as the form of a line of it (the proof gives each an example). */
export const XYCHART_READS = {
  'statement header': HEADER,
  ...Object.fromEntries(Object.entries(STATEMENTS).map(([name, form]) => [`statement ${name}`, form])),
  'x-axis title': /^x-axis\s*"/,
  'x-axis category in quotes': /^x-axis[^[]*\[.*"/,
  'y-axis title': /^y-axis\s*"/,
  'number with decimals or a minus': /-\d|\d\.\d/,
};

const categoriesOf = (list) => [...list.matchAll(new RegExp(ITEM, 'g'))].map(([item]) => item.replace(/^"|"$/g, ''));
const numbersOf = (list) => [...list.matchAll(new RegExp(NUMBER, 'g'))].map(([number]) => Number(number));

/** What each statement gives the chart, from the match of its form. */
const GIVES = {
  title: ([, title]) => ({ title }),
  'x-axis': ([, xTitle, list]) => ({ xTitle, categories: categoriesOf(list) }),
  'y-axis': ([, yTitle, min, max]) => ({ yTitle, range: { min: Number(min), max: Number(max) } }),
  bar: ([, list]) => ({ bar: numbersOf(list) }),
  line: ([, list]) => ({ line: numbersOf(list) }),
};

/** What is wrong with what a statement `keyword` has `given`, undefined when its line has not its form: nothing where words are needed, or words Mermaid shows otherwise. */
function problemOfGiven(keyword, given) {
  const isEmpty = given?.title === '' || given?.categories?.includes('');
  const words = Object.values(given ?? {}).flat().filter((each) => typeof each === 'string');
  return given === undefined || isEmpty ? FORMS[keyword] : words.map(problemInChart).find((problem) => problem !== undefined);
}

/** The statements of the block, `{ keyword, line, match, given }` one per line, each keyword once; the problems of their form and of their words. */
function statementsOf(rest, problems) {
  const statements = [];
  const first = new Map();
  for (const { line, text } of rest) {
    const keyword = KEYWORD.exec(text)?.[1];
    const match = keyword === undefined ? null : STATEMENTS[keyword].exec(text);
    const given = match === null ? undefined : GIVES[keyword](match);
    const problem = problemOfGiven(keyword, given);
    if (keyword === undefined) problems.push(at(line, `holo does not read "${text}"`));
    else if (first.has(keyword)) problems.push(at(line, `a second "${keyword}": the first is on line ${first.get(keyword)}, and holo draws one bar and one line, each once`));
    else if (problem !== undefined) problems.push(at(line, problem));
    else statements.push({ keyword, line, match, given });
    if (keyword !== undefined && !first.has(keyword)) first.set(keyword, line);
  }
  return { statements, said: new Set(first.keys()) };
}

/** The problems of the series `statements` as the chart `read` has them: a value for each category, each inside the range. */
function seriesProblems(statements, { categories, range }) {
  return statements.filter(({ keyword }) => keyword === 'bar' || keyword === 'line').flatMap(({ keyword, line, match }) => {
    const values = numbersOf(match[1]);
    const short = categories !== undefined && values.length !== categories.length
      ? [at(line, `${keyword} has ${values.length} values and the x-axis has ${categories.length} categories: one value for each`)] : [];
    const alone = keyword === 'line' && values.length < 2
      ? [at(line, 'line has one value: it goes through two at least, so the x-axis needs two categories')] : [];
    const outside = range === undefined ? [] : values.filter((value) => value < range.min || value > range.max)
      .map((value) => at(line, `${keyword} value ${value} is outside the range of the y-axis, ${range.min} to ${range.max}`));
    return [...alone, ...short, ...outside];
  });
}

/** What the chart still needs, said on the line that opens the block: what no statement said (a malformed one counts as said). */
const missingOf = (said, line) => [
  [said.has('x-axis'), 'the xychart has no x-axis: x-axis [one, two]'],
  [said.has('y-axis'), 'the xychart has no y-axis: y-axis 0 --> 100'],
  [said.has('bar') || said.has('line'), 'the xychart has no bar and no line: bar [1, 2]'],
].filter(([present]) => !present).map(([, problem]) => at(line, problem));

/**
 * What an xychart block says, from its `written` lines (`{ line, text }`: the line in the file and its trimmed words, with
 * no blank line and no comment): `{ title, xTitle, yTitle, categories, range, bar, line, problems }`, `range` as
 * `{ min, max }`, `bar` and `line` lists of numbers, one for each category (each undefined when the block does not say it).
 * The block is drawn only when `problems` is empty: each says the line to fix.
 */
export function readXychart(written) {
  const [opening, ...rest] = written;
  const problems = [];
  const { statements, said } = statementsOf(rest, problems);
  const read = Object.assign({}, ...statements.map(({ given }) => given));
  const goesUp = read.range === undefined || read.range.min < read.range.max;
  const rangeLine = statements.find(({ keyword }) => keyword === 'y-axis')?.line;
  return {
    title: read.title, xTitle: read.xTitle, yTitle: read.yTitle, categories: read.categories, range: read.range, bar: read.bar, line: read.line,
    problems: [
      ...(HEADER.test(opening.text) ? [] : [at(opening.line, `holo does not read "${opening.text}": the block opens with xychart-beta or xychart alone, the bars stand (horizontal is not drawn)`)]),
      ...problems,
      ...(goesUp ? [] : [at(rangeLine, `the y-axis goes from ${read.range.min} to ${read.range.max}: the first number is the lower, the second the higher`)]),
      ...(goesUp ? seriesProblems(statements, read) : []),
      ...missingOf(said, opening.line),
    ],
  };
}
