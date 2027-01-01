// The titles to try, in the frontmatter of a block: the words, as they are and between quotes, and how each line may be written.
// A timeline is tried with few: Mermaid 12 never shows the title its frontmatter gives, so each is a known difference.
import { INTERPRETED, SIGNS_IN_WORDS, inEveryCase } from './words.mjs';

const FLOWCHART = ['flowchart LR', 'a["x"]'];
const OTHER_BLOCKS = [['stateDiagram-v2', 's1'], ['sequenceDiagram', 'participant A'], ['xychart-beta', 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]']];

// What YAML takes for a number, for a value, or for a sign of its own.
const VALUES = [
  '42', '0', '-0', '1.0', '1.', '.5', '-.5', '012', '0o17', '0x10', '0b11', '1e3', '1E-3', '1_000', '12345678901234567890', '190:20:30', '2026-12-31', '2026-12-31 10:20', '.inf', '.nan',
  ...inEveryCase(['null', 'true', 'false', 'yes', 'no', 'on', 'off', 'y', 'n', 'nan', 'inf', 'infinity']), '~', '<<', '=', '---', '...',
];
const SIGNS_OF_YAML = [
  'x # y', 'x\t# y', 'x: y', 'x:\ty', 'x:', 'x :', 'a:b', 'a #b', '[a]', '[a, b]', '[a', '{a}', '{a: b}', '{a', 'a [b]', 'a {b}', '(x) y', '- x', '-x', 'a - b', '-', '? x', '?x', '*x', '&x', '&x y',
  '!x', '!!str x', '| x', '|', '>', '> x', '%x', '@x', '`x`', ', x', 'a, b', "it's", 'a "b"', '“x”', '«x» y', '1. Oggi', '3 strade', '\\x', 'a\\b', 'C:\\temp',
];
const WORDS = [...new Set([...INTERPRETED, ...SIGNS_IN_WORDS, ...VALUES, ...SIGNS_OF_YAML])];
/** `words` between the quotes that hold any. */
const quoted = (words) => `'${words.replaceAll("'", "''")}'`;
const TITLES = [
  ...WORDS.flatMap((words) => [words, `"${words}"`, `'${words}'`, quoted(words)]),
  '"x" y', '"x" # y', "'x' # y", '"a" e "b"', "'a' e 'b'", '"x', "'x", '"', "'", "'''", "''''", '"a \\"b\\" c"', '"a\\tb"', '"\\u0041"', '"\\\\x"', "'''x'''", '',
].map((words) => [`title: ${words}`]);

const LINES = [
  ['title:x'], ['title:\tx'], ['title:\u00a0x'], ['title:  x  '], ['title: "x"\u00a0'], ['title: x\u00a0'], ['Title: x'], ['title : x'], ['  title: x'], ['\ttitle: x'], ['', 'title: x', ''],
  ['title: x', 'title: y'], ['title: x', 'subtitle: y'], ['subtitle: y', 'title: x'], ['title: x', '  subtitle: y'], ['  title: x', 'subtitle: y'], ['  title: x', '  subtitle: y'],
  ['title: x', '%% y'], ['%% y', 'title: x'], ['title: x', '# y'], [], [''], [' '],
  ...WORDS.map((words) => ['title: x', `subtitle: ${words}`]),
];
const PLACES = [
  ['', '---', 'title: x', '---'], ['%% y', '---', 'title: x', '---'], ['--- ', 'title: x', '---  '], ['  ---', 'title: x', '  ---'], ['  ---', '  title: x', '  ---'],
  ['  ---', '    title: x', '  ---'], ['  ---', 'title: x', '---'], ['---', 'title: x', '  ---'], ['---', 'title: x', '---', '', '%% y'], ['  ---', '  ---'],
];

// The blocks that write a title of their own, which Mermaid shows in place of the one of the frontmatter, `x`; and a timeline with none.
const chartWith = (opening, ...lines) => [opening, ...lines, 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]'];
const WITH_OWN_TITLE = ['y', 'x'].flatMap((words) => [
  chartWith('xychart-beta', `title "${words}"`), chartWith('xychart', `title "${words}"`), ['timeline', `title ${words}`, 'a : b'], ['timeline', `title ${words}`, 'section S', 'a : b'],
]);
const TIMELINES_WITH_NONE = [['timeline', 'a : b'], ['timeline', 'section S', 'a : b']];

const between = (lines) => ['---', ...lines, '---'];

// How a line is read does not depend on the block under it, how its words are shown does.
export const TITLED = [
  ...[...[...TITLES, ...LINES].map(between), ...PLACES].map((lines) => [...lines, ...FLOWCHART]),
  ...OTHER_BLOCKS.flatMap((block) => WORDS.map((words) => [...between([`title: ${quoted(words)}`]), ...block])),
  ...[...WITH_OWN_TITLE, ...TIMELINES_WITH_NONE].map((block) => [...between(['title: x']), ...block]),
];
