// The charts to try: the words of the three titles and of the categories, the numbers, and how each line may be written.
import { INTERPRETED, SIGNS_IN_WORDS, inEveryCase } from './words.mjs';

const RANGE = 'y-axis 0 --> 10';
const BARS = 'bar [1, 2]';

const INTERPRETED_EVERYWHERE = [...INTERPRETED, '', ' '].flatMap((words) => [
  [`title "${words}"`, 'x-axis [a, b]', RANGE, BARS], [`x-axis "${words}" [a, b]`, RANGE, BARS], [`x-axis ["${words}", b]`, RANGE, BARS],
  ['x-axis [a, b]', `y-axis "${words}" 0 --> 10`, BARS],
]);

/** The lines of a chart whose categories are `list`; the title, the words of the x axis, the y axis and the values may be others. */
const chartOf = (list, { title, xTitle = '', y = '0 --> 10', bar = '[1, 2]' } = {}) => [
  ...(title === undefined ? [] : [title]), `x-axis ${xTitle}${list}`, `y-axis ${y}`, `bar ${bar}`,
];
const RESERVED = [
  'title', 'bar', 'line', 'vertical', 'horizontal', 'x-axis', 'y-axis', 'xychart', 'xychart-beta', 'accTitle', 'accDescr', 'end', 'barra', 'linea',
  'verticale', 'orizzontale', 'titolo',
];
const RESERVED_IN_EVERY_CASE = inEveryCase(RESERVED);
const near = (word) => [
  word, `${word}s`, `${word}ra`, `a${word}`, `${word}1`, `1${word}`, `${word}-up`, `a-${word}`, `${word}_a`, `a_${word}`, `${word}.a`, `a.${word}`,
];
const WITHOUT_QUOTES = [...SIGNS_IN_WORDS, ...RESERVED_IN_EVERY_CASE, ...RESERVED.flatMap(near)]
  .flatMap((word) => [chartOf(`[${word}, z]`), chartOf(`[z, ${word}]`)]);
const IN_QUOTES = [...SIGNS_IN_WORDS, ...RESERVED_IN_EVERY_CASE].flatMap((word) => [
  chartOf(`["${word}", z]`), chartOf('[y, z]', { title: `title "${word}"` }), chartOf('[y, z]', { xTitle: `"${word}" ` }),
  chartOf('[y, z]', { y: `"${word}" 0 --> 10` }),
]);

const NUMBERS = ['5', '-5', '5.5', '-0.5', '.5', '5.', '05', '1e1', '+5', '1_0', '-0', '0', '- 5', '0.30000000000000004', '3,5', '9.99']
  .flatMap((number) => [
    chartOf('[a, b]', { y: '-10 --> 10', bar: `[${number}, 2]` }), chartOf('[a, b]', { y: `${number} --> 20`, bar: '[11, 12]' }),
    chartOf('[a, b]', { y: `-20 --> ${number}`, bar: '[-11, -12]' }),
  ]);
const RANGES = [
  ...['0-->10', '0 -->10', '0--> 10', '"y"0-->10', '"y" 0-->10', '0 ---> 10', '0 -> 10', '10 --> 0', '3 --> 3', 'y 0 --> 10', '"y"', '0 --> 1000000']
    .map((y) => chartOf('[a, b]', { y })),
  chartOf('[a, b]', { y: '-5-->-1', bar: '[-2, -3]' }), chartOf('[a, b]', { y: '0 --> 0.1', bar: '[0.05, 0.1]' }),
];
const CATEGORIES = [
  '[a, a]', '["a", a]', '[a, "a "]', '[a, " a"]', '["a  b", c]', '[a, A]', '[ a , b ]', '[a,b]', '[a b, c]', "['a b', c]", '[a, b,]',
  '[a "b", c]', '["a""b", c]', '[1, 2]', '[2, 1]', '["1", 1.0]',
].map((list) => chartOf(list));

const inEveryOrder = (lines) => (lines.length < 2 ? [lines]
  : lines.flatMap((line, at) => inEveryOrder(lines.filter((_, other) => other !== at)).map((rest) => [line, ...rest])));
const ORDERS = [
  ...inEveryOrder(['title "T"', 'x-axis "X" [a, b]', 'y-axis "Y" 0 --> 10', BARS, 'line [3, 4]']),
  ...inEveryOrder(['x-axis [a, b]', RANGE, 'line [3, 4]']),
];

const TITLE_LINES = [
  'title"T"', 'title  "T"', 'title "T" ', 'Title "T"', 'TITLE "T"', 'title T', 'title "T" %% x', '%% x', 'accTitle: x', 'title "T";', 'title "a" "b"',
].map((title) => chartOf('[a, b]', { title }));
const X_AXIS_LINES = [
  'x-axis[a, b]', 'x-axis"X"[a, b]', 'x-axis "X"[a, b]', 'X-axis [a, b]', 'x-axis X [a, b]', 'x-axis [a, b] %% x', 'x-axis [a, b];',
  'x-axis "X" "Z" [a, b]',
].map((x) => [x, RANGE, BARS]);
const PLOT_LINES = [
  'bar[1, 2]', 'bar [1,2]', 'bar [ 1 , 2 ]', 'Bar [1, 2]', 'bar "n" [1, 2]', 'bar [1, 2] %% x', 'bar [1 2]', 'bar [1]', 'bar [1, 2, 3]',
  'bar [11, 2]', 'bar [0, 0]', 'line [1, 2]', 'line[1,2]', 'line [5, 5]', 'line [0, 10]',
].map((plot) => ['x-axis [a, b]', RANGE, plot]);
const SAME_OR_SINGLE_CATEGORY = [
  ['x-axis [a, a]', RANGE, 'line [1, 2]'], ['x-axis [a, b, a]', RANGE, 'line [1, 2, 3]'], ['x-axis [a]', RANGE, 'bar [1]'],
  ['x-axis [a]', RANGE, 'line [1]'], ['x-axis [a]', 'bar [1]', RANGE],
];
const STYLES = [
  ...['"style" ["x:#a b;", b]', '"style" ["x: #a b;", b]', '[style, "x:#a b;"]', '["x:#a b;", style]'].map((axis) => [`x-axis ${axis}`, RANGE, BARS]),
  ['x-axis ["style", "x:#a", "b;"]', RANGE, 'bar [1, 2, 3]'],
];
const SPACES = [
  ['  x-axis [a, b]', '\ty-axis 0 --> 10', '    bar [1, 2]'], ['', 'x-axis [a, b]', '', RANGE, '%% nota', BARS, ''],
  ['x-axis\t[a, b]', 'y-axis\t0\t-->\t10', 'bar\t[1, 2]'],
];
const OPENINGS = [
  'xychart', 'xychart-beta vertical', 'xychart vertical', 'xychart-beta horizontal', 'Xychart-beta', 'XYCHART', 'xychart-beta ',
  'xychart-beta title "T"',
].map((opening) => [opening, ...chartOf('[a, b]')]);

export const XYCHARTS = [
  ...[
    ...INTERPRETED_EVERYWHERE, ...WITHOUT_QUOTES, ...IN_QUOTES, ...NUMBERS, ...RANGES, ...CATEGORIES, ...ORDERS, ...TITLE_LINES, ...X_AXIS_LINES,
    ...PLOT_LINES, ...SAME_OR_SINGLE_CATEGORY, ...STYLES, ...SPACES,
  ].map((lines) => ['xychart-beta', ...lines]),
  ...OPENINGS,
];
