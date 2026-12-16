import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positionsMarkup, readPositions } from './positions.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { Refusal } from './refusals.mjs';

const textOf = (...block) => readHoloText(`Says: one row\n\nSources:\n- db/schema.sql:42\n\n\`\`\`mermaid\nflowchart TB\n${block.join('\n')}\n\`\`\`\n`).blocks[0].diagram;
const svgWith = (metadata) => `<svg xmlns="http://www.w3.org/2000/svg"><metadata>${metadata}</metadata><rect/></svg>`;

test('every thing of the text is written with its name, kind and box, height included, a legend with its entries', () => {
  const text = textOf('subgraph F["kitchen"]', 'A["MySQL row"]', 'S["to do"]:::slot', 'end', 'you["the cashier"]:::persona', 'k["plum: the store"]:::legend', 'A --> you');
  const places = placeThings(text);
  const read = readPositions(svgWith(positionsMarkup(places, text.things)), 'topic.svg');
  const box = (name) => { const { x, y, width, height } = places.boxes.get(name); return { x, y, width, height }; };
  assert.deepEqual(read.boxes, new Map([
    ['F', { kind: 'fence', ...box('F') }], ['A', { kind: 'card', ...box('A') }], ['S', { kind: 'slot', ...box('S') }],
    ['you', { kind: 'person', ...box('you') }],
  ]));
  assert.deepEqual(read.legends, places.legends.map(({ x, y }) => ({ names: ['k'], x, y })));
});

test('an SVG without positions, of another version, or with a line that does not read is refused, saying why, line by line', () => {
  const refused = (svg, expected) => assert.throws(() => readPositions(svg, 'topic.svg'), (error) => error instanceof Refusal && expected.test(error.message));
  refused('<svg><rect/></svg>', /holo did not draw over topic\.svg, .*\n- it carries no positions: draw\.mjs did not draw it/);
  refused(svgWith('<holo-places version="2">\n</holo-places>'), /- its positions are of version "2", draw\.mjs reads version 1/);
  refused(svgWith('<holo-places version="1">\n{"name":"A","kind":"card","x":1,"y":2,"width":3}\n{"name":"B","kind":"card","x":1\n{"name":"F","kind":"fence","x":1,"y":2,"width":3}\n</holo-places>'),
    /- line 2 of the positions: it is not JSON .*\n- line 3 of the positions: it needs "x", "y", "width" and "height" as numbers\nmove it away/);
  refused(svgWith('<holo-places version="1">\n{"name":"A","kind":"card","x":1,"y":2,"width":3,"height":"tall"}\n</holo-places>'),
    /- line 1 of the positions: it needs "x", "y", "width" and "height" as numbers\nmove it away/);
});

test('a thing without its height is not a drawing of draw.mjs: the SVG is refused, naming the line', () => {
  assert.throws(() => readPositions(svgWith('<holo-places version="1">\n{"name":"A","kind":"card","x":1,"y":2,"width":3}\n</holo-places>'), 'topic.svg'),
    (error) => error instanceof Refusal && /- line 1 of the positions: it needs "x", "y", "width" and "height" as numbers\nmove it away/.test(error.message));
});

test('the bends of an arrow are written with the things it joins and its label, only for an arrow that has them, and read back by those names', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B', 'B --> A', 'A --> B');
  const bent = { ...text.arrows[0], bends: [[300, 40], [300, 90.5]] };
  const arrows = [bent, { ...text.arrows[1], bends: [] }, text.arrows[2]];
  const markup = positionsMarkup(placeThings(text), text.things, arrows);
  assert.equal(markup.split('\n').filter((line) => line.includes('"kind":"arrow"')).join('\n'), '{"kind":"arrow","from":"A","to":"B","label":"becomes","bends":[[300,40],[300,90.5]]}');
  const read = readPositions(svgWith(markup), 'topic.svg');
  assert.deepEqual(read.arrows, [{ from: 'A', to: 'B', label: 'becomes', bends: [[300, 40], [300, 90.5]] }]);
  assert.deepEqual([...read.boxes.keys()], ['A', 'B']);
});

test('an arrow with bends is written with its label, also the only one between two things', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B');
  const markup = positionsMarkup(placeThings(text), text.things, [{ ...text.arrows[0], bends: [[300, 40]] }]);
  assert.equal(markup.split('\n').filter((line) => line.includes('"kind":"arrow"')).join('\n'), '{"kind":"arrow","from":"A","to":"B","label":"becomes","bends":[[300,40]]}');
});

test('a line of an arrow without its things, or with bends that are not points, is refused, naming the line', () => {
  const refused = (line, expected) => assert.throws(() => readPositions(svgWith(`<holo-places version="1">\n${line}\n</holo-places>`), 'topic.svg'),
    (error) => error instanceof Refusal && expected.test(error.message));
  refused('{"kind":"arrow","from":"A","bends":[[1,2]]}', /- line 1 of the positions: an arrow needs "from" and "to", the things it joins, and its "label" if it has one\nmove it away/);
  refused('{"kind":"arrow","from":"A","to":"B","bends":[[1,"high"]]}', /- line 1 of the positions: it needs "bends", its points, each as \[x, y\] numbers\nmove it away/);
  refused('{"kind":"arrow","from":"A","to":"B","bends":[]}', /- line 1 of the positions: it needs "bends"/);
});

test('what the arrows pass over is written by the things an arrow joins and the thing it passes over, and read back as written', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B');
  const crossings = [{ from: 'A', to: 'B', over: { kind: 'thing', name: 'C' } }];
  const markup = positionsMarkup(placeThings(text), text.things, text.arrows, crossings);
  assert.equal(markup.split('\n').filter((line) => line.includes('"kind":"crossing"')).join('\n'), '{"kind":"crossing","from":"A","to":"B","over":"C"}');
  assert.deepEqual(readPositions(svgWith(markup), 'topic.svg').crossings, crossings);
  assert.deepEqual(readPositions(svgWith(positionsMarkup(placeThings(text), text.things)), 'topic.svg').crossings, []);
});

test('what passes over a label, or a label over another, is not written: it is said each time, never refused', () => {
  const text = textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A -->|reads| B', 'C --> B');
  const over = { kind: 'label', from: 'A', to: 'B', label: 'reads', box: { x: 0, y: 0, width: 30, height: 18 } };
  const crossings = [{ from: 'C', to: 'B', over }, { from: 'C', to: 'B', label: 'writes', over }];
  assert.doesNotMatch(positionsMarkup(placeThings(text), text.things, text.arrows, crossings), /"kind":"crossing"/);
});

test('a line of a crossing without its three names is refused, naming the line', () => {
  assert.throws(() => readPositions(svgWith('<holo-places version="1">\n{"kind":"crossing","from":"A","to":"B"}\n</holo-places>'), 'topic.svg'),
    (error) => error instanceof Refusal && /- line 1 of the positions: a crossing needs "from" and "to", the things the arrow joins, and "over", the thing it passes over\nmove it away/.test(error.message));
});
