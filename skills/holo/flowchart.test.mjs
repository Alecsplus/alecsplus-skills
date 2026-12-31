import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawingOf, flowchartDrawer } from './flowchart.mjs';
import { drawText } from './flowchart-page.mjs';
import { drawnLine } from './drawn-line.mjs';

import { FIGURES } from './figures.mjs';
import { distanceToOutline } from './outlines-for-tests.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { ORIGIN, partsAt } from './thing-room.mjs';
import { placeAgain } from './place-again.mjs';
import { positionsOf } from './flowchart-positions.mjs';
import { isOverThing } from './crossings.mjs';
import { EVOLVO, textAlong, textOf } from './texts-for-tests.mjs';
import { apart, drawn, holds, newPageOf, pagesDrawnBy, savedAndReadBack } from './drawings-for-tests.mjs';
import { wordNamed } from './pages-for-tests.mjs';


const arrowsOf = (elements) => elements.filter(({ type }) => type === 'arrow')
  .map(({ x, y, points }) => ({ start: [x, y], end: [x + points.at(-1)[0], y + points.at(-1)[1]] }));


test('the label of an arrow down the column stands beside it; the label of an arrow across stands above it', () => {
  const { elements } = drawn(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A -->|becomes| B', 'C -->|"is read by"| B'));
  const [down, across] = arrowsOf(elements);
  const besideDown = wordNamed({ elements }, 'becomes');
  assert.ok(besideDown.x > down.start[0], 'beside, right of the arrow');
  assert.ok(besideDown.y > down.start[1] && besideDown.y + besideDown.height < down.end[1], 'between its ends');
  const aboveAcross = wordNamed({ elements }, 'is read by');
  assert.ok(aboveAcross.y + aboveAcross.height <= Math.min(across.start[1], across.end[1]), 'above the arrow');
});

test('the line drawn for an arrow that the first drawing bends round a card never passes over its own label', () => {
  const { elements } = drawn(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]',
    'A -->|becomes| B', 'B -->|is copied to| C', 'C -->|invalidates the row| A'));
  const back = elements.find(({ type, points }) => type === 'arrow' && points.at(-1)[1] < 0);
  const line = drawnLine(back.points.map(([x, y]) => [back.x + x, back.y + y]));
  const label = wordNamed({ elements }, 'invalidates the row');
  const inside = line.filter(([x, y]) => x > label.x && x < label.x + label.width && y > label.y && y < label.y + label.height);
  assert.deepEqual(inside, []);
});

test('colours, opacity, corner words, sizes and dashes reach the page as the block gives them', () => {
  const { elements } = drawn(textOf(
    'title["the Patatine"]:::text', 'A["MySQL row<br><small>every time</small>"]:::old', 'B["Mongo document"]', 'you["the cashier"]:::persona',
    'A -.-> B', 'you --> A', 'classDef old fill:#5e2a4b,opacity:0.45', 'classDef persona fill:#f4d9a8', 'style title font-size:30px,color:#9a9a9a', 'linkStyle 1 stroke:#cc3333',
  ));
  const card = elements.find(({ type, backgroundColor }) => type === 'rectangle' && backgroundColor === '#5e2a4b');
  assert.equal(card.opacity, 45);
  assert.equal(wordNamed({ elements }, 'every time').opacity, 45);
  assert.deepEqual([wordNamed({ elements }, 'the Patatine').fontSize, wordNamed({ elements }, 'the Patatine').strokeColor], [30, '#9a9a9a']);
  assert.equal(wordNamed({ elements }, 'the cashier').strokeColor, '#f4d9a8');
  const [dotted, solid] = elements.filter(({ type }) => type === 'arrow');
  assert.deepEqual([dotted.strokeStyle, solid.strokeStyle, solid.strokeColor], ['dotted', 'solid', '#cc3333']);
});

test('the label of an arrow is grey, and its arrow is not, when the block gives the arrow no colour; it takes the colour the block gives', () => {
  const { elements } = drawn(textOf('A["ticket"]', 'B["piece"]', 'A -->|becomes| B', 'B -->|goes back to| A', 'linkStyle 1 stroke:#cc3333'));
  const [plain, coloured] = elements.filter(({ type }) => type === 'arrow');
  const colourOf = (words) => wordNamed({ elements }, words).strokeColor;
  assert.deepEqual([colourOf('becomes'), plain.strokeColor], ['#a8b0bc', '#f2f2f2']);

  assert.deepEqual([colourOf('goes back to'), coloured.strokeColor], ['#cc3333', '#cc3333']);
});

test('the four new links reach the page as their heads, their cross and their stroke, each end on the card it joins, the others as they were', () => {
  const { elements } = drawn(textOf(
    'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'D["Queue"]', 'E["Log"]',
    'A --- B', 'B <-->|agree| C', 'C --x|stops here| D', 'D ==> E', 'A --> E',
  ));
  const arrows = elements.filter(({ type }) => type === 'arrow').map(({ strokeWidth, strokeStyle, startArrowhead, endArrowhead }) => [strokeWidth, strokeStyle, startArrowhead, endArrowhead]);
  assert.deepEqual(arrows, [
    [2, 'solid', null, null], [2, 'solid', 'arrow', 'arrow'], [2, 'solid', null, null], [4, 'solid', null, 'arrow'], [2, 'solid', null, 'arrow'],
  ]);
  assert.equal(elements.filter(({ type }) => type === 'line').length, 2);
});

// The block of the holo of holo, where in RL the label of an arrow from a person down to the first thing of the column
// stood out of its fence, on the right of the arrow, behind the head of the column.
const HOLO_OF_HOLO = [
  'subgraph S1["1. quando chiedi una modifica"]', 'subgraph H1["la skill holo"]', 'T1["il testo<br>markdown con un blocco Mermaid"]',
  'D1["il disegno<br>SVG, con le posizioni dentro"]', 'end', 'C1["Claude"]:::claude', 'U1["tu"]:::persona', 'end',
  'subgraph S2["2. quando mi chiedi un lavoro sul progetto"]', 'subgraph H2["la skill holo"]', 'T2["il testo<br>markdown con un blocco Mermaid"]',
  'D2["il disegno<br>SVG, con le posizioni dentro"]', 'end', 'C2["Claude"]:::claude', 'U2["tu"]:::persona', 'P["il progetto"]', 'end',
  'U1 -->|"tu: «sposta questa carta»"| C1', 'C1 --> T1', 'T1 -->|"holo lo disegna, nelle posizioni di prima"| D1', 'D1 -.-> U1',
  'U2 -->|"tu: «correggi questo difetto»"| C2', 'T2 -.-> C2', 'C2 --> P',
];

test('the label of an arrow from what stands beside the column stays inside its fence in every direction: sideways it has its room along the column', () => {
  for (const direction of ['TB', 'BT', 'LR', 'RL']) {
    assert.deepEqual(drawn(textAlong(direction, ...HOLO_OF_HOLO)).crossings, [], direction);
  }
});

test('with positions saved the direction moves nothing: a drawing made along one direction, its text turned to another, is drawn again as it stood', () => {
  const along = (direction) => readHoloText(textAlong(direction, ...EVOLVO)).blocks[0].diagram;
  for (const saved of ['TB', 'BT', 'LR', 'RL']) {
    const first = placeThings(along(saved));
    for (const now of ['TB', 'BT', 'LR', 'RL']) {
      const again = placeAgain(along(now), savedAndReadBack(positionsOf(first, along(now).things)));
      assert.deepEqual([again.news, again.moved, again.places], [[], [], first], `${saved} drawn again as ${now}`);
    }
  }
});

// A thing that changes size when its words change is made room for as a card grown wider is (place-again.mjs, refit).
const drawnAgain = (before, after) => {
  const first = placeThings(readHoloText(textOf(...before)).blocks[0].diagram);
  const carried = savedAndReadBack(positionsOf(first, readHoloText(textOf(...before)).blocks[0].diagram.things));
  const read = readHoloText(textOf(...after));
  const text = read.blocks[0].diagram;
  assert.deepEqual(read.problems, []);
  const again = placeAgain(text, carried);
  const page = drawText(text, again.places, newPageOf(read));
  assert.ok(page.drawingFor('topic.excalidraw').elements.length > 0, 'the drawing passes every measure');
  return { first, again };
};

test('drawn again, a person whose caption grows over what stands beside it is placed as a new thing and the command says it by name', () => {
  const block = (caption) => ['A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', `you["${caption}"]:::persona`, 'A --> B', 'B --> C', 'you --> B'];
  const { again } = drawnAgain(block('cashier'), block('the cashier of the night shift, who closes the shop late'));
  assert.deepEqual(again.moved, [{ name: 'you', where: 'beside B' }]);
});

test('drawn again, a card that takes lines more brings down what is below it in its column by as much as it grew, and its fence grows', () => {
  const block = (words) => ['subgraph F["the store keeps"]', `A["${words}"]`, 'B["Mongo document"]', 'C["shop init"]', 'end', 'A -->|is copied every night into| B', 'B --> C'];
  const { first, again } = drawnAgain(block('MySQL row'), block('MySQL row<br>one<br>two<br>three<br>four'));
  const [before, now] = [first, again.places].map(({ boxes }) => [boxes.get('A'), boxes.get('B'), boxes.get('C'), boxes.get('F')]);
  const grew = now[0].height - before[0].height;
  assert.ok(grew > 0, 'A is taller');
  assert.deepEqual(now.slice(0, 3).map(({ y }) => y), [before[0].y, before[1].y + grew, before[2].y + grew]);
  assert.equal(now[3].y + now[3].height, before[3].y + before[3].height + grew);
  assert.deepEqual([again.news, again.moved], [[], []]);
});


test('the first drawing of evolvo has no label over another and no arrow over a label', () => {
  const { crossings, elements } = drawn(textOf(...EVOLVO));
  assert.deepEqual(crossings.filter((crossing) => !isOverThing(crossing)), []);
  const labels = elements.filter(({ type, fontSize }) => type === 'text' && fontSize === 14);
  const overlapping = labels.flatMap((label, index) => labels.slice(index + 1).filter((other) => !apart(label, other)).map((other) => `${label.text} on ${other.text}`));
  assert.deepEqual(overlapping, []);
});

test('the first drawing of evolvo has no label across the border of a fence', () => {
  const { text, places: { boxes }, elements } = drawn(textOf(...EVOLVO));
  const labels = elements.filter(({ type, fontSize }) => type === 'text' && fontSize === 14);
  const across = text.things.filter(({ kind }) => kind === 'fence').flatMap(({ name }) => labels
    .filter((label) => !apart(label, boxes.get(name)) && !holds(boxes.get(name), label)).map((label) => `${label.text} on ${name}`));
  assert.deepEqual(across, []);
});

test('the label of an arrow with bends stands above its longest stretch, or beside it when that stretch goes down the column', () => {
  const read = readHoloText(textOf('A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B'));
  const text = read.blocks[0].diagram;
  const places = placeThings(text);
  const [a, b] = ['A', 'B'].map((name) => places.boxes.get(name));
  const [aMiddle, bMiddle] = [a, b].map(({ y, height }) => y + height / 2);
  const drawnWith = (bends) => drawText({ ...text, arrows: [{ ...text.arrows[0], bends }] }, places, newPageOf(read)).drawingFor('topic.excalidraw').elements;
  const farRight = Math.max(a.x + a.width, b.x + b.width) + 400;
  const across = drawnWith([[farRight, aMiddle], [farRight, bMiddle]]);
  const { points: first } = across.find(({ type }) => type === 'arrow');
  assert.equal(first.length, 4);
  const [acrossLabel] = across.filter(({ text: content }) => content === 'becomes');
  const stretchAcross = Math.abs(first[1][0] - first[0][0]);
  assert.ok(stretchAcross > Math.abs(first[2][1] - first[1][1]), 'the first stretch is the longest');
  assert.ok(acrossLabel.y + acrossLabel.height <= aMiddle && Math.abs(acrossLabel.x + acrossLabel.width / 2 - (a.x + a.width + stretchAcross / 2)) <= 1, 'above the middle of the first stretch');
  const nearRight = Math.max(a.x + a.width, b.x + b.width) + 40;
  const down = drawnWith([[nearRight, aMiddle], [nearRight, bMiddle]]);
  const downLabel = wordNamed({ elements: down }, 'becomes');
  assert.ok(downLabel.x > nearRight && downLabel.y > aMiddle && downLabel.y + downLabel.height < bMiddle, 'beside the stretch down the column, between its ends');
});

test('a first drawing with a --move turns no arrow around the place a thing was moved away from', () => {
  const read = readHoloText(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A -->|becomes| B', 'B -->|is copied to| C', 'C -->|invalidates the row| A'));
  const { text, places, crossings } = drawingOf(read.blocks[0].diagram, undefined, { moves: [{ name: 'B', x: 600, y: 140, size: [] }] }, 'ring.svg', newPageOf(read, 'the text ring.holo.md'));
  const closing = text.arrows.find(({ from, to }) => from === 'C' && to === 'A');
  assert.equal(places.boxes.get('B').x, 600);
  assert.deepEqual(closing.bends, [], 'C to A goes straight up the column B left');
  assert.deepEqual(crossings, []);
});

test('a first drawing with a --move turns around the thing moved onto the way of an arrow, since a detour frees it', () => {
  const read = readHoloText(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A -->|becomes| B'));
  const { text, crossings } = drawingOf(read.blocks[0].diagram, undefined, { moves: [{ name: 'C', x: 64, y: 82, size: [] }] }, 'ring.svg', newPageOf(read, 'the text ring.holo.md'));
  assert.equal(text.arrows[0].bends.length, 1, 'A to B bends around C');
  assert.deepEqual(crossings, []);
});

test('a first drawing turns an arrow from a thing on the left of the column to one on its right around the thing of the column it passes over', () => {
  const { crossings, text } = drawn(textOf(
    'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'P["the cashier"]:::persona', 'R["Report"]',
    'A --> B', 'B --> C', 'P --> B', 'B --> R', 'P --> R',
  ));
  assert.deepEqual(crossings, []);
  assert.ok(text.arrows.find(({ from, to }) => from === 'P' && to === 'R').bends.length > 0);
});

// A thing moved with --move takes what it holds along, the bends of the arrows between what it holds too (place-again.mjs, moveThing).
const bentWithin = (...lines) => {
  const read = readHoloText(textOf(...lines));
  const { text, places, crossings } = drawingOf(read.blocks[0].diagram, undefined, {}, 'topic.svg', newPageOf(read));
  const bent = text.arrows.map((arrow) => ({ ...arrow, bends: [[400, 60]] }));
  const before = savedAndReadBack(positionsOf(places, text.things, bent, crossings));
  return { read, before, boxes: places.boxes };
};
const movedBy = ({ read, before, boxes }, name, [dx, dy]) => {
  const { x, y } = boxes.get(name);
  return drawingOf(read.blocks[0].diagram, before, { moves: [{ name, x: x + dx, y: y + dy, size: [] }] }, 'topic.svg', newPageOf(read)).text.arrows;
};
const bendsBetween = (arrows, from, to) => arrows.find((arrow) => arrow.from === from && arrow.to === to).bends;

test('a fence moved with --move takes along the bends of the arrows with both ends in it, at any depth; an arrow with one end in it keeps its bends', () => {
  const flat = bentWithin('subgraph F["the store keeps"]', 'A["MySQL row"]', 'B["Mongo document"]', 'end', 'C["Cache"]', 'A --> B', 'C --> A');
  assert.deepEqual(bendsBetween(movedBy(flat, 'F', [280, 280]), 'A', 'B'), [[680, 340]]);
  assert.deepEqual(bendsBetween(movedBy(flat, 'F', [280, 280]), 'C', 'A'), [[400, 60]]);
  const nested = bentWithin('subgraph G["outer"]', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'B["Mongo document"]', 'end', 'end', 'A --> B');
  assert.deepEqual(bendsBetween(movedBy(nested, 'G', [-30, 90]), 'A', 'B'), [[370, 150]]);
  assert.deepEqual(bendsBetween(movedBy(nested, 'A', [0, 10]), 'A', 'B'), [[400, 60]]);
});

test('the box a placed flowchart takes holds its legend and its bends', () => {
  const read = readHoloText(textOf('A["MySQL row"]', 'B["Mongo document"]', 'k["plum: the store"]:::legend', 'q["peach: the shop"]:::legend', 'A --> B'));
  const { diagram } = read.blocks[0];
  const newPage = newPageOf(read);
  const given = { moves: [{ name: 'k', x: 20, y: 400, size: [] }], bends: [{ from: 'A', to: 'B', label: undefined, points: [[520, 60]] }] };
  const placed = flowchartDrawer.place(diagram, { given, newPage });
  assert.ok(placed.box.x + placed.box.width === 520 && placed.box.y + placed.box.height > 400 + 26, JSON.stringify(placed.box));
});

// A text whose first drawing has a label left of its things, so it is carried right.
const carriedRight = textAlong('LR', 'tu["tu"]:::persona', 'A["chiedi"]', 'B["leggi"]', 'k1["blu: lo tiene il fornitore"]:::legend', 'tu -->|scrive una richiesta molto lunga davvero lunghissima| A',
  'A -->|passa la palla a chi legge con calma tutto quanto| B', 'B -->|torna indietro con le domande che restano aperte| tu', 'classDef persona fill:#fde7c8', 'classDef legend fill:#1f4e8c');

test('a first drawing draws its page once, the one that says how much room its labels take; twice when it is carried right', () => {
  const pagesOf = (markdown) => {
    const read = readHoloText(markdown);
    return pagesDrawnBy(read, (newPage) => drawingOf(read.blocks[0].diagram, undefined, {}, 'topic.svg', newPage));
  };
  assert.equal(pagesOf(textOf('A["row"]', 'B["document"]', 'A -->|asks| B', 'B --> A')), 1);
  assert.equal(pagesOf(carriedRight), 2);
});

test('a first drawing carried right because a label stands left of its things still has everything placed by the text: no arrow bent and no thing placed by the command', () => {
  const read = readHoloText(carriedRight);
  const placed = flowchartDrawer.place(read.blocks[0].diagram, { newPage: newPageOf(read) });
  const thingsStart = Math.min(...[...placed.places.boxes.values()].map(({ x }) => x));
  assert.ok(thingsStart > ORIGIN && placed.box.x >= ORIGIN && placed.box.x < ORIGIN + 1, `not carried: the things start at ${thingsStart}, the block at ${placed.box.x}`);
  const { arrows } = placed.text;
  assert.deepEqual(arrows.map((arrow) => placed.bentIn(arrow, arrows)), arrows.map(() => undefined));
  assert.deepEqual([...placed.places.boxes.keys()].map(placed.placedIn), [...placed.places.boxes.keys()].map(() => undefined));
  assert.throws(() => placed.bentIn({ from: 'A', to: 'nobody', bends: [] }, arrows), { name: 'AssertionError', message: /who placed .*"to":"nobody"/ });
});

test('a text with a diamond, a database, a document and a cloud draws each as its shape or its figure, with the arrows ending on what is drawn and the plain cards as before', () => {
  const { elements, places, text } = drawn(textOf(
    'ask{"go on?"}', 'base[("the store")]', 'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'plain["a card"]',
    'ask -->|yes| base', 'base --> paper', 'paper --> sky', 'sky --> plain',
  ));
  const strokes = ['database', 'document', 'cloud'].flatMap((name) => FIGURES[name].strokes);
  assert.equal(elements.filter(({ type }) => type === 'line').length, 1 + strokes.length, 'the diamond and the strokes of the three figures');
  assert.equal(elements.filter(({ type }) => type === 'rectangle').length, 1, 'the plain card');
  // The lines each part of a thing is drawn by: its outline, or the strokes of its figure and then the border of its name.
  const linesOf = (name) => partsAt(text.things.find((thing) => thing.name === name), places.boxes.get(name)).map((part) => part.lines);
  const distanceTo = (lines, point) => Math.min(...lines.map((line) => distanceToOutline(line, point)));
  for (const [index, [from, to]] of [['ask', 'base'], ['base', 'paper'], ['paper', 'sky']].entries()) {
    const { start, end } = arrowsOf(elements)[index];
    assert.ok(distanceTo(linesOf(from).flat(), start) < 2, `${from}: the arrow leaves ${start}, a figure from under its name`);
    assert.ok(distanceTo(linesOf(to)[0], end) < 2, `${to}: the arrow arrives ${end}`);
  }
});

test('an arrow that passes over a thing only because the room for the name of a fence brought it there is said, not refused, also when the room is asked by a --move', () => {
  const read = readHoloText(textOf('subgraph F["the store keeps<br>every night"]', 'A["row"]', 'B["row"]', 'end', 'C["row"]', 'X["row"]', 'Y["row"]', 'X --> Y'));
  const card = (x, y) => ({ kind: 'card', x, y, width: 120, height: 54.5 });
  const before = savedAndReadBack({
    boxes: new Map([['F', { kind: 'fence', x: 20, y: 20, width: 260, height: 220 }], ['A', card(44, 94)], ['B', card(44, 160)], ['C', card(60, 300)], ['X', card(320, 360)], ['Y', card(-200, 360)]]),
    legends: [], arrows: [], crossings: [],
  });
  const { crossings, changes } = drawingOf(read.blocks[0].diagram, before, { moves: [{ name: 'A', x: 44, y: 40, size: [] }] }, 'topic.svg', newPageOf(read));
  assert.deepEqual(crossings.map(({ from, to, over }) => [from, to, over.name]), [['X', 'Y', 'C']]);
  assert.deepEqual(changes.moved.map(({ name }) => name), ['A', 'B', 'C']);
});

const answersOf = ({ text: { things, arrows }, placedIn, bentIn }) => ({ things: things.map(({ name }) => placedIn(name)), arrows: arrows.map((arrow) => bentIn(arrow, arrows)) });

test('the drawing before the names of the fences took room says who placed each thing and bent each arrow as the drawing does', () => {
  const read = readHoloText(textOf('subgraph F["the store keeps<br>every night"]', 'A["row"]', 'B["row"]', 'end', 'C["row"]', 'A --> B', 'C --> A'));
  const card = (x, y) => ({ kind: 'card', x, y, width: 120, height: 54.5 });
  const before = savedAndReadBack({
    boxes: new Map([['F', { kind: 'fence', x: 20, y: 20, width: 400, height: 300 }], ['A', card(44, 60)], ['B', card(44, 200)], ['C', card(600, 60)]]),
    legends: [], arrows: [{ from: 'A', to: 'B', label: undefined, bends: [[300, 150]] }], crossings: [],
  });
  const given = { moves: [{ name: 'C', x: 620, y: 60, size: [] }], bends: [{ from: 'C', to: 'A', label: undefined, points: [[500, 150]] }] };
  const placed = flowchartDrawer.place(read.blocks[0].diagram, { before, given, newPage: newPageOf(read) });
  const [saved, commanded] = answersOf(placed.beforeRoom).arrows;
  assert.equal(saved, undefined);
  assert.match(commanded, /--bend C A /);
  assert.deepEqual(answersOf(placed.beforeRoom), answersOf(placed));
});

test('a thing or an arrow the drawing does not have stops holo by its name, and is not said placed by the command', () => {
  const read = readHoloText(textOf('A["row"]', 'B["row"]', 'A --> B'));
  const placed = flowchartDrawer.place(read.blocks[0].diagram, { newPage: newPageOf(read) });
  assert.throws(() => placed.placedIn('nobody'), { name: 'AssertionError', message: /who placed "nobody"/ });
  assert.throws(() => placed.bentIn({ from: 'B', to: 'nobody', bends: [] }, placed.text.arrows), { name: 'AssertionError', message: /who placed .*"to":"nobody"/ });
});
