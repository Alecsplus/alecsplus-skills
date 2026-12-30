import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHART, diagramReaderSaying } from './texts-for-tests.mjs';

const readOf = diagramReaderSaying('the Patatine are one row in MySQL', 'db/schema.sql:42');
const without = (word) => CHART.filter((line) => !line.startsWith(word));

test('an xychart-beta block says its title, its categories, its range, its bars and its line, and the same block opened by xychart says the same', () => {
  const expected = {
    title: 'commit di alecsplus-skills, al mese', xTitle: 'mese', yTitle: 'commit', categories: ['ott', 'nov', 'dic 2026'],
    range: { min: 0, max: 130 }, bar: [25, 71, 123], line: [25, 71, 123],
  };
  assert.deepEqual(readOf(...CHART), { diagram: expected, problems: [] });
  assert.deepEqual(readOf('xychart', ...CHART.slice(1)), { diagram: expected, problems: [] });
});

test('the title and the titles of the axes are optional, a category in quotes can hold a comma, and numbers can have decimals and a minus', () => {
  const { diagram, problems } = readOf('xychart-beta', 'x-axis [a, "b, c"]', 'y-axis -2.5 --> 10', 'line [-1, 3.5]');
  assert.deepEqual(problems, []);
  assert.deepEqual(diagram, { title: undefined, xTitle: undefined, yTitle: undefined, categories: ['a', 'b, c'], range: { min: -2.5, max: 10 }, bar: undefined, line: [-1, 3.5] });
});

test('a chart of a bar alone and a chart of a line alone are read', () => {
  assert.deepEqual(readOf(...without('line')).problems, []);
  assert.deepEqual(readOf(...without('bar')).problems, []);
});

test('a horizontal chart is refused with its line and what holo draws', () => {
  assert.deepEqual(readOf('xychart-beta horizontal', ...CHART.slice(1)).problems, [
    'line 7: holo does not read "xychart-beta horizontal": the block opens with xychart-beta or xychart alone, the bars stand (horizontal is not drawn)',
  ]);
});

test('an x-axis of numbers, a y-axis with no range, a bar or a line that is not a list of numbers and a title with no quotes are refused, each with its form', () => {
  const refused = (...lines) => readOf('xychart-beta', 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]', ...lines).problems;
  assert.deepEqual(readOf('xychart-beta', 'x-axis 1 --> 4', 'y-axis 0 --> 10', 'bar [1, 2]').problems,
    ['line 8: the x-axis takes categories, x-axis ["title"] [one, two, "three words"]: an axis of numbers is not drawn']);
  assert.deepEqual(readOf('xychart-beta', 'x-axis [a, b]', 'y-axis "commit"', 'bar [1, 2]').problems,
    ['line 9: the y-axis takes its range, y-axis ["title"] 0 --> 100']);
  assert.deepEqual(refused('line [1, two]'), ['line 11: line takes numbers, line [1, 2, 3]']);
  assert.deepEqual(refused('title the road'), ['line 11: title takes its words in quotes, title "the words"']);
  assert.deepEqual(readOf('xychart-beta', 'x-axis [a, , b]', 'y-axis 0 --> 10', 'bar [1, 2, 3]').problems,
    ['line 8: the x-axis takes categories, x-axis ["title"] [one, two, "three words"]: an axis of numbers is not drawn']);
});

test('a second title, axis, bar or line is refused with the line of the first, and a line holo does not read says so', () => {
  assert.deepEqual(readOf(...CHART, 'bar [1, 2, 3]', 'x-axis [a, b, c]', 'y-axis 0 --> 5', 'title "again"', 'line [1, 2, 3]').problems, [
    'line 13: a second "bar": the first is on line 11, and holo draws one bar and one line, each once',
    'line 14: a second "x-axis": the first is on line 9, and holo draws one bar and one line, each once',
    'line 15: a second "y-axis": the first is on line 10, and holo draws one bar and one line, each once',
    'line 16: a second "title": the first is on line 8, and holo draws one bar and one line, each once',
    'line 17: a second "line": the first is on line 12, and holo draws one bar and one line, each once',
  ]);
  assert.deepEqual(readOf(...CHART, 'legend', 'bar "sales" [1, 2, 3]').problems.length, 2);
  assert.deepEqual(readOf(...CHART, 'legend').problems, ['line 13: holo does not read "legend"']);
});

test('a value for every category and every value inside the range are needed; a range goes up', () => {
  assert.deepEqual(readOf('xychart-beta', 'x-axis [a, b, c]', 'y-axis 0 --> 100', 'bar [1, 2]').problems,
    ['line 10: bar has 2 values and the x-axis has 3 categories: one value for each']);
  assert.deepEqual(readOf('xychart-beta', 'x-axis [a, b]', 'y-axis 0 --> 100', 'bar [1, 2]', 'line [-1, 101]').problems, [
    'line 11: line value -1 is outside the range of the y-axis, 0 to 100',
    'line 11: line value 101 is outside the range of the y-axis, 0 to 100',
  ]);
  assert.deepEqual(readOf('xychart-beta', 'x-axis [a, b]', 'y-axis 10 --> 10', 'bar [10, 10]').problems,
    ['line 9: the y-axis goes from 10 to 10: the first number is the lower, the second the higher']);
});

test('a chart with no x-axis, no y-axis, no bar and no line is refused on the line that opens it, each missing thing said', () => {
  assert.deepEqual(readOf('xychart-beta', 'title "empty"').problems, [
    'line 7: the xychart has no x-axis: x-axis [one, two]',
    'line 7: the xychart has no y-axis: y-axis 0 --> 100',
    'line 7: the xychart has no bar and no line: bar [1, 2]',
  ]);
});

test('a line needs two categories at least to be a line: with one it is refused, and a bar of one category is read', () => {
  assert.deepEqual(readOf('xychart-beta', 'x-axis [a]', 'y-axis 0 --> 10', 'line [5]').problems, ['line 10: line has one value: it goes through two at least, so the x-axis needs two categories']);
  assert.deepEqual(readOf('xychart-beta', 'x-axis [a]', 'y-axis 0 --> 10', 'bar [5]').problems, []);
});

test('words Mermaid shows other than as they are written are refused in the title, in the titles of the axes and in the categories', () => {
  const chartWith = (words) => [
    ['xychart-beta', `title "${words}"`, 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]'],
    ['xychart-beta', `x-axis "${words}" [a, b]`, 'y-axis 0 --> 10', 'bar [1, 2]'],
    ['xychart-beta', `x-axis ["${words}", b]`, 'y-axis 0 --> 10', 'bar [1, 2]'],
    ['xychart-beta', 'x-axis [a, b]', `y-axis "${words}" 0 --> 10`, 'bar [1, 2]'],
  ];
  for (const [words, said] of [
    ['a <b c', 'Mermaid does not show "<" as it is written in a chart: write the words without it'],
    ['x #35; y', 'Mermaid reads "#35;" as one character, where holo would write its signs: write the character itself, or, to show the signs, "#35" with no ";" stuck to it'],
    ['x %%{y}', 'Mermaid reads "%%{" as the start of a directive, and does not show it: write a space after "%%"'],
  ]) for (const block of chartWith(words)) {
    const line = 7 + block.findIndex((written) => written.includes(words));
    assert.deepEqual(readOf(...block).problems, [`line ${line}: ${said}`], block.join(' / '));
  }
  for (const block of chartWith('x; y # z & 100%% **w**')) assert.deepEqual(readOf(...block).problems, [], block.join(' / '));
  assert.deepEqual(readOf('xychart-beta', 'x-axis [a<b, #35;]', 'y-axis 0 --> 10', 'bar [1, 2]').problems, ['line 8: Mermaid does not show "<" as it is written in a chart: write the words without it']);
});

test('an empty title is refused, which Mermaid does not read, and an empty title of an axis is read', () => {
  assert.deepEqual(readOf('xychart-beta', 'title ""', 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]').problems, ['line 8: title takes its words in quotes, title "the words"']);
  assert.deepEqual(readOf('xychart-beta', 'x-axis "" [a, b]', 'y-axis "" 0 --> 10', 'bar [1, 2]').problems, []);
});

const barsOver = (list, count) => ['xychart-beta', `x-axis ${list}`, 'y-axis 0 --> 10', `bar [${Array(count).fill(1).join(', ')}]`];

test('a category without quotes that Mermaid does not read, for a sign, a letter or a word of its own, is refused with its line and the same words in quotes, which are read', () => {
  const taken = ['bar', 'Bar', 'LINE', 'title', 'x-axis', 'y-axis', 'xychart', 'bar-code', 'a.line', '1title', 'vertical', 'verticale', 'Horizontal'];
  for (const word of ['venerdì', 'perché', 'я', 'a/b', 'a:b', '10%', 'l\'altro', 'a;b', 'a(b)', 'a>b', '-->', '10€', 'a–b', '🚀', '`x`', ...taken]) {
    assert.deepEqual(readOf(...barsOver(`[z, ${word}]`, 2)).problems, [`line 8: Mermaid does not read ${word} without quotes in a category: write "${word}"`]);
    const { diagram, problems } = readOf(...barsOver(`[z, "${word}"]`, 2));
    assert.deepEqual([diagram.categories, problems], [['z', word], []]);
  }
  for (const word of ['Q1', '07', '1.5', '-3', '+3', '12-18', 'R&D', 'C++', 'C#', 'a=b', 'a*b', 'a_b', 'barra', 'linea', 'bar1', 'bar_a', 'sidebar', 'orizzontale', 'accTitle', 'end']) {
    assert.deepEqual(readOf(...barsOver(`[z, ${word}]`, 2)).problems, [], word);
  }
});

test('all the categories that need quotes are said in one problem', () => {
  assert.deepEqual(readOf(...barsOver('[lunedì, "martedì", mer, giovedì]', 4)).problems, ['line 8: Mermaid does not read lunedì, giovedì without quotes in a category: write "lunedì", "giovedì"']);
});

test('a category written twice, whose values Mermaid puts one on the other, is refused with two names to write, and a capital letter makes another category', () => {
  const said = 'line 8: "gen" is a category twice, and Mermaid puts their values one on the other: write two names, such as "gen 2025" and "gen 2026"';
  for (const list of ['[gen, gen]', '["gen", gen]', '[gen, "gen "]']) assert.deepEqual(readOf(...barsOver(list, 2)).problems, [said], list);
  assert.deepEqual(readOf(...barsOver('[gen, feb, gen, feb, gen]', 5)).problems, [said]);
  assert.deepEqual(readOf(...barsOver('[gen, Gen, "g en"]', 3)).problems, []);
});

test('a bar or a line written above the x-axis, whose values Mermaid puts on one point, is refused on its line, and the title and the y-axis stand anywhere', () => {
  const said = (line, keyword) => `line ${line}: Mermaid puts all the values of a ${keyword} written above the x-axis on one point: write the x-axis above it`;
  assert.deepEqual(readOf('xychart-beta', 'bar [1, 2]', 'y-axis 0 --> 10', 'line [1, 2]', 'x-axis [a, b]').problems, [said(8, 'bar'), said(10, 'line')]);
  assert.deepEqual(readOf('xychart-beta', 'x-axis [a, b]', 'bar [1, 2]', 'line [1, 2]', 'y-axis 0 --> 10', 'title "T"').problems, []);
});
