// The figures a holo text describes: what of a box is read, what a block makes of it, and what is refused with its line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readStrokes } from './figure-strokes.mjs';
import { FIGURES } from './figures.mjs';
import { drawnPartOf } from './drawn-part.mjs';
import { readHoloText } from './holo-text.mjs';

const TILL = ['shape 22,4 78,4 78,34 22,34', 'shape 14,42 86,42 98,72 2,72', 'shape 2,74 98,74 98,96 2,96', 'line 28,52 74,52'];
const boxOf = (name, ...strokes) => [`\`\`\`figure ${name}`, ...strokes, '```', ''];
const blockOf = (...lines) => ['```mermaid', 'flowchart TB', ...lines, '```', ''];
const HEAD = ['Says: a till rings', '', 'Sources:', '- shop/till.ts:1', ''];
const textOf = (...parts) => [...HEAD, ...parts.flat()].join('\n');
// The number of the line `written` in `text`, the first from the line `after`.
const lineIn = (text, written, after = 0) => text.split('\n').indexOf(written, after) + 1;
const problemsOf = (text) => readHoloText(text).problems;
const figuresOf = (text) => {
  const { blocks, problems } = readHoloText(text);
  assert.deepEqual(problems, []);
  return blocks.map(({ diagram: { things } }) => things.map(({ kind, figure }) => [kind, figure]));
};

test('a figure the text describes is drawn by its strokes wherever a block names it, as many times as it does and in more blocks, before or after its box', () => {
  const titled = (title, ...lines) => ['```mermaid', '---', `title: ${title}`, '---', 'flowchart LR', ...lines, '```', ''];
  const text = textOf(titled('day', 'a["the till"]:::till', 'b["another"]', 'class b till'), boxOf('till', ...TILL.slice(0, 2), '', ...TILL.slice(2)), titled('night', 'a["the till"]:::till'));
  const till = ['figure', readStrokes(TILL.join('\n'))];
  assert.deepEqual(figuresOf(text), [[till, till], [till]]);
});

test('a described figure takes its colour from classDef and class only, as any figure', () => {
  const { blocks: [{ diagram: { things: [thing] } }], problems } = readHoloText(textOf(boxOf('till', ...TILL), blockOf('a["the till"]:::till', 'classDef changed fill:#5e2a4b', 'classDef till opacity:0.45', 'class a changed')));
  assert.deepEqual(problems, []);
  assert.deepEqual([thing.kind, thing.style], ['figure', { fill: '#5e2a4b', opacity: 45 }]);
});

test('two figures on one thing are refused with its line, each by its name, whether holo has them or the text describes them', () => {
  const block = ['a["x"]:::till', 'b["x"]:::till', 'c[("x")]:::till', 'class a scale', 'class b clock'];
  const text = textOf(boxOf('till', ...TILL), boxOf('scale', ...TILL), blockOf(...block));
  assert.deepEqual(problemsOf(text), [
    `line ${lineIn(text, block[0])}: "a" is given two kinds of mark: till and scale`,
    `line ${lineIn(text, block[1])}: "b" is given two kinds of mark: till and clock`,
    `line ${lineIn(text, block[2])}: "c" is given two kinds of mark: database and till`,
  ]);
});

test('a box with no name, with a name that cannot be written after :::, with no strokes or not closed is refused with its line', () => {
  const refused = (box, problem) => {
    const text = textOf(box, blockOf('a["x"]'));
    assert.deepEqual(problemsOf(text), [`line ${HEAD.length + 1}: ${problem}`], box[0]);
  };
  const named = 'a figure has a name, of letters, digits and "_", to be written after ":::", as in ```figure till';
  refused(['```figure', ...TILL, '```'], named);
  refused(boxOf('the till', ...TILL), named);
  refused(boxOf('till-1', ...TILL), named);
  refused(boxOf('till'), 'the figure "till" has no strokes: each line of its box is one, shape, line, curve or circle');
  refused(['```figure till', ...TILL], 'the box of the figure "till" has no closing ```');
});

test('a box not closed at the end of the text is refused for that alone, and not the thing that names it', () => {
  const text = textOf(blockOf('a["x"]:::till'), ['```figure till', ...TILL]);
  assert.deepEqual(problemsOf(text), [`line ${lineIn(text, '```figure till')}: the box of the figure "till" has no closing \`\`\``]);
});

test('a line that is not one of the four words, or whose points are not enough or do not read, is refused with its line', () => {
  const bad = {
    'blob 1,2': 'holo has no stroke "blob" in "blob 1,2": it has shape, line, curve, circle',
    '%% the drawer': 'holo has no stroke "%%" in "%% the drawer": it has shape, line, curve, circle',
    'shape 1,2 3,4': 'holo does not read "shape 1,2 3,4": shape takes three points at least, each x,y',
    'line 1,2': 'holo does not read "line 1,2": line takes two points at least, each x,y',
    'curve': 'holo does not read "curve": curve takes two points at least, each x,y',
    'line 1,2 3': 'holo does not read "line 1,2 3": line takes two points at least, each x,y',
    'line 1, 2 3, 4': 'holo does not read "line 1, 2 3, 4": line takes two points at least, each x,y',
    'circle 50,50': 'holo does not read "circle 50,50": circle takes its centre, x,y, and its radius, above 0',
    'circle 50,50 0': 'holo does not read "circle 50,50 0": circle takes its centre, x,y, and its radius, above 0',
    'circle 50,50 9 9': 'holo does not read "circle 50,50 9 9": circle takes its centre, x,y, and its radius, above 0',
  };
  const text = textOf(boxOf('till', ...TILL, ...Object.keys(bad)), blockOf('a["x"]:::till'));
  assert.deepEqual(problemsOf(text), Object.entries(bad).map(([line, problem]) => `line ${lineIn(text, line)}: ${problem}`));
});

test('a stroke that goes out of the square is refused with its line, a circle and the swing of a curve too; on its border it is in', () => {
  const out = ['line -1,50 50,50', 'shape 0,0 100.5,0 50,50', 'circle 50,50 51', 'circle 90,50 11', 'curve 0,20 0,80 80,80'];
  const text = textOf(boxOf('till', 'shape 0,0 100,0 100,100 0,100', 'circle 50,50 50', 'curve 0,100 50,100 100,100', ...out), blockOf('a["x"]:::till'));
  assert.deepEqual(problemsOf(text), out.map((line) => `line ${lineIn(text, line)}: "${line}" goes out of the square of a figure, 100 by 100 with its zero at the top left`));
});

test('a figure whose longest side is under 50 is refused with its line, saying how large it is: it would come out smaller than the others', () => {
  const small = textOf(boxOf('till', 'shape 2,2 22,2 22,24 2,24'), blockOf('a["x"]:::till'));
  assert.deepEqual(problemsOf(small), [`line ${lineIn(small, '```figure till')}: the figure "till" is 20 by 22: its longest side is 50 at least, in a square of 100 by 100, or it comes out smaller than the others`]);
  assert.deepEqual(problemsOf(textOf(boxOf('till', 'line 10,10 10,60'), blockOf('a["x"]:::till'))), []);
});

test('two descriptions with one name are refused with both lines', () => {
  const text = textOf(boxOf('till', ...TILL), blockOf('a["x"]:::till'), boxOf('till', ...TILL));
  const first = lineIn(text, '```figure till');
  assert.deepEqual(problemsOf(text), [`line ${lineIn(text, '```figure till', first)}: the figure "till" is described again, after line ${first}: one name, one figure`]);
});

test('a figure cannot take the name of a mark of holo that is no figure', () => {
  for (const name of ['persona', 'claude', 'text', 'legend', 'slot', 'person', 'diam']) {
    const text = textOf(boxOf(name, ...TILL), blockOf('a["x"]'));
    assert.deepEqual(problemsOf(text), [`line ${lineIn(text, `\`\`\`figure ${name}`)}: "${name}" is already a mark of holo, and not a figure: give the figure another name`]);
  }
});

test('a figure cannot take a name Mermaid reads as a word of its own, and only the name is refused, not the thing drawn by it', () => {
  const words = ['graph', 'flowchart', 'subgraph', 'end', 'style', 'linkStyle', 'classDef', 'class', 'click', 'href', 'call', 'interpolate', '_self', '_blank', '_parent', '_top', 'direction', 'mydirection'];
  for (const name of words) {
    const text = textOf(boxOf(name, ...TILL), blockOf(`a["x"]:::${name}`));
    assert.deepEqual(problemsOf(text), [`line ${lineIn(text, `\`\`\`figure ${name}`)}: Mermaid reads "${name}" as a word of its own, and would not read the block that uses it: give the figure another name`]);
  }
  for (const name of ['Graph', 'callback', 'ending', 'directions', 'default']) assert.deepEqual(problemsOf(textOf(boxOf(name, ...TILL), blockOf(`a["x"]:::${name}`))), [], name);
});

test('a described figure no block uses is refused with its line; with another problem in the text only that one is said, which may be the thing that uses it', () => {
  const unused = textOf(boxOf('till', ...TILL), blockOf('a["x"]'));
  assert.deepEqual(problemsOf(unused), [`line ${lineIn(unused, '```figure till')}: no block uses the figure "till": write :::till after a thing, or take its box away`]);
  assert.equal(problemsOf(textOf(boxOf('till', ...TILL), blockOf('a["x"]:::till x'))).length, 1);
});

test('a described figure with the name of one of holo is the one drawn, however that one is written, and the text says so in a line', () => {
  const till = ['figure', readStrokes(TILL.join('\n'))];
  const writings = {
    clock: ['a["x"]:::clock'], documents: ['a["x"]:::documents'], cloud: ['a["x"]:::cloud', 'b@{ shape: cloud, label: "x" }'],
    database: ['a["x"]:::database', 'b[("x")]'], cyl: ['a["x"]:::cyl', 'b[("x")]:::cyl'],
  };
  for (const [name, block] of Object.entries(writings)) {
    const text = textOf(boxOf(name, ...TILL), blockOf(...block));
    assert.deepEqual(figuresOf(text), [block.map(() => till)], name);
    assert.deepEqual(readHoloText(text).saying, [`the figure "${name}" is the one the text describes, not the one holo has`]);
  }
  const ofTheText = textOf(boxOf('till', ...TILL), blockOf('a["x"]:::till', 'b["x"]:::clock'));
  assert.deepEqual(readHoloText(ofTheText).saying, []);
  assert.deepEqual(figuresOf(ofTheText), [[till, ['figure', FIGURES.clock.strokes]]]);
});

test('what is drawn changes with a stroke, a name or the order of the strokes of a figure; a text that describes none has the imprint it had', () => {
  const block = blockOf('a["x"]:::till');
  const text = textOf(boxOf('till', ...TILL), block);
  const changed = [boxOf('till', ...TILL.slice(1)), boxOf('till', TILL[0].replace('4', '5'), ...TILL.slice(1)), boxOf('till', ...[...TILL].reverse()), boxOf('scale', ...TILL)];
  changed.forEach((box) => assert.notEqual(drawnPartOf(textOf(box, block)), drawnPartOf(text), box.join('\n')));
  assert.equal(drawnPartOf(textOf(['Prose.', ''], boxOf('till', ...TILL), ['More.', ''], block)), drawnPartOf(text));
  assert.equal(drawnPartOf(textOf(blockOf('a["x"]'))), '{"says":"a till rings","sources":["shop/till.ts:1"],"blocks":["flowchart TB\\na[\\"x\\"]"]}');
});
