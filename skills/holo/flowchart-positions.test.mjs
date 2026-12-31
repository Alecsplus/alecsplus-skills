import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positionLines, positionsOf, readPositionLines } from './flowchart-positions.mjs';
import { readHoloText } from './holo-text.mjs';
import { legendSize } from './holo.mjs';
import { placeThings } from './layout.mjs';
import { lineProblem } from './positions.mjs';
import { readZone, withZone } from './zone.mjs';

const textOf = (...block) => readHoloText(`Says: one row\n\nSources:\n- db/schema.sql:42\n\n\`\`\`mermaid\nflowchart TB\n${block.join('\n')}\n\`\`\`\n`).blocks[0].diagram;
const linesOf = (...placed) => positionLines(positionsOf(...placed));
// The lines as the zone of holo writes them, one line of JSON each.
const written = (lines, kind) => lines.filter((line) => line.kind === kind).map((line) => JSON.stringify(line));
// The lines `lines` saved in the zone of holo and read back from it by the command, then by the flowchart.
function readBack(lines) {
  const { positions, problems } = readPositionLines(readZone(withZone('', '<svg/>', lines)).zone.lines.map(({ line }) => line));
  assert.deepEqual(problems, []);
  return positions;
}
// The problems the flowchart finds in `lines`, one object each, as the command says them: then it reads no position.
function problemsOf(...lines) {
  const { positions, problems } = readPositionLines(lines);
  assert.equal(positions, undefined);
  return problems.map(({ index, problem }) => lineProblem(index + 1, problem));
}

test('every thing of the text is written with its name, kind and box, height included, a legend with its entries, and read back as written', () => {
  const text = textOf('subgraph F["kitchen"]', 'A["MySQL row"]', 'S["to do"]:::slot', 'end', 'you["the cashier"]:::persona', 'k["plum: the store"]:::legend', 'A --> you');
  const places = placeThings(text);
  const read = readBack(linesOf(places, text.things));
  const box = (name) => { const { x, y, width, height } = places.boxes.get(name); return { x, y, width, height }; };
  assert.deepEqual(read.boxes, new Map([
    ['F', { kind: 'fence', ...box('F') }], ['A', { kind: 'card', ...box('A') }], ['S', { kind: 'slot', ...box('S') }],
    ['you', { kind: 'person', ...box('you') }],
  ]));
  assert.deepEqual(read.legends, places.legends.map(({ x, y, items }) => ({ names: ['k'], x, y, width: legendSize(items).width })));
  assert.deepEqual(read, positionsOf(places, text.things));
});

test('a thing without its height, or with a number that is not one, is a problem naming its line', () => {
  assert.deepEqual(problemsOf({ name: 'A', kind: 'card', x: 1, y: 2, width: 3, height: 4 }, { name: 'F', kind: 'fence', x: 1, y: 2, width: 3 }, { name: 'B', kind: 'card', x: 1, y: 2, width: 3, height: 'tall' }), [
    'line 2 of the positions: it needs "x", "y", "width" and "height" as numbers',
    'line 3 of the positions: it needs "x", "y", "width" and "height" as numbers',
  ]);
  assert.deepEqual(problemsOf({ name: 'A', kind: 'cloud', x: 1, y: 2, width: 3, height: 4 }, null, { name: 'M', kind: 'moment', x: 1, y: 2, width: 3, height: 4 }), [
    'line 1 of the positions: it needs a "name" and a "kind" holo draws',
    'line 2 of the positions: it needs a "name" and a "kind" holo draws',
    'line 3 of the positions: it needs a "name" and a "kind" holo draws',
  ]);
});

test('the bends of an arrow are written with the things it joins and its label, only for an arrow that has them, and read back by those names', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B', 'B --> A', 'A --> B');
  const bent = { ...text.arrows[0], bends: [[300, 40], [300, 90.5]] };
  const arrows = [bent, { ...text.arrows[1], bends: [] }, text.arrows[2]];
  const lines = linesOf(placeThings(text), text.things, arrows);
  assert.deepEqual(written(lines, 'arrow'), ['{"kind":"arrow","from":"A","to":"B","label":"becomes","bends":[[300,40],[300,90.5]]}']);
  const read = readBack(lines);
  assert.deepEqual(read.arrows, [{ from: 'A', to: 'B', label: 'becomes', bends: [[300, 40], [300, 90.5]] }]);
  assert.deepEqual([...read.boxes.keys()], ['A', 'B']);
});

test('an arrow with bends is written with its label, also the only one between two things', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B');
  const lines = linesOf(placeThings(text), text.things, [{ ...text.arrows[0], bends: [[300, 40]] }]);
  assert.deepEqual(written(lines, 'arrow'), ['{"kind":"arrow","from":"A","to":"B","label":"becomes","bends":[[300,40]]}']);
});

test('of two arrows with the same things and label the second is written as such, also when it alone has bends, and read back so', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'A --> B', 'A -.-> B');
  const lines = linesOf(placeThings(text), text.things, [text.arrows[0], { ...text.arrows[1], bends: [[300, 40]] }]);
  assert.deepEqual(written(lines, 'arrow'), ['{"kind":"arrow","from":"A","to":"B","nth":2,"bends":[[300,40]]}']);
  assert.deepEqual(readBack(lines).arrows, [{ from: 'A', to: 'B', label: undefined, nth: 2, bends: [[300, 40]] }]);
  assert.deepEqual(problemsOf({ kind: 'arrow', from: 'A', to: 'B', nth: 'last', bends: [[1, 2]] }), ['line 1 of the positions: its "nth" is which it is of the arrows named alike, 2 or more']);
});

test('a line of an arrow without its things, or with bends that are not points, is a problem naming its line', () => {
  assert.deepEqual(problemsOf({ kind: 'arrow', from: 'A', bends: [[1, 2]] }, { kind: 'arrow', from: 'A', to: 'B', bends: [[1, 'high']] }, { kind: 'arrow', from: 'A', to: 'B', bends: [] }), [
    'line 1 of the positions: an arrow needs "from" and "to", the things it joins, and its "label" if it has one',
    'line 2 of the positions: it needs "bends", its points, each as [x, y] numbers',
    'line 3 of the positions: it needs "bends", its points, each as [x, y] numbers',
  ]);
});

test('what the arrows pass over is written by the things an arrow joins and the thing it passes over, and read back as written', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B');
  const crossings = [{ from: 'A', to: 'B', over: { kind: 'thing', name: 'C' } }];
  const lines = linesOf(placeThings(text), text.things, text.arrows, crossings);
  assert.deepEqual(written(lines, 'crossing'), ['{"kind":"crossing","from":"A","to":"B","over":"C"}']);
  assert.deepEqual(readBack(lines).crossings, crossings);
  assert.deepEqual(readBack(linesOf(placeThings(text), text.things)).crossings, []);
});

test('of more arrows between the same things, what each passes over is written with which it is, its nth always, and read back so', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A -->|reads| B', 'A --> B', 'A --> B');
  const over = { kind: 'thing', name: 'C' };
  const crossings = [{ label: 'reads' }, { label: undefined, nth: 2 }].map((which) => ({ from: 'A', to: 'B', which, over }));
  const lines = linesOf(placeThings(text), text.things, text.arrows, crossings);
  assert.deepEqual(written(lines, 'crossing'), [
    '{"kind":"crossing","from":"A","to":"B","which":{"label":"reads","nth":1},"over":"C"}', '{"kind":"crossing","from":"A","to":"B","which":{"nth":2},"over":"C"}',
  ]);
  assert.deepEqual(readBack(lines).crossings.map(({ which }) => which), [{ label: 'reads', nth: 1 }, { nth: 2 }]);
});

test('a line of a crossing whose "which" tells no arrow is a problem naming its line', () => {
  const problem = 'its "which" needs "nth", which it is of the arrows named alike, 1 or more, and their "label" if they have one';
  const unread = [null, {}, { label: 'reads' }, { nth: 0 }, { label: '', nth: 1 }];
  assert.deepEqual(problemsOf(...unread.map((which) => ({ kind: 'crossing', from: 'A', to: 'B', which, over: 'C' }))), unread.map((_, index) => `line ${index + 1} of the positions: ${problem}`));
});

test('what passes over a label, or a label over another, is not written: it is said each time, never refused', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A -->|reads| B', 'C --> B');
  const over = { kind: 'label', from: 'A', to: 'B', label: 'reads', box: { x: 0, y: 0, width: 30, height: 18 } };
  const crossings = [{ from: 'C', to: 'B', over }, { from: 'C', to: 'B', label: 'writes', over }];
  assert.deepEqual(written(linesOf(placeThings(text), text.things, text.arrows, crossings), 'crossing'), []);
});

test('a line of a crossing without its three names is a problem naming its line', () => {
  assert.deepEqual(problemsOf({ kind: 'crossing', from: 'A', to: 'B' }), ['line 1 of the positions: a crossing needs "from" and "to", the things the arrow joins, and "over", the thing it passes over']);
});
