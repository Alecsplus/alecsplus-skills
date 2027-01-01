import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnTypes } from './drawers.mjs';
import { drawnPartOf } from './drawn-part.mjs';
import { readHoloText } from './holo-text.mjs';
import { textWith } from './texts-for-tests.mjs';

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

test('the text has a block at least, and each block closes', () => {
  assert.deepEqual(readHoloText('Says: x\n').problems, ['no ```mermaid block: the drawing is written in one']);
  assert.deepEqual(readHoloText('```mermaid\nflowchart TB\nA["x"]\n').problems, ['line 1: the mermaid block has no closing ```']);
});

// A text of the blocks `blocks`, each the lines inside it, with prose between them.
const pageOf = (...blocks) => ['Says: the strada of a ticket', '', 'Sources:', '- SKILL.md:9', '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose between the blocks, not drawn.', ''])].join('\n');

test('every block of the text is read, in its order, with its title, its type and its line; with more blocks its names are its title and the name', () => {
  const { says, sources, blocks, problems } = readHoloText(pageOf(
    ['---', 'title: la strada', '---', 'flowchart TB', 'subgraph F["the forge"]', 'A["ticket"]', 'end', 'B["piece"]', 'A --> B'],
    ['---', 'title: quanto aspetti', '---', 'flowchart TB', 'A["one week"]'],
  ));
  assert.deepEqual(problems, []);
  assert.equal(says, 'the strada of a ticket');
  assert.deepEqual(sources, ['SKILL.md:9']);
  assert.deepEqual(blocks.map(({ title, type, line }) => ({ title, type, line })), [
    { title: 'la strada', type: 'flowchart', line: 6 },
    { title: 'quanto aspetti', type: 'flowchart', line: 20 },
  ]);
  const [{ diagram: strada }, { diagram: wait }] = blocks;
  assert.deepEqual(strada.things.map(({ name, parent }) => [name, parent]), [['la strada.F', null], ['la strada.A', 'la strada.F'], ['la strada.B', null]]);
  assert.deepEqual(strada.arrows.map(({ from, to }) => [from, to]), [['la strada.A', 'la strada.B']]);
  assert.deepEqual(wait.things.map(({ name }) => name), ['quanto aspetti.A']);
});

test('a text that writes a corner word in <small> is told once, however many it has and in however many blocks, to write <sub>', () => {
  const sayingWith = (tag) => {
    const card = (name) => `${name}["x<br><${tag}>every time</${tag}>"]`;
    const { saying, problems } = readHoloText(pageOf(
      ['---', 'title: one', '---', 'flowchart TB', card('a'), card('b')], ['---', 'title: two', '---', 'flowchart TB', card('a')],
      ['---', 'title: three', '---', 'sequenceDiagram', 'participant a as x'],
    ));
    assert.deepEqual(problems, []);
    return saying;
  };
  assert.deepEqual(sayingWith('small'), ['Mermaid 13 shows the signs of <small>…</small>: write the corner word of a card in <sub>…</sub>']);
  assert.deepEqual(sayingWith('sub'), []);
});

test('on a page of more blocks the name of one that Mermaid does not show is said, by what hides it, and the block is read all the same', () => {
  const chart = (opening, ...lines) => [opening, ...lines, 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [1, 2]'];
  const timeline = (...lines) => ['timeline', ...lines, 'a : b'];
  const flowchart = ['flowchart TB', 'A["x"]'];
  const named = (block) => ['---', 'title: la strada', '---', ...block];
  const sayingOf = (...blocks) => {
    const { saying, problems } = readHoloText(pageOf(...blocks));
    assert.deepEqual(problems, []);
    return saying;
  };
  const beside = ['---', 'title: another', '---', ...flowchart];
  const ofChart = 'Mermaid shows only "altro titolo", the title written in the chart, and not "la strada", the name of its block: if the name is enough, take the title of the chart away';
  const ofTimeline = 'Mermaid shows only "altro titolo", the title written in the timeline, and not "la strada", the name of its block: '
    + 'if the name is enough, take the title of the timeline away, though Mermaid 12 does not show the name even then';
  const shown = [chart('xychart-beta'), chart('xychart-beta', 'title "la strada"'), timeline('title la strada'), flowchart, ['sequenceDiagram', 'participant a'], ['stateDiagram-v2', 's1']];
  const unseen = [
    [chart('xychart-beta', 'title "altro titolo"'), ofChart], [chart('xychart', 'title "altro titolo"'), ofChart], [timeline('title altro titolo'), ofTimeline],
    [timeline(), 'Mermaid 12 does not show "la strada", the name of its block, above a timeline; Mermaid 13 does'],
  ];
  for (const [block, said] of unseen) assert.deepEqual([sayingOf(named(block), beside), sayingOf(named(block))], [[said], []], block.join(' / '));
  for (const block of shown) assert.deepEqual(sayingOf(named(block), beside), [], block.join(' / '));
});

test('a line Mermaid takes for one of style is refused in every block, once, and only where it is in the words', () => {
  const inFlowchart = (...lines) => ['flowchart TB', 'a["A"]', 'b["B"]', 'c["C"]', ...lines];
  const inChart = (axis, ...lines) => ['xychart-beta', axis, 'y-axis 0 --> 10', 'bar [1, 2]', ...lines];
  const problemsOf = (block) => readHoloText(pageOf(block)).problems;
  for (const block of [
    ...['d["style x:#a b;"]', 'd[classDef x:#a b;]', 'mystyle["x:#a b;"]', 'a -->|style x:#a b;| b', 'a -->|style| b -->|x:#a b;| c'].map((line) => inFlowchart(line)),
    inChart('x-axis "style x:#a b;" [a, b]'), inChart('x-axis "style" ["x:#a b;", b]'), inChart('x-axis [a, b]', 'title "classDef x:#a b;"'),
    ['flowchart TB', 'subgraph g["style x:#a b;"]', 'a["A"]', 'end'],
    ['stateDiagram-v2', 'state "style x:#a b;" as s'],

    ['timeline', 'title style x:#a b;', 'z : y'], ['timeline', 'mystyle : x:#a b;'],
  ]) {
    const line = 7 + block.findIndex((written) => written.includes('#a b;'));
    const problems = problemsOf(block);
    assert.equal(problems.length, 1, `${block.join(' / ')}: ${problems}`);
    assert.match(problems[0], new RegExp(`^line ${line}: Mermaid reads "(style|classDef).*#a b;" as a line of style, and does not show its last ";": write a space before the "#"$`));
  }
  // Refused for what they are, a line of style and words with a ";", and not as words that look like a line of style.
  for (const [block, said] of [
    [inFlowchart('style a fill:#f00;'), /colours are #rgb or #rrggbb/], [['sequenceDiagram', 'A->>B: style x:#a b;'], /a text holds no ";", "#" or "<"/], [['stateDiagram-v2', 's --> t : style x:#a b;'], /Mermaid ends a statement at ";"/],
  ]) {
    const problems = problemsOf(block);
    assert.equal(problems.length, 1, `${block.join(' / ')}: ${problems}`);
    assert.match(problems[0], said);
  }
  for (const block of [inFlowchart('d["style x: #a b;"]', 'style a fill:#f00'), ['stateDiagram-v2', 'state "x:#a b;" as mystyle']]) assert.deepEqual(problemsOf(block), []);
});

test('with one block a title is read and the names are as written', () => {
  const { blocks: [{ title, diagram }], problems } = readHoloText(pageOf(['---', 'title: la strada', '---', 'flowchart TB', 'A["ticket"]']));
  assert.deepEqual(problems, []);
  assert.equal(title, 'la strada');
  assert.deepEqual(diagram.things.map(({ name }) => name), ['A']);
});

test('the frontmatter gives the title and the subtitle of a block, their words with or without quotes; the subtitle is of what is drawn', () => {
  const block = (...frontmatter) => pageOf(['---', ...frontmatter, '---', 'flowchart TB', 'A["x"]']);
  const read = (markdown) => {
    const { blocks: [{ title, subtitle }], problems } = readHoloText(markdown);
    return [title, subtitle, problems];
  };
  assert.deepEqual(read(block('title: la strada', 'subtitle: how a ticket goes')), ['la strada', 'how a ticket goes', []]);
  assert.deepEqual(read(block('title: "la strada: oggi"', "subtitle: 'l''uno: l''altro'")), ['la strada: oggi', "l'uno: l'altro", []]);
  assert.deepEqual(read(block('title: l\'avvio "vero"', 'subtitle:')), ['l\'avvio "vero"', undefined, []]);
  assert.notEqual(drawnPartOf(block('title: a', 'subtitle: one')), drawnPartOf(block('title: a', 'subtitle: two')));
});

test('a title or a subtitle with ": " and no quotes is refused with its line, saying to quote it, as Mermaid refuses it', () => {
  assert.deepEqual(readHoloText(pageOf(['---', 'title: la strada: oggi', 'subtitle: one: two', '---', 'flowchart TB', 'A["x"]'])).problems, [
    'line 8: Mermaid refuses ": " in a title with no quotes: write title: "la strada: oggi"',
    'line 9: Mermaid refuses ": " in a subtitle with no quotes: write subtitle: "one: two"',
  ]);
});

test('the frontmatter is read for its title and its subtitle only: any other line in it, and a frontmatter that does not close, is a problem with its line', () => {
  assert.deepEqual(readHoloText(pageOf(['---', 'title: la strada', 'config:', '  look: handDrawn', '---', 'flowchart TB', 'A["x"]'])).problems, [
    'line 9: holo does not read "config:" in the frontmatter: it reads the title and the subtitle',
    'line 10: holo does not read "look: handDrawn" in the frontmatter: it reads the title and the subtitle',
  ]);
  assert.deepEqual(readHoloText(pageOf(['---', 'title: la strada', 'flowchart TB', 'A["x"]'])).problems, ['line 7: the frontmatter has no closing "---"']);
});

test('with more blocks each has a title of its own: a missing or a repeated one is a problem on the line of its block', () => {
  assert.deepEqual(readHoloText(pageOf(['flowchart TB', 'A["x"]'], ['---', 'title: b', '---', 'flowchart TB', 'A["y"]'], ['---', 'title: b', '---', 'flowchart TB', 'C["z"]'])).problems, [
    'line 6: a page of more blocks names each by its title, in a frontmatter that opens the block: ---, title: …, ---',
    'line 23: "b" is also the title of the block at line 13: one title, one block',
  ]);
});

test('a block of a type holo does not draw is a problem with its line and its type, also alone; a problem in a block says its words as written', () => {
  assert.deepEqual(readHoloText(pageOf(['gantt', 'title a'])).problems, [`line 7: holo does not draw "gantt": it draws ${drawnTypes.join(', ')}`]);
  assert.deepEqual(readHoloText(pageOf([])).problems, [`line 6: the block is empty: holo draws ${drawnTypes.join(', ')}`]);
  assert.deepEqual(readHoloText(pageOf(['---', 'title: a', '---', 'flowchart TB', 'A["x"]'], ['---', 'title: b', '---', 'flowchart TB', 'B["y"]', 'B --> C'])).problems,
    ['line 22: the arrow names "C", which no thing declares']);
});

test('a text with its zone of holo at the bottom reads as the text without it: the zone is not drawn', () => {
  const text = textWith('A["MySQL row"]', 'B["Mongo document"]', 'A -->|"x --> y"| B');
  const zone = '\n<!-- holo: written by draw.mjs, do not edit\n{"drawn":"0","svg":"0"}\n{"name":"A","kind":"card","x":20,"y":20,"width":185,"height":58}\n-->\n';
  assert.deepEqual(readHoloText(`${text}${zone}`), readHoloText(text));
});
