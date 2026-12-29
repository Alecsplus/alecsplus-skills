// What a page of more blocks writes above and between them: the title of each with its subtitle, and the line that parts two blocks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titleCorner } from './blocks.mjs';
import { DASHED_GRAY } from './colors.mjs';
import { blockTitleRoom } from './holo.mjs';
import { ASPETTI_MOVED, bottom, titledFlowchart } from './blocks-for-tests.mjs';
import { drawn, moving, placeOf, wordNamed, words } from './pages-for-tests.mjs';
import { CHART, ROAD, stradaPageText as textOf, titled } from './texts-for-tests.mjs';

const subtitled = (title, subtitle, ...lines) => ['---', `title: ${title}`, `subtitle: ${subtitle}`, '---', ...lines];
const flow = (title, subtitle) => subtitled(title, subtitle, 'flowchart TB', 'A["ticket"]');
const strada = titledFlowchart('la strada', 'A["ticket"]');
const aspetti = titledFlowchart('quanto aspetti', 'W["one week"]');

// The lines that part two blocks: across, gray and whole, which nothing else of a drawing is.
const rules = ({ elements }) => elements.filter(({ type, height, strokeColor, strokeStyle }) => type === 'line' && height === 0 && strokeColor === DASHED_GRAY && strokeStyle === 'solid');

test('the title of a block is the largest writing of the page, white; its subtitle is small and gray under it, above what the block draws, whatever its type', () => {
  const blocks = [
    ['la strada', 'how a ticket goes', 'flowchart TB', 'subgraph prima["1. prima"]', 'A["ticket"]', 'end'],
    ['chi parla', 'who says what', ...ROAD],
    ['le versioni', 'one a week', 'timeline', '8 oct : 0.1.0'],
    ['i commit', 'month by month', ...CHART],
    ['gli stati', 'what a piece is', 'stateDiagram-v2', '[*] --> open'],
  ];
  const { drawing } = drawn(textOf(...blocks.map((block) => subtitled(...block))));
  const others = words(drawing).filter(({ text }) => !blocks.some(([title]) => title === text));
  for (const [title, subtitle] of blocks) {
    const [name, under] = [title, subtitle].map((content) => wordNamed(drawing, content));
    assert.ok(others.every(({ fontSize }) => fontSize < name.fontSize), JSON.stringify(name));
    assert.deepEqual([name.fontSize, name.strokeColor, under.strokeColor], [30, '#ffffff', DASHED_GRAY]);
    assert.ok(under.fontSize < 18 && under.x === name.x && under.y === bottom(name), JSON.stringify({ name, under }));
  }
  const card = wordNamed(drawing, '1. prima');
  assert.ok(bottom(wordNamed(drawing, 'how a ticket goes')) < card.y, JSON.stringify(card));
});

test('between the subtitle of a block and what the block draws there are 24 px, so the head of a person does not touch it; a name alone stays closer', () => {
  const people = (title) => ['flowchart TB', `P["who buys at ${title}"]:::persona`, 'classDef persona fill:#fde7c8'];
  const { drawing, positions } = drawn(textOf(subtitled('la strada', 'how a ticket goes', ...people('la strada')), titled('quanto aspetti', ...people('quanto aspetti'))));
  const gapUnder = (words, name) => placeOf({ positions }, name).y - bottom(wordNamed(drawing, words));
  assert.deepEqual([gapUnder('how a ticket goes', 'la strada.P'), gapUnder('quanto aspetti', 'quanto aspetti.P')], [24, 10]);
});

test('a subtitle takes its room in the title of its block: the title rises above a label the name alone would not reach, also beside the name, under the longer subtitle', () => {
  const at = { x: 20, y: 200 };
  const above = { x: 20, y: 200 - blockTitleRoom('sopra') - 12, width: 40, height: 8 };
  const beside = { x: 140, y: 190, width: 40, height: 8 };
  for (const label of [above, beside]) {
    assert.deepEqual(titleCorner('sopra', { ...at, labels: [label] }), at);
    assert.deepEqual(titleCorner('sopra', { ...at, labels: [label] }, 'a sentence longer than its name'), { x: 20, y: label.y });
  }
});

test('between a block and the one below it a gray line drawn by hand, as wide as the page, stands in the middle of the gap, wider than a block needs to be told from another', () => {
  const { drawing, positions } = drawn(textOf(titledFlowchart('la strada', 'A["a ticket that says many more words than the others"]'), flow('quanto aspetti', 'a week'), strada.map((line) => line.replace('la strada', 'e poi'))));
  const titles = ['quanto aspetti', 'e poi'].map((title) => wordNamed(drawing, title));
  const above = ['la strada', 'quanto aspetti'].map((title) => bottom(positions.find(({ block, name }) => block === title && name === undefined)));
  assert.deepEqual(rules(drawing).map(({ y }) => y), titles.map(({ y }, index) => (above[index] + y) / 2));
  assert.ok(titles.every(({ y }, index) => y - above[index] >= 80), JSON.stringify({ titles, above }));
  const right = Math.max(...positions.filter(({ kind }) => kind === undefined).map(({ x, width }) => x + width));
  for (const rule of rules(drawing)) {
    assert.deepEqual([rule.x, rule.x + rule.width, rule.roughness], [20, right, 1], JSON.stringify(rule));
  }
});

test('blocks side by side have no line between them, only one below them both; a block beside another, lower but sharing some height, has none either', () => {
  const text = textOf(strada, aspetti, titledFlowchart('e poi', 'B["done"]'));
  const { positions } = drawn(text);
  const card = placeOf({ positions }, 'la strada.A');
  for (const y of [20, card.y]) {
    const { drawing } = drawn(text, positions, moving(['quanto aspetti', 600, y]));
    const [rule, ...others] = rules(drawing);
    assert.deepEqual(others, []);
    assert.ok(rule.y > bottom(wordNamed(drawing, 'one week')) && rule.y < wordNamed(drawing, 'e poi').y, JSON.stringify(rule));
    assert.ok(rule.x + rule.width >= 600, JSON.stringify(rule));
  }
});

test('a page of one block has no title, no subtitle and no line', () => {
  const { drawing, positions } = drawn(textOf(flow('la strada', 'how a ticket goes')));
  assert.deepEqual([wordNamed(drawing, 'la strada'), wordNamed(drawing, 'how a ticket goes'), rules(drawing)], [undefined, undefined, []]);
  assert.equal(placeOf({ positions }, 'A').y, 20);
});

test('a saved drawing given subtitles keeps its things where they stood; a title that then runs into the block above brings its block down, said with moved:', () => {
  const { positions: first } = drawn(textOf(strada, aspetti));
  const { positions: kept, saying } = drawn(textOf(flow('la strada', 'how it goes'), subtitled('quanto aspetti', 'how long', 'flowchart TB', 'W["one week"]')), first);
  assert.deepEqual([kept.filter(({ kind }) => kind !== undefined), saying], [first.filter(({ kind }) => kind !== undefined), []]);
  const under = bottom(placeOf({ positions: first }, 'la strada.A'));
  const { positions: close } = drawn(textOf(strada, aspetti), first, moving(['quanto aspetti', 20, under + 2]));
  const { positions, saying: moved } = drawn(textOf(strada, subtitled('quanto aspetti', 'how long', 'flowchart TB', 'W["one week"]')), close);
  assert.deepEqual(moved, [ASPETTI_MOVED]);
  assert.ok(placeOf({ positions }, 'quanto aspetti.W').y - blockTitleRoom('quanto aspetti', 'how long') >= under, JSON.stringify(positions));
  assert.deepEqual(placeOf({ positions }, 'la strada.A'), placeOf({ positions: first }, 'la strada.A'));
});
