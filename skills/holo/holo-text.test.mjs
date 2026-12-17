import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';

const head = ['# the store', '', 'Says: the Patatine are one row in MySQL', '', 'Sources:', '- db/schema.sql:42', '- shop/init.ts:7', ''];
const textWith = (...block) => [...head, 'Prose for Claude: A --> B here is not read.', '', '```mermaid', 'flowchart TB', ...block, '```', ''].join('\n');
const lineOf = (block, written) => head.length + 5 + block.indexOf(written);
const problemsOf = (...block) => readHoloText(textWith(...block)).problems;

test('the head gives the sentence and its sources; the prose around the block is not drawn', () => {
  const { says, sources, blocks: [{ diagram: { things, arrows } }], problems } = readHoloText(textWith('A["MySQL row"]', 'B["Mongo document"]', 'A --> B'));
  assert.equal(says, 'the Patatine are one row in MySQL');
  assert.deepEqual(sources, ['db/schema.sql:42', 'shop/init.ts:7']);
  assert.deepEqual(things.map(({ name }) => name), ['A', 'B']);
  assert.equal(arrows.length, 1);
  assert.deepEqual(problems, []);
});

test('a text without a head reads with no sentence and no sources, for the refusal of the drawing', () => {
  const { says, sources, problems } = readHoloText('```mermaid\nflowchart TB\nA["MySQL row"]\n```\n');
  assert.equal(says, undefined);
  assert.equal(sources, undefined);
  assert.deepEqual(problems, []);
});

test('every kind of thing is read with its words, its corner word and its style in Mermaid form', () => {
  const { blocks: [{ diagram: { things } }], problems } = readHoloText(textWith(
    'subgraph store["the store keeps"]',
    '  subgraph shelf[shelf]',
    '    row["one row<br>in MySQL<br><small>every time</small>"]:::old',
    '  end',
    '  spare["one more, by itself"]:::slot',
    'end',
    'cashier["the cashier"]:::persona',
    'me["Claude"]:::claude',
    'title["the Patatine"]:::text',
    'key["plum: the store"]:::legend',
    'classDef old fill:#5E2A4B,opacity:0.45,color:#fff',
    'classDef persona fill:#f4d9a8, stroke:#8a6d2f',
    'style title font-size:30px,color:#9a9a9a',
    'style store fill:#1f4e8c',
    'style key fill:#5e2a4b',
  ));
  assert.deepEqual(problems, []);
  assert.deepEqual(things, [
    { name: 'store', kind: 'fence', text: 'the store keeps', corner: undefined, parent: null, style: { fill: '#1f4e8c' } },
    { name: 'shelf', kind: 'fence', text: 'shelf', corner: undefined, parent: 'store', style: {} },
    { name: 'row', kind: 'card', text: 'one row\nin MySQL', corner: 'every time', parent: 'shelf', style: { fill: '#5e2a4b', opacity: 45, color: '#ffffff' } },
    { name: 'spare', kind: 'slot', text: 'one more, by itself', corner: undefined, parent: 'store', style: {} },
    { name: 'cashier', kind: 'person', text: 'the cashier', corner: undefined, parent: null, style: { fill: '#f4d9a8', stroke: '#8a6d2f' } },
    { name: 'me', kind: 'claude', text: 'Claude', corner: undefined, parent: null, style: {} },
    { name: 'title', kind: 'text', text: 'the Patatine', corner: undefined, parent: null, style: { fontSize: 30, color: '#9a9a9a' } },
    { name: 'key', kind: 'legend', text: 'plum: the store', corner: undefined, parent: null, style: { fill: '#5e2a4b' } },
  ]);
});

test('a class statement gives a class to several things, and a style line wins over a class', () => {
  const { blocks: [{ diagram: { things } }], problems } = readHoloText(textWith('one["1"]', 'two["2"]', 'class one,two number', 'classDef number fill:#2b3340,font-size:30px', 'style two fill:#5a1f1f'));
  assert.deepEqual(problems, []);
  assert.deepEqual(things.map(({ style }) => style), [{ fill: '#2b3340', fontSize: 30 }, { fill: '#5a1f1f', fontSize: 30 }]);
});

test('arrows are read by name, solid or dotted, with a quoted or a plain label, and linkStyle colours them by order', () => {
  const { blocks: [{ diagram: { arrows } }], problems } = readHoloText(textWith(
    'A["MySQL row"]', 'B["Mongo document"]', 'A -->|"becomes<br>two"| B', 'B -.->|reads| A', 'A-->B', 'linkStyle 1,2 stroke:#c33',
  ));
  assert.deepEqual(problems, []);
  assert.deepEqual(arrows, [
    { from: 'A', to: 'B', dotted: false, label: 'becomes\ntwo' },
    { from: 'B', to: 'A', dotted: true, label: 'reads', color: '#cc3333' },
    { from: 'A', to: 'B', dotted: false, label: undefined, color: '#cc3333' },
  ]);
});

test('a name declared twice with the same words is one thing; with other words it is a problem with both lines', () => {
  assert.deepEqual(problemsOf('A["MySQL row"]', 'A["MySQL row"]'), []);
  const block = ['A["MySQL row"]', 'A["Mongo document"]'];
  assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, block[1])}: "A" is declared again, differently from line ${lineOf(block, block[0])}: one name, one thing`]);
});

test('an arrow naming what no thing declares is a problem with its line, and so is every other one, all in one list', () => {
  const block = ['A["MySQL row"]', 'A --> C', 'D -.-> A'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, 'A --> C')}: the arrow names "C", which no thing declares`,
    `line ${lineOf(block, 'D -.-> A')}: the arrow names "D", which no thing declares`,
  ]);
});

test('a line outside what holo reads is a problem with its line in the file, never drawn by half', () => {
  const block = ['A["MySQL row"]', 'B("Mongo document")', 'A --> B --> C', 'A -- reads --> A', 'direction LR'];
  const problems = problemsOf(...block);
  assert.deepEqual(problems, block.slice(1).map((written) => `line ${lineOf(block, written)}: holo does not read "${written}"`));
});

test('an arrow written inside a subgraph is a problem, as any line but things and subgraphs', () => {
  const block = ['subgraph store["the store"]', '  A["MySQL row"]', '  B["Mongo document"]', '  A --> B', '  style A fill:#5e2a4b', 'end'];
  assert.deepEqual(problemsOf(...block), ['  A --> B', '  style A fill:#5e2a4b'].map((written) => `line ${lineOf(block, written)}: a subgraph holds only things; write this line after the end of every subgraph`));
});

test('the block is one flowchart from top to bottom', () => {
  assert.match(readHoloText('```mermaid\nflowchart LR\nA["x"]\n```\n').problems[0], /^line 2: the block starts with "flowchart TB"/);
});

test('the text has exactly one block', () => {
  assert.deepEqual(readHoloText('Says: x\n').problems, ['no ```mermaid block: the drawing is written in one']);
  const two = '```mermaid\nflowchart TB\nA["x"]\n```\n\n```mermaid\nflowchart TB\nB["y"]\n```\n';
  assert.deepEqual(readHoloText(two).problems, ['line 6: a second mermaid block: one text draws one holo, a second idea is a second text (ONE_HOLO)']);
  assert.deepEqual(readHoloText('```mermaid\nflowchart TB\nA["x"]\n').problems, ['line 1: the mermaid block has no closing ```']);
});

test('subgraphs open and close in pairs', () => {
  const block = ['subgraph store["the store"]', 'A["MySQL row"]', 'end', 'end', 'subgraph shelf["the shelf"]'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, 'end') + 1}: "end" closes no subgraph`,
    `line ${lineOf(block, 'subgraph shelf["the shelf"]')}: subgraph "shelf" has no end`,
  ]);
});

test('what a mark cannot be or have is a problem with its line', () => {
  const block = [
    'A["MySQL row"]:::persona', 'class A slot', 'B["a<b>bold</b>"]', 'C["x<br><small>corner</small>"]:::text', 'D["y"]:::typo',
    'K["plum"]:::legend', 'A -.-> K', 'A --> A', 'style B fill:red,stroke-width:4px', 'linkStyle 5 stroke:#fff',
  ];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, block[2])}: a label holds words, <br> and a final <small> corner word; no other tag`,
    `line ${lineOf(block, block[6])}: "K" is a legend entry: an arrow goes between things`,
    `line ${lineOf(block, block[7])}: an arrow from "A" to itself cannot be drawn straight`,
    `line ${lineOf(block, block[8])}: "fill:red": colours are #rgb or #rrggbb, opacity goes from 0 to 1, font-size is in px`,
    `line ${lineOf(block, block[8])}: holo does not draw "stroke-width"; it reads fill, stroke, color, opacity, font-size`,
    `line ${lineOf(block, block[9])}: linkStyle 5, but the block has 2 arrows, counted from 0`,
    `line ${lineOf(block, block[0])}: "A" is given two kinds of mark: person and slot`,
    `line ${lineOf(block, block[3])}: "C" is a text: only a card has a corner word`,
    `line ${lineOf(block, block[4])}: class "typo" has no classDef`,
  ]);
});

test('a legend entry inside a fence is a problem naming the entry, the fence and the line; outside every fence it reads', () => {
  const block = ['subgraph store["the store"]', '  subgraph shelf[shelf]', '    key["plum: the store"]:::legend', '  end', '  A["MySQL row"]', '  B["Mongo document"]', 'end', 'key2["red: old"]:::legend', 'class B legend'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, block[2])}: "key" is a legend entry inside the fence "shelf": a legend belongs to the drawing, not to a fence`,
    `line ${lineOf(block, block[5])}: "B" is a legend entry inside the fence "store": a legend belongs to the drawing, not to a fence`,
  ]);
});

test('a text with its zone of holo at the bottom reads as the text without it: the zone is not drawn', () => {
  const text = textWith('A["MySQL row"]', 'B["Mongo document"]', 'A -->|"x --> y"| B');
  const zone = '\n<!-- holo: written by draw.mjs, do not edit\n{"drawn":"0","svg":"0"}\n{"name":"A","kind":"card","x":20,"y":20,"width":185,"height":58}\n-->\n';
  assert.deepEqual(readHoloText(`${text}${zone}`), readHoloText(text));
});
