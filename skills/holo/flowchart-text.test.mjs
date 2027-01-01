import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';
import { lineOf, textWith } from './texts-for-tests.mjs';
import { problemOfUnreadLink } from './flowchart-links.mjs';
import { FIGURES } from './figures.mjs';

const problemsOf = (...block) => readHoloText(textWith(...block)).problems;
const takenSaid = (name) => `Mermaid reads "${name}" here as a word of its own, and would not read the block as written: give it another name`;

const NO_OTHER_TAG = 'a label holds words, <br> and a final <sub> corner word; no other tag: write the words without it, or a space after "<" to show it';

// What a refusal says of a figure holo has not: those it has, each as it is written, and the box to describe it in.
const FIGURES_HAD = 'database (@{ shape: cyl }), document database (:::documents), procedure (:::procedure), clock (:::clock), wait (:::wait), stop (:::stop), '
  + 'cache (:::cache), phone (:::phone), document (@{ shape: doc }), files (@{ shape: docs }), cloud (@{ shape: cloud }), browser (@{ shape: browser })';
const missingFigure = (name, boxName = name) => `holo has no figure "${name}": it has ${FIGURES_HAD}; describe it in a box \`\`\`figure ${boxName}, outside the mermaid blocks`;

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

test('a final <sub> is the corner word of a card, and a final <small> is read as the same; one that is not final, or closes as the other, is refused', () => {
  const readWith = (tag) => readHoloText(textWith(`a["x<br><${tag}>every time</${tag}>"]`, `b[x<${tag}>16 Sep</${tag}>]`, `c["<${tag}>once</${tag}>"]`));
  const { blocks, problems } = readWith('sub');
  assert.deepEqual(problems, []);
  assert.deepEqual(blocks[0].diagram.things.map(({ text, corner }) => [text, corner]), [['x', 'every time'], ['x', '16 Sep'], ['', 'once']]);
  assert.deepEqual(readWith('small').blocks, blocks);
  for (const words of ['x<sub>y</sub> z', 'x<sub>y', 'x<sub>y</small>', 'x<small>y</sub>', 'x<sub>y</sub><sub>z</sub>']) {
    assert.deepEqual(problemsOf(`a["${words}"]`), [`line ${lineOf([`a["${words}"]`], `a["${words}"]`)}: ${NO_OTHER_TAG}`], words);
  }
});

test('a "<" with a space after it is read in a corner word, and one that opens a tag is refused there', () => {
  for (const tag of ['sub', 'small']) {
    for (const words of ['< 5 s', 'a < b', '5 < ', '< < 5', '< b>']) {
      const { blocks, problems } = readHoloText(textWith(`a["wait<br><${tag}>${words}</${tag}>"]`));
      assert.deepEqual(problems, [], words);
      assert.deepEqual(blocks[0].diagram.things.map(({ text, corner }) => [text, corner]), [['wait', words]]);
    }
    for (const words of ['<b>5 s</b>', '< 5 <b', '<5 s', '5 <']) {
      const block = [`a["wait<br><${tag}>${words}</${tag}>"]`];
      assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, block[0])}: ${NO_OTHER_TAG}`], words);
    }
  }
});

const NO_THING = 'the flowchart has no thing: a["the cashier"]';
// A page of one block for each `[title, ...lines]` of `blocks`.
const pageOfBlocks = (...blocks) => ['Says: a', '', 'Sources:', '- a:1', '',
  ...blocks.flatMap(([title, ...lines]) => ['```mermaid', '---', `title: ${title}`, '---', ...lines, '```', ''])].join('\n');

test('a flowchart with no thing is refused with the line of the block, in every direction, also with only comments or a title', () => {
  for (const direction of ['TB', 'TD', 'BT', 'LR', 'RL']) {
    const page = pageOfBlocks(['the road', `flowchart ${direction}`, '%% nothing yet']);
    assert.deepEqual(readHoloText(page).problems, [`line 10: ${NO_THING}`], direction);
  }
});

test('each block with no thing is refused on its own line, a flowchart and a state diagram, and one beside a full block', () => {
  assert.deepEqual(readHoloText(pageOfBlocks(['one', 'flowchart TB'], ['two', 'stateDiagram-v2'])).problems, [
    `line 10: ${NO_THING}`,
    'line 17: the state diagram has no state: s1, or a transition [*] --> s1',
  ]);
  assert.deepEqual(readHoloText(pageOfBlocks(['one', 'flowchart TB', 'a[b]'], ['two', 'flowchart LR'])).problems, [`line 18: ${NO_THING}`]);
});

test('a flowchart with only an empty subgraph or only a legend entry is not empty', () => {
  assert.deepEqual(problemsOf('subgraph store', 'end'), []);
  assert.deepEqual(problemsOf('key["plum"]:::legend'), []);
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
    { from: 'A', to: 'B', stroke: 'solid', start: null, end: 'arrow', label: 'becomes\ntwo' },
    { from: 'B', to: 'A', stroke: 'dotted', start: null, end: 'arrow', label: 'reads', color: '#cc3333' },
    { from: 'A', to: 'B', stroke: 'solid', start: null, end: 'arrow', label: undefined, color: '#cc3333' },
  ]);
});

test('each of the six links is read with its stroke and what stands at each of its two ends, with or without a label', () => {
  const links = ['-->', '-.->', '---', '<-->', '--x', '==>'];
  const { blocks: [{ diagram: { arrows } }], problems } = readHoloText(textWith(
    'A["one"]', 'B["two"]', ...links.map((link) => `A ${link} B`), 'B ==>|thick, labelled| A', 'A --x|stops here| B',
  ));
  assert.deepEqual(problems, []);
  assert.deepEqual(arrows.map(({ stroke, start, end, label }) => [stroke, start, end, label]), [
    ['solid', null, 'arrow', undefined], ['dotted', null, 'arrow', undefined], ['solid', null, null, undefined],
    ['solid', 'arrow', 'arrow', undefined], ['solid', null, 'cross', undefined], ['thick', null, 'arrow', undefined],
    ['thick', null, 'arrow', 'thick, labelled'], ['solid', null, 'cross', 'stops here'],
  ]);
});

test('a link that holo does not read is refused with its line and the link as written, and the ones it reads are said', () => {
  const links = ['--o', '~~~', 'o--o', 'x--x', '-.-', '===', '<==>', '--->'];
  const block = ['A["one"]', 'B["two"]', ...links.map((link) => `A ${link} B`)];
  assert.deepEqual(problemsOf(...block), links.map((link) => `line ${lineOf(block, `A ${link} B`)}: holo does not read the link "${link}": it reads `
    + '"-->" (arrow), "-.->" (dotted arrow), "---" (open link), "<-->" (multi-directional arrow), "--x" (cross) and "==>" (thick arrow)'));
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
  const block = ['A["MySQL row"]', 'direction LR', 'B["Mongo document" x]', 'A then B'];
  const problems = problemsOf(...block);
  assert.deepEqual(problems, block.slice(1).map((written) => `line ${lineOf(block, written)}: holo does not read "${written}"`));
});

const diagramOf = (...block) => {
  const { blocks: [{ diagram }], problems } = readHoloText(textWith('A["one"]', 'B["two"]', 'C["three"]', 'D["four"]', ...block));
  assert.deepEqual(problems, []);
  return diagram;
};

test('a chain, a group and a label written in line read as the separate lines they stand for, in the order Mermaid counts arrows', () => {
  const same = [
    [['A --> B --> C'], ['A --> B', 'B --> C']],
    [['A & B --> C'], ['A --> C', 'B --> C']],
    [['A --> B & C'], ['A --> B', 'A --> C']],
    [['A & B --> C & D'], ['A --> C', 'A --> D', 'B --> C', 'B --> D']],
    [['A -- reads --> B'], ['A -->|reads| B']],
    [['A -- "reads<br>twice" --> B'], ['A -->|"reads<br>twice"| B']],
    [['A-- reads -->B'], ['A -->|reads| B']],
    [['A -- reads --> B & C ==> D'], ['A -->|reads| B', 'A -->|reads| C', 'B ==> D', 'C ==> D']],
    [['A & B -. says .-> C -- agrees --- D', 'linkStyle 1,2 stroke:#c33'], ['A -.->|says| C', 'B -.->|says| C', 'C ---|agrees| D', 'linkStyle 1,2 stroke:#c33']],
  ];
  for (const [chained, separate] of same) assert.deepEqual(diagramOf(...chained), diagramOf(...separate), chained.join(' / '));
});

test('a link written in line with its label is the link of the table, whatever it stands for', () => {
  const inline = { '-->': ['--', '-->'], '-.->': ['-.', '.->'], '---': ['--', '---'], '<-->': ['<--', '-->'], '--x': ['--', '--x'], '==>': ['==', '==>'] };
  for (const [link, [open, close]] of Object.entries(inline)) {
    assert.deepEqual(diagramOf(`A ${open} reads ${close} B`).arrows, diagramOf(`A ${link}|reads| B`).arrows, link);
  }
});

test('linkStyle counts the arrows a chain gives from left to right, a group in the order written', () => {
  const { arrows } = diagramOf('A & B --> C --> D', 'linkStyle 2 stroke:#c33');
  assert.deepEqual(arrows.map(({ from, to, color }) => [from, to, color]), [['A', 'C', undefined], ['B', 'C', undefined], ['C', 'D', '#cc3333']]);
});

test('a chain with a name no thing declares is a problem with the line of the text, said once however many arrows it gives', () => {
  const block = ['A["MySQL row"]', 'A --> B --> C', 'A -- reads --> A', 'A & A --> A'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, block[1])}: the arrow names "B", which no thing declares`,
    `line ${lineOf(block, block[1])}: the arrow names "C", which no thing declares`,
    `line ${lineOf(block, block[2])}: an arrow from "A" to itself cannot be drawn straight`,
    `line ${lineOf(block, block[3])}: an arrow from "A" to itself cannot be drawn straight`,
  ]);
});

test('a link that carries its label twice, between bars and in line, is a problem with its line', () => {
  const block = ['A["one"]', 'B["two"]', 'A -- reads --> |writes| B'];
  assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, block[2])}: a link carries its label once, between bars or in line: "A -- reads --> |writes| B"`]);
});

test('a link of a chain that holo does not read is refused with the link as written, as a link alone is', () => {
  const block = ['A["one"]', 'B["two"]', 'C["three"]', 'A --> B --o C'];
  assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, block[3])}: ${problemOfUnreadLink('--o')}`]);
});

test('a row of links that ends on a link is refused with its line, not crashed on', () => {
  const block = ['A["one"]', 'B["two"]', 'A --> B -->'];
  assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, block[2])}: there is no name after "-->"`]);
});

test('an arrow written inside a subgraph is a problem, as any line but things, subgraphs and its direction', () => {
  const block = ['subgraph store["the store"]', '  A["MySQL row"]', '  B["Mongo document"]', '  A --> B', '  style A fill:#5e2a4b', 'end'];
  assert.deepEqual(problemsOf(...block), ['  A --> B', '  style A fill:#5e2a4b'].map((written) => `line ${lineOf(block, written)}: a subgraph holds only things and its direction; write this line after the end of every subgraph`));
});

// What a block that opens with `header` says, read alone.
const readOpening = (header, ...block) => readHoloText(['```mermaid', header, ...block, '```', ''].join('\n'));

test('the block says its direction after "flowchart", one of TB, TD, BT, LR and RL, and the reader gives it as written', () => {
  for (const word of ['TB', 'TD', 'BT', 'LR', 'RL']) {
    const { blocks: [{ diagram }], problems } = readOpening(`flowchart ${word}`, 'A["x"]');
    assert.deepEqual([problems, diagram.direction], [[], word], word);
  }
  for (const header of ['flowchart', 'flowchart XY', 'flowchart lr']) {
    assert.equal(readOpening(header, 'A["x"]').problems[0], 'line 2: the block starts with "flowchart" and its direction: TB, TD, BT, LR or RL', header);
  }
});

test('a subgraph says its own direction after "direction", one of TB, BT, LR and RL, the last one written as Mermaid takes it; written outside every subgraph, or as TD, it is not read', () => {
  const { blocks: [{ diagram: { things } }], problems } = readOpening('flowchart TB',
    'subgraph store["the store"]', '  direction RL', '  A["MySQL row"]', '  subgraph shelf["the shelf"]', '    direction BT', '    direction LR', '    B["two prices"]', '  end', 'end');
  assert.deepEqual(problems, []);
  assert.deepEqual(things.map(({ name, direction }) => [name, direction]), [['store', 'RL'], ['A', undefined], ['shelf', 'LR'], ['B', undefined]]);
  assert.equal('direction' in things[1], false, 'a thing that is not a fence has no direction');
  assert.deepEqual(readOpening('flowchart TB', 'direction LR', 'A["x"]').problems, ['line 3: holo does not read "direction LR"']);
  assert.deepEqual(readOpening('flowchart TB', 'subgraph store', '  direction TD', '  A["x"]', 'end').problems, ['line 4: holo does not read "direction TD"']);
});

test('a subgraph that says its direction and holds a thing an arrow ties to one outside is refused on the line of its direction, with that arrow: Mermaid would ignore it; an arrow to the subgraph itself is not a tie', () => {
  const block = ['subgraph store["the store"]', '  direction LR', '  A["MySQL row"]', '  subgraph shelf', '    B["two prices"]', '  end', 'end', 'C["the cashier"]', 'A --> B', 'C --> store', 'C -.-> B'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, '  direction LR')}: Mermaid ignores the direction of subgraph "store" when a thing in it is tied to one outside: the arrow from "C" to "B", line ${lineOf(block, 'C -.-> B')}`,
  ]);
  assert.deepEqual(problemsOf(...block.slice(0, -1)), []);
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
    `line ${lineOf(block, block[2])}: ${NO_OTHER_TAG}`,
    `line ${lineOf(block, block[6])}: "K" is a legend entry: an arrow goes between things`,
    `line ${lineOf(block, block[7])}: an arrow from "A" to itself cannot be drawn straight`,
    `line ${lineOf(block, block[8])}: "fill:red": colours are #rgb or #rrggbb, opacity is above 0 and at most 1, font-size is above 0, in px`,
    `line ${lineOf(block, block[8])}: holo does not draw "stroke-width"; it reads fill, stroke, color, opacity, font-size`,
    `line ${lineOf(block, block[9])}: linkStyle 5, but the block has 2 arrows, counted from 0`,
    `line ${lineOf(block, block[0])}: "A" is given two kinds of mark: person and slot`,
    `line ${lineOf(block, block[3])}: "C" is a text: only a card has a corner word`,
    `line ${lineOf(block, block[4])}: ${missingFigure('typo')}, or give it a classDef if it is a colour`,
  ]);
});

test('a class with no classDef and no figure is refused on its line, whatever its name is, saying the figures holo has and how to describe one', () => {
  const block = ['A["the till"]', 'B["x"]:::constructor', 'class A till'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, block[2])}: ${missingFigure('till')}, or give it a classDef if it is a colour`,
    `line ${lineOf(block, block[1])}: ${missingFigure('constructor')}, or give it a classDef if it is a colour`,
  ]);
});

test('a font size or an opacity of zero, which would draw what the text has and nobody sees, is refused with its line', () => {
  const block = ['A["the Patatine"]:::text', 'style A font-size:0px,opacity:0,opacity:0.0'];
  assert.deepEqual(problemsOf(...block), ['font-size:0px', 'opacity:0', 'opacity:0.0']
    .map((pair) => `line ${lineOf(block, block[1])}: "${pair}": colours are #rgb or #rrggbb, opacity is above 0 and at most 1, font-size is above 0, in px`));
});

test('a card with no words, corner word or shape is a segment, with its style; with a mark, a shape or a corner word it is what that says', () => {
  const { blocks: [{ diagram: { things } }], problems } = readHoloText(textWith(
    'done[" "]:::full', 'todo[ ]', 'spare[" "]:::slot', 'choice{" "}', 'when[" <small>16 Sep</small>"]', 'classDef full fill:#d8d8d8',
  ));
  assert.deepEqual(problems, []);
  assert.deepEqual(things.map(({ name, kind, style }) => [name, kind, style]), [
    ['done', 'segment', { fill: '#d8d8d8' }], ['todo', 'segment', {}], ['spare', 'slot', {}], ['choice', 'card', {}], ['when', 'card', {}],
  ]);
});

test('a node with nothing between its brackets, which Mermaid does not read, is a problem that says how a segment is written', () => {
  for (const written of ['A[""]', 'A[]', 'A{""}', 'A[("")]:::slot']) {
    assert.deepEqual(problemsOf(written), [`line ${lineOf([written], written)}: Mermaid does not read "${written}", with nothing between its brackets: a segment, a card with no words, is written [" "]`]);
  }
});

test('a legend entry inside a fence is a problem naming the entry, the fence and the line; outside every fence it reads', () => {
  const block = ['subgraph store["the store"]', '  subgraph shelf[shelf]', '    key["plum: the store"]:::legend', '  end', '  A["MySQL row"]', '  B["Mongo document"]', 'end', 'key2["red: old"]:::legend', 'class B legend'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, block[2])}: "key" is a legend entry inside the fence "shelf": a legend belongs to the drawing, not to a fence`,
    `line ${lineOf(block, block[5])}: "B" is a legend entry inside the fence "store": a legend belongs to the drawing, not to a fence`,
  ]);
});

const SHAPES_READ = '[ ], { }, [( )] and @{ shape: diam, cyl, doc, docs, cloud, browser, person, text, label: "…" }';

test('the shapes holo draws are read with brackets where Mermaid has them and with @{ shape: …, label: "…" }, quoted or not, with their words', () => {
  const { blocks: [{ diagram: { things } }], problems } = readHoloText(textWith(
    'choice{"go on?<br>or stop"}', 'plain{go on}', 'base[("the store")]', 'basic[(the store)]',
    'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'also@{ shape: diam, label: "a choice" }', 'dbase@{ shape: cyl, label: "a base" }',
  ));
  assert.deepEqual(problems, []);
  assert.deepEqual(things.map(({ name, kind, shape, text }) => [name, kind, shape, text]), [
    ['choice', 'card', 'diamond', 'go on?\nor stop'], ['plain', 'card', 'diamond', 'go on'], ['base', 'figure', undefined, 'the store'], ['basic', 'figure', undefined, 'the store'],
    ['paper', 'figure', undefined, 'the report'], ['sky', 'figure', undefined, 'the net'], ['also', 'card', 'diamond', 'a choice'], ['dbase', 'figure', undefined, 'a base'],
  ]);
  assert.deepEqual(things.filter(({ figure }) => figure !== undefined).map(({ name, figure }) => [name, Object.keys(FIGURES).find((key) => FIGURES[key].strokes === figure)]),
    [['base', 'database'], ['basic', 'database'], ['paper', 'document'], ['sky', 'cloud'], ['dbase', 'database']]);
});

test('a database takes no corner word and no other mark, each a problem with its line; its colour and its opacity are those the text gives', () => {
  const block = ['A[("the store<br><sub>every time</sub>")]', 'B[("the store")]:::slot'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, block[0])}: "A" is a figure: only a card has a corner word`,
    `line ${lineOf(block, block[1])}: "B" is given two kinds of mark: database and slot`,
  ]);
  const { blocks: [{ diagram: { things: [base] } }] } = readHoloText(textWith('base[("the store")]', 'classDef mine fill:#5e2a4b', 'class base mine', 'style base opacity:0.45'));
  assert.deepEqual(base.style, { fill: '#5e2a4b', opacity: 45 });
});

// How each thing that has a figure is written, by the name of its figure.
const FIGURE_WRITINGS = {
  database: 'a[("the orders")]', 'document database': 'a["the orders"]:::documents', procedure: 'a["the orders"]:::procedure',
  clock: 'a["the orders"]:::clock', wait: 'a["the orders"]:::wait', stop: 'a["the orders"]:::stop', cache: 'a["the orders"]:::cache',
  phone: 'a["the orders"]:::phone', document: 'a@{ shape: doc, label: "the orders" }', files: 'a@{ shape: docs, label: "the orders" }',
  cloud: 'a@{ shape: cloud, label: "the orders" }', browser: 'a@{ shape: browser, label: "the orders" }',
};

test('each thing that has a figure is read as that figure from its writing: the shape of Mermaid that keeps the words, else a class of holo', () => {
  assert.deepEqual(Object.keys(FIGURE_WRITINGS), Object.keys(FIGURES));
  for (const [name, written] of Object.entries(FIGURE_WRITINGS)) {
    const { blocks: [{ diagram: { things: [thing] } }], problems } = readHoloText(textWith(written));
    assert.deepEqual(problems, [], name);
    assert.deepEqual([thing.kind, thing.text, thing.shape], ['figure', 'the orders', undefined], name);
    assert.equal(thing.figure, FIGURES[name].strokes, name);
  }
});

test('a class that gives a figure and one that gives a colour stand together on a line "class"; two figures for one thing are refused, each by its name', () => {
  const { blocks: [{ diagram: { things: [thing] } }], problems } = readHoloText(textWith('a["every night"]:::clock', 'classDef changed fill:#5e2a4b', 'class a changed'));
  assert.deepEqual(problems, []);
  assert.deepEqual([thing.figure, thing.style], [FIGURES.clock.strokes, { fill: '#5e2a4b' }]);
  const block = ['A@{ shape: doc, label: "x" }', 'B["x"]:::wait', 'class A clock', 'class B stop'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, block[0])}: "A" is given two kinds of mark: document and clock`,
    `line ${lineOf(block, block[1])}: "B" is given two kinds of mark: wait and stop`,
  ]);
});

test('a node written @{ … } takes no class after it, which Mermaid does not read: refused with its line, saying the line "class" to write', () => {
  for (const written of ['A@{ shape: doc, label: "x" }:::changed', 'A@{ shape: person, label: "x" }:::persona']) {
    const [, className] = written.split(':::');
    const block = [written, 'classDef changed fill:#5e2a4b'];
    assert.deepEqual(problemsOf(...block), [
      `line ${lineOf(block, written)}: Mermaid does not read a class after @{ … }, as in "${written}": write "class A ${className}" on its own line, outside every subgraph`,
    ]);
  }
});

test('a card with no shape has none: the card of today is read as it was, with no key for a shape', () => {
  const { blocks: [{ diagram: { things } }] } = readHoloText(textWith('A["MySQL row"]'));
  assert.deepEqual(things, [{ name: 'A', kind: 'card', text: 'MySQL row', corner: undefined, parent: null, style: {} }]);
});

test('@{ shape: person } and @{ shape: text } are the person and the note of :::persona and :::text, alone or with that mark: one mark, drawn as today', () => {
  const { blocks: [{ diagram: { things } }], problems } = readHoloText(textWith(
    'cashier@{ shape: person, label: "the cashier" }', 'again@{ shape: person, label: "the manager" }', 'title@{ shape: text, label: "the Patatine" }', 'note@{ shape: text, label: "a note" }',
    'class again persona', 'class note text',
  ));
  assert.deepEqual(problems, []);
  assert.deepEqual(things.map(({ name, kind, text, shape }) => [name, kind, text, shape]), [
    ['cashier', 'person', 'the cashier', undefined], ['again', 'person', 'the manager', undefined], ['title', 'text', 'the Patatine', undefined], ['note', 'text', 'a note', undefined],
  ]);
});

test('every other form of Mermaid is refused with its line and the name of its shape, and what holo reads is said, and how to describe the figure', () => {
  const forms = {
    circle: 'A((x))', stadium: 'A([x])', rounded: 'A(x)', hex: 'A{{x}}', 'fr-rect': 'A[[x]]', 'lean-r': 'A[/x/]', 'lean-l': 'A[\\x\\]',
    'trap-b': 'A[/x\\]', 'trap-t': 'A[\\x/]', odd: 'A>x]', 'dbl-circ': 'A(((x)))', rect: 'A@{ shape: rect, label: "x" }', 'lin-doc': 'A@{ shape: lin-doc, label: "x" }',
  };
  for (const [shape, written] of Object.entries(forms)) {
    const className = shape.replace('-', '_');
    assert.deepEqual(problemsOf(written), [`line ${lineOf([written], written)}: holo does not read the shape "${shape}" in "${written}": it reads ${SHAPES_READ}; `
      + `${missingFigure(shape, className)}, and write A["x"]:::${className}`]);
  }
});

test('a shape Mermaid draws without its words, of a figure holo has, is refused saying how that figure is written, by its short name and by its aliases', () => {
  const shapes = { hourglass: 'wait', collate: 'wait', bolt: 'cache', 'com-link': 'cache', 'lightning-bolt': 'cache', 'fr-circ': 'stop', 'framed-circle': 'stop', stop: 'stop' };
  for (const [shape, figure] of Object.entries(shapes)) {
    const written = `A@{ shape: ${shape}, label: "a minute" }`;
    assert.deepEqual(problemsOf(written), [`line ${lineOf([written], written)}: holo does not read the shape "${shape}" in "${written}": `
      + `Mermaid draws it without its words, and holo has it as the figure "${figure}": write A["a minute"]:::${figure}`]);
    assert.deepEqual(problemsOf(`A["a minute"]:::${figure}`), []);
  }
});

test('a Mermaid alias of a shape holo reads is refused with the short name to write', () => {
  const written = 'A@{ shape: database, label: "x" }';
  assert.deepEqual(problemsOf(written), [`line ${lineOf([written], written)}: holo reads the shape "database" as "cyl": write @{ shape: cyl, label: "…" }`]);
  for (const [alias, short] of [['decision', 'diam'], ['diamond', 'diam'], ['question', 'diam'], ['cylinder', 'cyl'], ['db', 'cyl'], ['document', 'doc']]) {
    assert.match(problemsOf(`A@{ shape: ${alias}, label: "x" }`)[0], new RegExp(`reads the shape "${alias}" as "${short}"`));
  }
});

test('a node with a shape written without its label, or with a key holo does not read, is a line holo does not read', () => {
  for (const written of ['A@{ shape: doc }', 'A@{ label: "x", shape: doc }', 'A@{ shape: doc, label: "x", w: 3 }', 'A{x', 'A[x "y"]']) {
    assert.deepEqual(problemsOf(written), [`line ${lineOf([written], written)}: holo does not read "${written}"`]);
  }
});

test('what a mark cannot be or have is a problem with its line, for a shape too: a shape is only for a card, a corner word only for a card with none', () => {
  const block = ['A{"x"}:::persona', 'B@{ shape: person, label: "x" }', 'C{"x<br><sub>corner</sub>"}', 'D@{ shape: text, label: "x<br><small>corner</small>" }', 'E{"x"}:::slot', 'class B text'];
  assert.deepEqual(problemsOf(...block), [
    `line ${lineOf(block, block[0])}: "A" is a person: only a card has a shape`,
    `line ${lineOf(block, block[1])}: "B" is given two kinds of mark: person and text`,
    `line ${lineOf(block, block[2])}: "C" is a diamond: only a card with no shape has a corner word`,
    `line ${lineOf(block, block[3])}: "D" is a text: only a card has a corner word`,
    `line ${lineOf(block, block[4])}: "E" is a slot: only a card has a shape`,
  ]);
});

test('a name declared twice with the same shape is one thing; with another shape it is a problem with both lines', () => {
  assert.deepEqual(problemsOf('A{"x"}', 'A{"x"}'), []);
  const block = ['A{"x"}', 'A["x"]'];
  assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, block[1])}: "A" is declared again, differently from line ${lineOf(block, block[0])}: one name, one thing`]);
});

// Whether the name `name` is refused on the line `written` of the `block`.
const isRefused = (name, block, written) => problemsOf(...block).includes(`line ${lineOf(block, written)}: ${takenSaid(name)}`);
// Each way of writing the name `n` in a block, with the lines of the block where it is written that way.
const NAMED_AS = {
  declared: (n) => [[`${n}["w"]`], [0]],
  'at the start of an arrow': (n) => [[`${n}["w"]`, 'q["w"]', `${n} --> q`], [2]],
  'at the end of an arrow': (n) => [[`${n}["w"]`, 'q["w"]', `q-->${n}`], [2]],
  'before a tight link': (n) => [[`${n}["w"]`, 'q["w"]', `${n}-->q`], [2]],
  'in a class': (n) => [[`${n}["w"]`, `class ${n} slot`], [1]],
  'first of a list of classes': (n) => [['q["w"]', `${n}["w"]`, `class ${n},q slot`], [2]],
  'in a style': (n) => [[`${n}["w"]`, `style ${n} fill:#000`], [1]],
  'a subgraph': (n) => [[`subgraph ${n}`, 'q["w"]', 'end'], [0]],
  'a classDef': (n) => [['q["w"]', `classDef ${n} fill:#000`, `class q ${n}`], [1, 2]],
  'the class of a thing': (n) => [[`q["w"]:::${n}`, `classDef ${n} fill:#000`], [0, 1]],
};
// The ways Mermaid does not read each name in, on the versions mermaid-words.mjs says; in every other way it reads it.
const EVERY_WAY = Object.keys(NAMED_AS);
const AFTER_A_SPACE = ['at the start of an arrow', 'at the end of an arrow', 'in a class', 'in a style', 'a subgraph', 'a classDef', 'the class of a thing'];
const REFUSED_IN = [
  ...['graph', 'flowchart', 'subgraph', 'style', 'linkStyle', 'classDef', 'class', '1graph'].map((name) => [name, EVERY_WAY.filter((way) => way !== 'a subgraph')]),
  ...['end', 'interpolate', '_self', '_blank', '_parent', '_top', '1end'].map((name) => [name, EVERY_WAY]),
  ...['click', 'href', 'call', '1click'].map((name) => [name, AFTER_A_SPACE]),
  ['default', ['a subgraph']],
  ...['Graph', 'callback', 'ending', 'endx', 'directions', 'direction', 'mydirection', 'accTitle', 'accDescr', 'v'].map((name) => [name, []]),
];

test('a name is refused with its line where Mermaid reads it as a word of its own, and read where Mermaid reads it', () => {
  for (const [name, refusedIn] of REFUSED_IN) {
    for (const [way, written] of Object.entries(NAMED_AS)) {
      const [block, at] = written(name);
      for (const index of at) assert.equal(isRefused(name, block, block[index]), refusedIn.includes(way), `${name}, ${way}: ${block[index]}`);
    }
  }
});

test('a name Mermaid takes together with what follows it is refused only when that follows it', () => {
  assert.ok(isRefused('accDescr', ['accDescr{"w"}'], 'accDescr{"w"}'));
  assert.ok(isRefused('xdirection', ['q["w"]', 'xdirection["w"]', 'q --> xdirection', 'TBr["w"]'], 'q --> xdirection'));
  assert.ok(isRefused('direction', ['q["w"]', 'class q direction', 'LR["w"]', 'classDef direction fill:#000'], 'class q direction'));
  assert.deepEqual(problemsOf('subgraph end["w"]', 'q["w"]', 'end'), []);
  assert.deepEqual(problemsOf('q["w"]', 'xdirection["w"]', 'xdirection --> q', 'TBr["w"]', 'classDef xdirection fill:#000', 'class q xdirection'), []);
});

test('a class or a shape named as a figure of holo is refused saying only how that figure is written', () => {
  const classes = { browser: ['browser', 'browser'], database: ['database', 'cyl'], files: ['files', 'docs'], doc: ['document', 'doc'] };
  for (const [className, [figure, short]] of Object.entries(classes)) {
    const block = [`A["x"]:::${className}`];
    assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, block[0])}: holo writes the figure "${figure}" as A@{ shape: ${short}, label: "…" }`]);
  }
  const shapes = { phone: 'A["the app"]:::phone', clock: 'A["the app"]:::clock', files: 'A@{ shape: docs, label: "the app" }' };
  for (const [shape, how] of Object.entries(shapes)) {
    const written = `A@{ shape: ${shape}, label: "the app" }`;
    assert.deepEqual(problemsOf(written), [`line ${lineOf([written], written)}: holo does not read the shape "${shape}" in "${written}": write ${how}`]);
  }
});

// The writings Mermaid does not read, or reads as something else (tried on 12.4.1), each refused with what to write instead.

/** That the `written` line, after the lines `declared`, is refused with `said` and nothing else. */
function assertRefused(declared, written, said) {
  const block = [...declared, written];
  assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, written)}: ${said}`], written);
}
const declaring = (...names) => names.map((name) => `${name}["w"]`);

test('a space between a name and its bracket is refused, except before the title of a subgraph and before @{', () => {
  for (const [written, right] of [['a ["x"]', 'a["x"]'], ['a [x]', 'a[x]'], ['a {"x"}', 'a{"x"}'], ['a\t[("x")]:::slot', 'a[("x")]:::slot']]) {
    assertRefused([], written, `Mermaid does not read a space between a name and its bracket: write ${right}`);
  }
  assert.deepEqual(problemsOf('subgraph g ["x"]', 'a @{ shape: cyl, label: "x" }', 'end'), []);
});

test('"&" is refused without a space on each side, on both sides of a link', () => {
  const declared = declaring('a', 'b', 'q');
  for (const written of ['a&b --> q', 'a &b --> q', 'a& b --> q', 'q --> a&b', 'q --> a &b', 'q -->|l| a& b']) {
    assertRefused(declared, written, 'Mermaid reads "&" only with a space on each side: write a & b');
  }
  assert.deepEqual(problemsOf(...declared, 'a & b --> q', 'q --> a  &  b'), []);
});

test('a name that is o or x, alone or after digits only, is refused stuck to the link that leaves it', () => {
  const declared = declaring('a', 'b', 'q', 'o', 'x', '1x', '12o');
  for (const [written, name, right] of [
    ['o-->q', 'o', 'o -->q'], ['1x==>q', '1x', '1x ==>q'], ['12o-.->q', '12o', '12o -.->q'], ['x--- q', 'x', 'x --- q'], ['o--xq', 'o', 'o --xq'],
    ['b & x-->q', 'x', 'b & x -->q'], ['b --> o-->q', 'o', 'b --> o -->q'], ['o-- l -->q', 'o', 'o -- l -->q'],
  ]) assertRefused(declared, written, `Mermaid does not read the link as leaving "${name}" when they are stuck together: write ${right}`);
  const kept = declaring('a', 'b', 'q', 'o', 'x', 'ax', 'a1x', '_x', '1o');
  assert.deepEqual(problemsOf(...kept, 'o --> q', 'ax-->q', 'a1x==>q', '_x-.->q', 'o<-->q', 'x<-- l -->q', '1o<-->b', 'a-->o', 'q & o --> b'), []);
});

test('"---" is refused stuck to a name that starts with o or x, also after a label written in line', () => {
  const declared = declaring('a', 'b', 'o', 'x', 'o1', 'x1', 'xb');
  for (const [written, link, right] of [
    ['a ---x1', '---x', 'a --- x1'], ['a ---x', '---x', 'a --- x'], ['a ---o', '---o', 'a --- o'], ['a ---o1', '---o', 'a --- o1'],
    ['a -- l ---x1', '---x', 'a -- l --- x1'], ['b --> a ---xb', '---x', 'b --> a --- xb'],
  ]) assertRefused(declared, written, `Mermaid reads "${link}" as one link, not "---" and a name: write ${right}`);
  assert.deepEqual(problemsOf(...declared, 'a --- x1', 'a -->x1', 'a ---|l|x1', 'a --xb', 'a -->|---x|x1', 'a -- l --xo'), []);
});

test('words with no quotes are refused with a sign of Mermaid in them, and in a card or a subgraph with a slant at their start', () => {
  const signSaid = (sign, words) => `Mermaid does not read "${sign}" in words with no quotes: write them as "${words}"`;
  for (const words of ['x (y)', 'x {y}', 'x [y]', 'x | y']) {
    const sign = /[()[\]{}|]/.exec(words)[0];
    for (const written of [`a[${words}]`, `a{${words}}`, `a[(${words})]`]) assertRefused([], written, signSaid(sign, words));
    const fence = [`subgraph g[${words}]`, 'a["w"]', 'end'];
    assert.deepEqual(problemsOf(...fence), [`line ${lineOf(fence, fence[0])}: ${signSaid(sign, words)}`], fence[0]);
    assert.deepEqual(problemsOf(`a["${words}"]`, `b{"${words}"}`, `c[("${words}")]`, `subgraph g["${words}"]`, 'd["w"]', 'end'), []);
  }
  for (const words of ['/x', '\\x']) {
    const said = `Mermaid reads "${words[0]}" at the start of words with no quotes as another shape: write them as "${words}"`;
    assertRefused([], `a[${words}]`, said);
    const fence = [`subgraph g[${words}]`, 'a["w"]', 'end'];
    assert.deepEqual(problemsOf(...fence), [`line ${lineOf(fence, fence[0])}: ${said}`], fence[0]);
  }
  assert.deepEqual(problemsOf('a[x/]', 'b[x\\]', 'c{/x}', 'd[(\\x)]', 'e[ /x]', 'f["/x"]'), []);
});

const declaredInRowSaid = (declared, where) => `holo does not read "${declared}" ${where}: a row of links has only names: write "${/^\w+/.exec(declared)[0]}" there, and declare the thing on a line of its own`;

test('a line with a link outside the words of its things is a row of links, where a thing declared is refused', () => {
  for (const [declared, following] of [
    ['a[one]', ' --> b[two]'], ['a["one"]', ' --> b'], ['a[one]', '-->b[two]'], ['a{one}', ' --> b{two}'], ['a[(one)]', ' --> b[(two)]'], ['a((one))', ' --> b((two))'], ['a>one]', ' --> b>two]'],
    ['a[one]', ' & b[two] --> c'], ['a["x & y"]', ' & b --> c'], ['a[one]:::slot', ' --> b[two]'], ['a@{ shape: cyl, label: "one" }', ' --> b'], ['a [one]', ' --> b'], ['a[]', ' --> b'],
    ['a["x --> y"]', ' --> b'], ['a[x --> y]', ' --> b'], ['a[f(g[0])]', ' --> b'], ['a[f[0] --> y]', ' --> b'], ['a[one', ' --> b[two]'], ['a[one]', ' --o b'], ['a[one]', ' -- l'],
  ]) assertRefused([], `${declared}${following}`, declaredInRowSaid(declared, 'at the start of the line'));
  for (const [before, declared, after] of [
    ['a --> ', 'b["x"]', ''], ['a --> ', 'b[x --> y]', ' --> c'], ['a --> ', 'b[two words]', ' --> c'], ['a --> c & ', 'b["x & y"]', ''],
  ]) assertRefused(declaring('a', 'c'), `${before}${declared}${after}`, declaredInRowSaid(declared, 'after "-->"'));
  assert.deepEqual(problemsOf('a[one]', 'b[two]', 'a --> b'), []);
});

test('a link between the words of a thing is part of them', () => {
  const block = ['a["x --> y"]', 'b[x-->y]', 'c{"x --> y"}', 'd[("x -- y")]', 'e@{ shape: cyl, label: "x ==> y" }', 'f["x] --> y"]'];
  const { blocks: [{ diagram: { things, arrows } }], problems } = readHoloText(textWith(...block));
  assert.deepEqual([problems, arrows, things.map(({ text }) => text)], [[], [], ['x --> y', 'x-->y', 'x --> y', 'x -- y', 'x ==> y', 'x] --> y']]);
  assertRefused([], 'a[f[0] --> y]', 'Mermaid does not read "[" in words with no quotes: write them as "f[0] --> y"');
});

const afterSaid = (following, declared) => `holo does not read "${following}" after "${declared}": a thing or a subgraph is declared alone on its line`;

test('the words of a thing end where its bracket closes, and what follows on the line is refused by itself', () => {
  for (const [declared, following] of [['a{x}', 'y'], ['a[one]', 'y]'], ['a[one]', '& b[two]'], ['a[one]:::slot', 'b[two]']]) {
    assertRefused([], `${declared} ${following}`, afterSaid(following, declared));
  }
  assertRefused([], 'a[one]; b[two]', afterSaid('; b[two]', 'a[one]'));
  assert.deepEqual(problemsOf('a[🍕🍕 one]', 'b[(🍕🍕)]'), []);
});

test('the words of a subgraph end where its bracket closes, and what follows on the line is refused by itself', () => {
  for (const [declared, following] of [['subgraph g[one]', '--> h[two]'], ['subgraph g["one"]', '--> h["two"]'], ['subgraph g[one]', '; a[two]']]) {
    const fence = [`${declared} ${following}`, 'b["w"]', 'end'];
    assert.deepEqual(problemsOf(...fence), [`line ${lineOf(fence, fence[0])}: ${afterSaid(following, declared)}`]);
  }
  const quotes = ['subgraph g[x "y"]', 'b["w"]', 'end'];
  assert.deepEqual(problemsOf(...quotes), [`line ${lineOf(quotes, quotes[0])}: holo does not read "${quotes[0]}"`]);
});

test('of a thing followed by something else, what is wrong in the thing is said first, and only of the thing', () => {
  const signSaid = (sign, words) => `Mermaid does not read "${sign}" in words with no quotes: write them as "${words}"`;
  for (const [written, said] of [
    ['a[x (y)]; b[two]', signSaid('(', 'x (y)')], ['a[f[g[0]]]; b[two]', signSaid('[', 'f[g[0]]')], ['a[f(g[0])]', signSaid('(', 'f(g[0])')], ['a[x [y]; b', signSaid('[', 'x [y')], ['a[(x (y))]; b[(two)]', signSaid('(', 'x (y)')], ['a[(one]; b[(two)]', signSaid('(', '(one')],
    ['a[]; b[two]', 'Mermaid does not read "a[]", with nothing between its brackets: a segment, a card with no words, is written [" "]'],
    ['a [one]; b [two]', 'Mermaid does not read a space between a name and its bracket: write a[one]; b [two]'],
    ['a[/x]; b[/y/]', 'Mermaid reads "/" at the start of words with no quotes as another shape: write them as "/x"'],
  ]) assertRefused([], written, said);
  for (const [open, close, shape] of [['((', '))', 'circle'], ['(', ')', 'rounded'], ['[[', ']]', 'fr-rect'], ['[/', '/]', 'lean-r'], ['>', ']', 'odd']]) {
    const [problem, ...others] = problemsOf(`a${open}one${close}; b${open}two${close}`);
    assert.deepEqual(others, []);
    assert.ok(problem.includes(`the shape "${shape}" in "a${open}one${close}": `) && problem.endsWith('write a["one"]:::' + shape.replace('-', '_')), problem);
  }
});

test('between bars, brackets with no quotes and an empty label are refused', () => {
  const declared = declaring('a', 'b');
  for (const words of ['x (y)', 'x [y]', 'x {y}']) {
    assertRefused(declared, `a -->|${words}| b`, `Mermaid does not read "${words[2]}" in words with no quotes: write them as "${words}"`);
  }
  for (const [written, link] of [['a -->|| b', '-->'], ['a -.->|""| b', '-.->'], ['a --   --> b', '-->'], ['a -- "" --> b', '-->'], ['a == "" ==> b', '==>'], ['a -.   .-> b', '-.->'], ['a -- "" --- b', '---']]) {
    assertRefused(declared, written, `Mermaid does not read a label with no words: write "${link}" alone`);
  }
  assert.deepEqual(problemsOf(...declared, 'a -->|"x (y)"| b', 'a -->| | b', 'a -->|" "| b', 'a -- " " --> b', 'a -- x (y) --> b'), []);
});

test('in a label written in line, quotes inside words and the sign of the link are refused without quotes around', () => {
  const declared = declaring('a', 'b');
  for (const written of ['a -- x "y" --> b', 'a -. x "y" .-> b', 'a == x "y" ==> b', 'a -- x "y" --- b']) {
    assertRefused(declared, written, 'Mermaid does not read quotes inside words with none around them: write them as "x \'y\'"');
  }
  for (const [written, sign, link, words] of [
    ['a -- x -- y --> b', '--', '-->', 'x -- y'], ['a <-- x--y --> b', '--', '<-->', 'x--y'], ['a -- x -- y --- b', '--', '---', 'x -- y'],
    ['a == x = y ==> b', '=', '==>', 'x = y'], ['a -. x.y .-> b', '.', '-.->', 'x.y'],
  ]) assertRefused(declared, written, `Mermaid does not read "${sign}" in the words of a "${link}" link: write them as "${words}"`);
  assert.deepEqual(problemsOf(...declared, 'a -- "x -- y" --> b', 'a == "x = y" ==> b', 'a -. "x.y" .-> b', 'a -- x - y = z. --> b', 'a == x -- y. ==> b', 'a -. x -- y = z .-> b'), []);
});

test('a label written in line ends at the first link that closes it outside quotes, and the row goes on from there', () => {
  const declared = declaring('a', 'b', 'c');
  const arrowsSaid = (written) => {
    const { blocks: [block], problems } = readHoloText(textWith(...declared, written));
    assert.deepEqual(problems, [], written);
    return block.diagram.arrows.map(({ from, to, label, end }) => [from, to, label, end]);
  };
  for (const [written, ...arrows] of [
    ['a -- l --- c --> b', ['a', 'c', 'l', null], ['c', 'b', undefined, 'arrow']],
    ['a -- l --x c --> b', ['a', 'c', 'l', 'cross'], ['c', 'b', undefined, 'arrow']],
    ['a -- l --- c -- m --> b', ['a', 'c', 'l', null], ['c', 'b', 'm', 'arrow']],
    ['a -- "l" --- c --> b', ['a', 'c', 'l', null], ['c', 'b', undefined, 'arrow']],
    ['a -- "l --> m" --- c --> b', ['a', 'c', 'l --> m', null], ['c', 'b', undefined, 'arrow']],
    ['a -- "l --- c" --> b', ['a', 'b', 'l --- c', 'arrow']],
  ]) assert.deepEqual(arrowsSaid(written), arrows, written);
});

test('a label written in line that Mermaid closes where holo does not read it is refused with the sign that closes it', () => {
  const declared = declaring('a', 'b', 'c');
  for (const [written, sign] of [
    ['a -- git log --oneline --> b', '--o'], ['a -- cmd --output --> b', '--o'], ['a -- --oneline --> b', '--o'], ['a -- l --o c', '--o'], ['a -- l --o c --> b', '--o'],
    ['a -- l ---> c', '--->'], ['a -- l ---x c', '---x'], ['a <-- l --x c', '--x'], ['a == l === c ==> b', '==='], ['a -. x .- y .-> b', '.-'], ['a -. l -.-> b', '-.->'],
    ['a -- l <--> b', '<-->'],
    // A closing holo reads, but not with no words before it, right at the start of what may be the words.
    ['a -- --xml --> b', '--x'],
    // Not the first label of the row, and words that are no names of the row.
    ['a -- l --- c -- git log --oneline --> b', '--o'], ['a -. l .-> c -. x .- y .-> b', '.-'], ['a -- R&D --o b', '--o'],
  ]) {
    assertRefused(declared, written, `Mermaid closes a label written in line at "${sign}", which holo does not read there: if "${sign}" is part of the words, write the words between quotes`);
  }
  assert.deepEqual(problemsOf(...declared, 'a -- "git log --oneline" --> b', 'a -. "x .- y" .-> b'), []);
});

test('a label written in line stuck to its link is refused saying that holo reads the link only after a space', () => {
  const declared = declaring('a', 'b');
  const closed = (sign) => `Mermaid closes a label written in line at "${sign}", which holo reads only after a space`;
  for (const [written, sign] of [['a -- reads--> b', '-->'], ['a -- pre--xmas --> b', '--x'], ['a -. l.-> b', '.->']]) {
    assertRefused(declared, written, `${closed(sign)}: if "${sign}" is part of the words, write the words between quotes`);
  }
  assertRefused(declared, 'a -- "reads"--> b', closed('-->'));
  for (const [written, opening] of [['a --reads --> b', '--'], ['a <--"reads" --> b', '<--'], ['a ==reads==> b', '==']]) {
    assertRefused(declared, written, `Mermaid reads what is stuck after "${opening}" as a label, which holo reads only after a space`);
  }
});

test('a label never closed is refused with what closes it', () => {
  const declared = declaring('a', 'b', 'c');
  const never = (opening, close, whole) => `the label that "${opening}" opens is never closed: write "${close}" after its words, or "${whole}" in place of "${opening}" if it has none`;
  for (const written of ['a -- l -- c', 'a -- b', 'a --', 'a -- "l --> b"', 'a --> b -- l -- c']) assertRefused(declared, written, never('--', '-->', '-->'));
  assertRefused(declared, 'a -. l', never('-.', '.->', '-.->'));
  assertRefused(declared, 'a <-- l', never('<--', '-->', '<-->'));
  for (const written of ['a -->|l b', 'a -->|"l| b"']) assertRefused(declared, written, 'the label that "|" opens is never closed: write "|" after its words');
});

test('what stands where a name goes and is none is refused by itself, whatever follows it', () => {
  const declared = declaring('a', 'b', 'c');
  for (const [written, unread, link] of [
    ['a -- reads --> my-db --> b', 'my-db', '-->'], ['a -- l --> città --> b', 'città', '-->'], ['a -- l --> my-node', 'my-node', '-->'], ['a -->|l| my-db --o b', 'my-db', '-->'],
    ['a -- l --> b;', 'b;', '-->'],
    ['a -- l --- c d --> b', 'c d', '---'], ['a -- cmd --xml file --> b', 'ml file', '--x'], ['a -. l .-> b & my-db -- m --> c', 'my-db', '.->'], ['a ==> & b', '& b', '==>'],
  ]) assertRefused(declared, written, `holo does not read "${unread}" after "${link}": a name there has only letters, digits and "_"`);
  assertRefused(declared, 'my-db --> b', 'holo does not read "my-db" at the start of the line: a name there has only letters, digits and "_"');
  for (const written of ['a --> --> b', 'a -- l --> ']) assertRefused(declared, written.trim(), 'there is no name after "-->"');
  assertRefused(declared, '--> b', 'there is no name at the start of the line');
});

test('of the things a row has that are not read, the first from the left is said, a link holo does not have as any other', () => {
  const declared = declaring('a', 'b', 'c', 'o');
  for (const [written, link] of [['a -- "l" --o b', '--o'], ['a -- l --- c ~~~ b', '~~~'], ['a --o my-db', '--o'], ['a <== l ==> b', '<=='], ['a ---> b&c', '--->'], ['a o--o my-db', 'o--o']]) {
    assertRefused(declared, written, problemOfUnreadLink(link));
  }
  assertRefused(declared, 'a --> b&c --o my-db', 'Mermaid reads "&" only with a space on each side: write b & c');
  assertRefused(declared, 'a --> o-->b --o c', 'Mermaid does not read the link as leaving "o" when they are stuck together: write a --> o -->b --o c');
  assertRefused(declared, 'a -->|| b --o c', 'Mermaid does not read a label with no words: write "-->" alone');
});

test('quotes inside words between bars, with none around them, are refused with the words between quotes', () => {
  const declared = declaring('a', 'b');
  for (const [written, words] of [['a -->|x "y"| b', 'x \'y\''], ['a -->| "x" | b', 'x']]) {
    assertRefused(declared, written, `Mermaid does not read quotes inside words with none around them: write them as "${words}"`);
  }
});

test('a row of thirty links with their labels in line is read, or refused, in less than a second', () => {
  const names = ['a', 'b', 'c'];
  const row = `a${Array.from({ length: 30 }, (_, index) => ` -- label ${index} --> ${names[(index + 1) % 3]}`).join('')}`;
  const start = performance.now();
  assert.deepEqual(problemsOf(...declaring(...names), row), []);
  assertRefused(declaring(...names), `${row} -- last --> my-db`, 'holo does not read "my-db" after "-->": a name there has only letters, digits and "_"');
  assert.ok(performance.now() - start < 1000);
});

test('a code Mermaid turns into one character is refused in every label', () => {
  const said = 'Mermaid reads "#35;" as one character, where holo would write its signs: write the character itself, or, to show the signs, "#35" with no ";" stuck to it';
  for (const written of ['a[x #35; y]', 'a{x #35; y}', 'a[("x #35; y")]', 'a@{ shape: cyl, label: "x #35; y" }']) assertRefused([], written, said);
  for (const written of ['a -->|x #35; y| b', 'a -->|"x #35; y"| b', 'a -- x #35; y --> b']) assertRefused(declaring('a', 'b'), written, said);
  const fence = ['subgraph g["x #35; y"]', 'a["w"]', 'end'];
  assert.deepEqual(problemsOf(...fence), [`line ${lineOf(fence, fence[0])}: ${said}`]);
  assert.deepEqual(problemsOf('a["# 35; y, #35, a;b"]'), []);
});

test('the code of a quote is refused with the quotes a label can hold, and those are read', () => {
  for (const code of ['#quot', '#34']) {
    assertRefused([], `a["dice ${code};ciao${code};"]`,
      `Mermaid reads "${code};" as one character, where holo would write its signs: write ' or “ ”, since words between quotes cannot hold the quote itself, or, to show the signs, "${code}" with no ";" stuck to it`);
  }
  assert.deepEqual(problemsOf('a["dice \'ciao\'"]', 'b["dice “ciao”"]', 'c[dice “ciao”]', "a -- dice 'ciao' --> b"), []);
});

test('a subgraph named as something every object of JavaScript has is refused, and a thing named so is read', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'isPrototypeOf', 'propertyIsEnumerable', '__defineGetter__']) {
    const block = [`subgraph ${name}["w"]`, 'a["w"]', 'end'];
    assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, block[0])}: ${takenSaid(name)}`], name);
    assert.deepEqual(problemsOf(...declaring(name, 'b'), `${name} --> b`), [], name);
  }
  assert.deepEqual(problemsOf('subgraph prototype', 'subgraph 1constructor', 'a["w"]', 'end', 'end'), []);
});

// Every place a flowchart writes words in, by the lines around `words` and which of them has them; between quotes in the first group.
const QUOTED_IN = [
  (words) => [[`a["${words}"]`], 0], (words) => [[`a{"${words}"}`], 0], (words) => [[`a[("${words}")]`], 0], (words) => [[`subgraph g["${words}"]`, 'a["w"]', 'end'], 0],
  (words) => [[...declaring('a', 'b'), `a -->|"${words}"| b`], 2], (words) => [[...declaring('a', 'b'), `a -- "${words}" --> b`], 2],
];
const UNQUOTED_IN = [
  (words) => [[`a[${words}]`], 0], (words) => [[`subgraph g[${words}]`, 'a["w"]', 'end'], 0],
  (words) => [[...declaring('a', 'b'), `a -->|${words}| b`], 2], (words) => [[...declaring('a', 'b'), `a -- ${words} --> b`], 2],
];
const IN_SHAPE = (words) => [[`a@{ shape: cyl, label: "${words}" }`], 0];

/** That `words`, in each of the places `writtenIn`, are refused with `said` and nothing else; with no `said`, that they are read. */
function assertWordsSaid(writtenIn, words, said) {
  for (const write of writtenIn) {
    const [block, index] = write(words);
    assert.deepEqual(problemsOf(...block), said === undefined ? [] : [`line ${lineOf(block, block[index])}: ${said}`], block[index]);
  }
}

test('words Mermaid shows other than as they are written are refused wherever a flowchart writes them', () => {
  const everywhere = [...QUOTED_IN, ...UNQUOTED_IN, IN_SHAPE];
  assertWordsSaid(everywhere, 'x &amp; y', 'Mermaid reads "&amp;" as one character, where holo would write its signs: write the character itself, or, to show the signs, a space after "&"');
  assertWordsSaid(everywhere, 'a <b', 'Mermaid reads "<b" as the start of a tag, and does not show it: write a space after "<"');
  assertWordsSaid(everywhere, 'fa:fa-car x', 'Mermaid draws "fa:fa-car" as an icon, which holo does not have: write the words without it');
  assertWordsSaid([...QUOTED_IN, ...UNQUOTED_IN], 'x\\ny', 'Mermaid breaks the line at "\\n": write <br> for a new line, or the words without it');
  assertWordsSaid([...QUOTED_IN, IN_SHAPE], 'x %%{y}', 'Mermaid reads "%%{" as the start of a directive, and does not show it: write a space after "%%"');
  for (const words of ['a & b', 'a < b', 'x<br>y', 'x `y`', '100%%', '< nome>.holo.md']) assertWordsSaid(everywhere, words);
  assertWordsSaid([...QUOTED_IN, IN_SHAPE], 'x %% {y}');
  assertWordsSaid([(words) => [[`a["x<br><sub>${words}</sub>"]`], 0]], '&lt;', 'Mermaid reads "&lt;" as one character, where holo would write its signs: write "<" with a space after it, or, to show the signs, a space after "&"');
});

test('words that start with a backtick are refused between quotes, where Mermaid reads Markdown, and read with none', () => {
  for (const words of ['`**x**`', '`x']) {
    assertWordsSaid(QUOTED_IN, words, 'Mermaid reads words between quotes that start with "`" as Markdown, and does not show its signs: write them without that "`"');
    assertWordsSaid(UNQUOTED_IN, words);
  }
  assertWordsSaid(QUOTED_IN, '**x**');
});

test('words that start with "~~~" and have no quotes are refused, where Mermaid reads a link, and read between quotes or in line', () => {
  const inPlace = (write) => [(words) => [[...declaring('b', 'c'), ...write(words)], 2]];
  const places = [(words) => [`a[${words}]`], (words) => [`a{${words}}`], (words) => [`subgraph g[${words}]`, 'end'], (words) => [`b -->|${words}| c`]];
  for (const write of places) {
    for (const [words, link] of [['~~~', '~~~'], ['~~~~ x', '~~~~'], [' ~~~', '~~~']]) {
      assertWordsSaid(inPlace(write), words, `Mermaid reads "${link}" at the start of words with no quotes as a link: write them as "${write === places.at(-1) ? words.trim() : words}"`);
    }
    for (const words of ['"~~~"', '~~', 'x ~~~ y']) assertWordsSaid(inPlace(write), words);
  }
  assertWordsSaid(inPlace((words) => [`b -- ${words} --> c`]), '~~~');
});

test('between the quotes of @{ … }, empty words, a "\\" and the signs of Markdown are refused in every shape', () => {
  for (const shape of ['cyl', 'diam', 'doc', 'person', 'text']) {
    const inShape = [(words) => [[`a@{ shape: ${shape}, label: "${words}" }`], 0]];
    assertWordsSaid(inShape, '', `Mermaid writes "a", the name of the thing, in place of empty words: write its words, or label: " " for none`);
    assertWordsSaid(inShape, 'C:\\dir', 'Mermaid reads "\\" in the label of @{ … } as the start of a code: write <br> for a new line, or the words without it');
    assertWordsSaid(inShape, '__init__', 'Mermaid reads "_" around words as Markdown, and does not show it: write the words without it');
    assertWordsSaid(inShape, '`x`', 'Mermaid reads words that stand all between two "`" as Markdown, and does not show the "`": write the words without them');
  }
  assertWordsSaid([IN_SHAPE], ' ');
  assertWordsSaid([IN_SHAPE], 'a_b * c');
  assertWordsSaid([IN_SHAPE], 'src/**/*.mjs');
});

test('a thing that is refused is declared all the same: what names it is not refused for it', () => {
  const named = ['b["w"]', 'a --> b', 'b --> a', 'a -.-> b', 'class a slot', 'style a fill:#fff'];
  for (const thing of ['a["`npm test`"]', 'a["x &amp; y"]', 'a[x (y)]', 'a[""]', 'a ["x"]', 'a((x))', 'a@{ shape: cyl, label: "**x**" }', 'a["x"]:::clock b', 'a["x" y]']) {
    assert.deepEqual(problemsOf(thing, ...named).length, 1, thing);
    assert.deepEqual(problemsOf('subgraph g', thing, 'end', ...named).length, 1, `${thing} in a subgraph`);
  }
  assert.deepEqual(problemsOf('a["`x`"]', 'a["y"]', ...named).length, 1);
});

test('a corner word in the label of an arrow, which holo would not draw, is refused', () => {
  for (const written of ['a -->|"x<br><sub>y</sub>"| b', 'a -- <sub>y</sub> --> b', 'a -->|"x<br><small>y</small>"| b', 'a -- <small>y</small> --> b']) {
    assertRefused(declaring('a', 'b'), written, 'the label of an arrow has no corner word: write it without <sub> or <small>');
  }
});

test('the words a refusal says to write between quotes are read there', () => {
  assertRefused([], 'a@{ shape: phone, label: "`x`" }', 'holo does not read the shape "phone" in "a@{ shape: phone, label: "`x`" }": write a["x"]:::phone');
  const [emptyShape, ...others] = problemsOf('a@{ shape: circle, label: "" }');
  assert.deepEqual(others, []);
  assert.ok(emptyShape.endsWith('write a[" "]:::circle'), emptyShape);
  assertRefused([], 'a[`f(x)`]', 'Mermaid does not read "(" in words with no quotes: write them as "f(x)"');
  assertRefused(declaring('a', 'b'), 'a -- `x -- y` --> b', 'Mermaid does not read "--" in the words of a "-->" link: write them as "x -- y"');
  assertRefused(declaring('a', 'b'), 'a -->|`x` "y"| b', 'Mermaid does not read quotes inside words with none around them: write them as "x \'y\'"');
});

test('a link holo does not have is refused as such also when it is stuck to a name o or x, and a name stuck on both sides is written apart from both', () => {
  const declared = declaring('a', 'b', 'o', 'x', 'xb');
  for (const [written, link] of [['o===b', '==='], ['o---->b', '---->'], ['x-.-b', '-.-'], ['o--o b', '--o'], ['a ----x', '----x']]) assertRefused(declared, written, problemOfUnreadLink(link));
  assertRefused(declared, 'o---xb', 'Mermaid reads "---x" as one link, not "---" and a name: write o --- xb');
  assert.deepEqual(problemsOf(...declared, 'o --- xb'), []);
});

test('a label between quotes closed by a link that its opening does not have is refused with what closes it, and that is read', () => {
  const declared = declaring('a', 'b');
  for (const [written, opening, sign] of [['a <-- "l" --- b', '<--', '---'], ['a <-- "l" --x b', '<--', '--x'], ['a -- "l" <--> b', '--', '<-->'], ['a -. "l" -.-> b', '-.', '-.->']]) {
    const close = opening === '-.' ? '.->' : '-->';
    assertRefused(declared, written, `holo does not read "${sign}" after a label that "${opening}" opens: write "${close}" there`);
    assert.deepEqual(problemsOf(...declared, written.replace(sign, close)), []);
  }
});
