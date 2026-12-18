import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawingOf, flowchartDrawer } from './flowchart.mjs';
import { drawText } from './flowchart-page.mjs';
import { drawnLine } from './drawn-line.mjs';
import { holo } from './holo.mjs';
import { CARD_SHAPES } from './card-shapes.mjs';
import { distanceToOutline } from './outlines-for-tests.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { placeAgain } from './place-again.mjs';
import { positionLines, positionsOf, readPositionLines } from './flowchart-positions.mjs';
import { isOverThing } from './refusals.mjs';
import { EVOLVO, textAlong, textOf } from './texts-for-tests.mjs';
import { readZone, withZone } from './zone.mjs';

// The blank pages of a holo text read by `readHoloText`, as draw.mjs gives them to the drawer of its block.
const newPageOf = ({ says, sources }, writtenIn = 'the text topic.holo.md') => () => holo({ says, sources, writtenIn });

function drawn(markdown) {
  const read = readHoloText(markdown);
  assert.deepEqual(read.problems, []);
  const { text, places, crossings, drawing } = drawingOf(read.blocks[0].diagram, undefined, {}, 'topic.excalidraw', newPageOf(read));
  return { text, places, crossings, elements: drawing.elements };
}

const arrowsOf = (elements) => elements.filter(({ type }) => type === 'arrow')
  .map(({ x, y, points }) => ({ start: [x, y], end: [x + points.at(-1)[0], y + points.at(-1)[1]] }));
const textNamed = (elements, content) => elements.find(({ type, text }) => type === 'text' && text === content);

test('the label of an arrow down the column stands beside it; the label of an arrow across stands above it', () => {
  const { elements } = drawn(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A -->|becomes| B', 'C -->|"is read by"| B'));
  const [down, across] = arrowsOf(elements);
  const besideDown = textNamed(elements, 'becomes');
  assert.ok(besideDown.x > down.start[0], 'beside, right of the arrow');
  assert.ok(besideDown.y > down.start[1] && besideDown.y + besideDown.height < down.end[1], 'between its ends');
  const aboveAcross = textNamed(elements, 'is read by');
  assert.ok(aboveAcross.y + aboveAcross.height <= Math.min(across.start[1], across.end[1]), 'above the arrow');
});

test('the line drawn for an arrow that the first drawing bends round a card never passes over its own label', () => {
  const { elements } = drawn(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]',
    'A -->|becomes| B', 'B -->|is copied to| C', 'C -->|invalidates the row| A'));
  const back = elements.find(({ type, points }) => type === 'arrow' && points.at(-1)[1] < 0);
  const line = drawnLine(back.points.map(([x, y]) => [back.x + x, back.y + y]));
  const label = textNamed(elements, 'invalidates the row');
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
  assert.equal(textNamed(elements, 'every time').opacity, 45);
  assert.deepEqual([textNamed(elements, 'the Patatine').fontSize, textNamed(elements, 'the Patatine').strokeColor], [30, '#9a9a9a']);
  assert.equal(textNamed(elements, 'the cashier').strokeColor, '#f4d9a8');
  const [dotted, solid] = elements.filter(({ type }) => type === 'arrow');
  assert.deepEqual([dotted.strokeStyle, solid.strokeStyle, solid.strokeColor], ['dotted', 'solid', '#cc3333']);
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

// The ways to write a thing that is a card of a shape, or one of the plain card, as `(name, words)`.
const SHAPED = [
  (name, words) => `${name}["${words}"]`, (name, words) => `${name}{"${words}"}`, (name, words) => `${name}[("${words}")]`,
  (name, words) => `${name}@{ shape: doc, label: "${words}" }`, (name, words) => `${name}@{ shape: cloud, label: "${words}" }`, (name, words) => `${name}{${words}}`,
];

// Texts of every shape holo reads, made from a seed so a failure can be drawn again; with `shapes`, a card with no mark and no corner word is
// as often one of a shape; the block goes along `direction`.
function generatedText(seed, { shapes = false, direction = 'TB' } = {}) {
  let state = seed;
  const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const words = ['MySQL row', 'two Mongo documents', 'shop init', 'the cashier', 'one more, by itself', 'kitchen', 'a long sentence about the night shift'];
  const kinds = ['', '', '', ':::persona', ':::claude', ':::text', ':::slot'];
  const lines = [];
  const names = [];
  const fill = (depth) => {
    for (let count = 1 + Math.floor(random() * 4); count > 0; count -= 1) {
      const name = `n${names.length}`;
      if (depth < 3 && random() < 0.25) {
        lines.push(`subgraph ${name}["${pick(words)}"]`);
        names.push(name);
        fill(depth + 1);
        lines.push('end');
      } else {
        const corner = random() < 0.2 ? '<br><small>every time</small>' : '';
        const kind = pick(kinds);
        const shape = shapes && kind === '' && corner === '' ? pick(SHAPED) : undefined;
        lines.push(shape ? shape(name, pick(words)) : `${name}["${pick(words)}${kind === '' ? corner : ''}"]${kind}`);
        names.push(name);
      }
    }
  };
  fill(0);
  if (random() < 0.3) lines.splice(random() < 0.5 ? 0 : lines.length, 0, 'key["plum: the store"]:::legend'); // a legend belongs to the drawing, not to a fence
  for (let count = Math.floor(random() * 2 * names.length); count > 0; count -= 1) {
    const [from, to] = [pick(names), pick(names)];
    if (from !== to) lines.push(`${from} ${pick(['-->', '-.->'])}${random() < 0.3 ? `|${pick(words)}|` : ''} ${to}`);
  }
  return textAlong(direction, ...lines);
}

const apart = (one, other) => one.x + one.width <= other.x || other.x + other.width <= one.x
  || one.y + one.height <= other.y || other.y + other.height <= one.y;
const holds = (outer, inner) => inner.x >= outer.x && inner.y >= outer.y
  && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;

// How many of the 1000 generated texts have, at the first drawing, an arrow passing over a thing no detour took it around:
// 244 before the first drawing turned arrows around things; 66 before the caption of a person and of Claude was part of its figure, so
// an arrow over a caption alone was not said: the measure that says it, on the drawings the piece before made, gives 131. The rise
// from 66 to 81 is the measure's, which is stricter; the detours that now go round captions are what bring 131 down to 81.
const CROSSED_AT_MOST = 81;
// How many have a label over another, over a thing or across the border of a fence, or an arrow over a label, that
// neither its other side nor a detour took away: 147 with labels only on their free side, before the first drawing
// turned arrows around them; 107 before a label with no free place by the middle of its arrow went on along it; 71 when
// a label over a thing or across the border of a fence was not said; 134 before a label with no free place went under a
// line rather than over a name, 138 after, at the cost of 10 fewer names covered.
const LABELS_CROSSED_AT_MOST = 138;
// How many have the name of a fence under the line of an arrow or under a label: 210 with a line over one and 51 with a
// label over one before the page saw the names; 103 before a label with no free place went under a line rather than over one;
// 93 before the caption of a person and of Claude was part of its figure. The measure of the caption does not change this number
// (the drawings the piece before made have 93 with it); the 99 comes from the detours, which go round captions and so pass over
// the names of fences.
const NAMES_CROSSED_AT_MOST = 99;

// What the 1000 first drawings of the texts `textOf(seed)` have: each passes every measure (`drawn` is refused otherwise), and each fence
// holds its own things and no other; how many have an arrow over a thing, a label covered, the name of a fence covered.
function firstDrawingsOf(textOfSeed) {
  const counts = { crossed: 0, labelsCrossed: 0, namesCrossed: 0 };
  for (let seed = 1; seed <= 1000; seed += 1) {
    const { text, places: { boxes }, crossings } = drawn(textOfSeed(seed));
    const overName = ({ over }) => over.kind === 'fence name';
    counts.crossed += crossings.some(isOverThing) ? 1 : 0;
    counts.labelsCrossed += crossings.some((crossing) => !isOverThing(crossing) && !overName(crossing)) ? 1 : 0;
    counts.namesCrossed += crossings.some(overName) ? 1 : 0;
    const parentOf = new Map(text.things.map(({ name, parent }) => [name, parent]));
    const under = (name, fence) => parentOf.get(name) === fence || (parentOf.get(name) !== null && parentOf.get(name) !== undefined && under(parentOf.get(name), fence));
    const placed = text.things.filter(({ kind }) => kind !== 'legend');
    for (const fence of placed.filter(({ kind }) => kind === 'fence')) {
      for (const thing of placed.filter(({ name }) => name !== fence.name && !under(fence.name, name))) {
        const [outer, inner] = [boxes.get(fence.name), boxes.get(thing.name)];
        assert.ok(under(thing.name, fence.name) ? holds(outer, inner) : apart(outer, inner), `seed ${seed}: ${fence.name} and ${thing.name}`);
      }
    }
  }
  return counts;
}

test('the drawing of a valid text passes every measure at the first go, what its arrows pass over included, and each fence holds its own things and no other; few have an arrow passing over a thing, few a label covered, few the name of a fence', () => {
  const { crossed, labelsCrossed, namesCrossed } = firstDrawingsOf(generatedText);
  assert.ok(crossed <= CROSSED_AT_MOST, `${crossed} first drawings have an arrow passing over a thing`);
  assert.ok(labelsCrossed <= LABELS_CROSSED_AT_MOST, `${labelsCrossed} first drawings have a label covered`);
  assert.ok(namesCrossed <= NAMES_CROSSED_AT_MOST, `${namesCrossed} first drawings have the name of a fence covered`);
});

// The same, for 1000 texts in which a card with no mark and no corner word is as often one of a shape (a diamond, a cylinder, a document, a
// cloud) as a plain card: 91 have an arrow passing over a thing, 142 a label covered, 104 the name of a fence covered, against the 81, 138 and 99 of the
// texts with plain cards only, since a shape is taller than a card. The drawings the piece before made have 128 and 99 with the measure
// of the caption: the arrows went from 128 to 91 by the detours, the names from 99 to 104 for the reason of the plain ones.
const CROSSED_WITH_SHAPES_AT_MOST = 91;
const LABELS_WITH_SHAPES_AT_MOST = 142;
const NAMES_WITH_SHAPES_AT_MOST = 104;

test('the drawing of a valid text with cards of every shape passes every measure at the first go, as the plain ones do, and crosses no more than they do', () => {
  const { crossed, labelsCrossed, namesCrossed } = firstDrawingsOf((seed) => generatedText(seed, { shapes: true }));
  assert.ok(crossed <= CROSSED_WITH_SHAPES_AT_MOST, `${crossed} first drawings have an arrow passing over a thing`);
  assert.ok(labelsCrossed <= LABELS_WITH_SHAPES_AT_MOST, `${labelsCrossed} first drawings have a label covered`);
  assert.ok(namesCrossed <= NAMES_WITH_SHAPES_AT_MOST, `${namesCrossed} first drawings have the name of a fence covered`);
});

// The same 1000 texts along each other direction, how many have an arrow passing over a thing, a label covered, the name
// of a fence covered, as measured when the first drawing first laid them out along it: sideways, fewer of each than down.
// LR was 58, 153 and 76, RL 59, 156 and 62, before the label of an arrow from what stands beside the column had its room along it.
// Before the caption of a person and of Claude was part of its figure they were, BT: 66, 137 and 90, LR: 56, 139 and 71, RL: 51, 128 and 51.
// The arrows over a thing rose with the measure of the caption (the drawings the piece before made have 120, 90 and 96 with it, the
// detours that go round captions bring them to 76, 67 and 60); the names rose, 90 to 96, 71 to 76 and 51 to 53, and the labels by 1 or 2,
// because those detours go round captions and pass over the names of fences, not because of the measure.
const ALONG_AT_MOST = { BT: [76, 139, 96], LR: [67, 140, 76], RL: [60, 128, 53] };

test('the drawing of a valid text along BT, LR or RL passes every measure at the first go, as top to bottom does, and crosses about as much', () => {
  for (const [direction, [crossedAtMost, labelsAtMost, namesAtMost]] of Object.entries(ALONG_AT_MOST)) {
    const { crossed, labelsCrossed, namesCrossed } = firstDrawingsOf((seed) => generatedText(seed, { direction }));
    assert.ok(crossed <= crossedAtMost, `${direction}: ${crossed} first drawings have an arrow passing over a thing`);
    assert.ok(labelsCrossed <= labelsAtMost, `${direction}: ${labelsCrossed} first drawings have a label covered`);
    assert.ok(namesCrossed <= namesAtMost, `${direction}: ${namesCrossed} first drawings have the name of a fence covered`);
  }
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

// The positions `positions`, as the flowchart reads them back after draw.mjs wrote their lines in the zone of holo.
function savedAndReadBack(saved) {
  const { positions, problems } = readPositionLines(readZone(withZone('', '<svg/>', positionLines(saved)), 'topic.holo.md').zone.lines.map(({ line }) => line));
  assert.deepEqual(problems, []);
  return positions;
}

test('a text drawn again from the positions its SVG carries gives back the first drawing: no thing loses its place', () => {
  for (const shapes of [false, true]) {
    for (let seed = 1; seed <= 1000; seed += 1) {
      const text = readHoloText(generatedText(seed, { shapes })).blocks[0].diagram;
      const first = placeThings(text);
      const carried = savedAndReadBack(positionsOf(first, text.things));
      const again = placeAgain(text, carried);
      assert.deepEqual(again.news, [], `seed ${seed}, shapes ${shapes}`);
      assert.deepEqual(again.places, first, `seed ${seed}, shapes ${shapes}`);
    }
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

// The text with one card more, tied by an arrow to its first card, which takes one line more.
function grownText(markdown) {
  const [, card, words] = /^(\w+)\["([^"]*)"\]$/m.exec(markdown) ?? [];
  const more = card === undefined ? markdown : markdown.replace(`${card}["${words}"]`, `${card}["${words}<br>one line more"]`)
    .replace(/\n```\n$/, `\nadded["one card more"]\n${card} --> added\n\`\`\`\n`);
  return more;
}

// The text with one arrow more, from its first card to its last, two things it had already.
function rewiredText(markdown) {
  const cards = [...markdown.matchAll(/^(\w+)\["/gm)].map(([, card]) => card).filter((card) => card !== 'key');
  return cards.length < 2 ? markdown : markdown.replace(/\n```\n$/, `\n${cards[0]} -->|one arrow more| ${cards.at(-1)}\n\`\`\`\n`);
}

test('a text drawn again with a card more and a line more in a card, or with an arrow more between things it had, is never refused: what its arrows pass over anew is said', () => {
  for (let seed = 1; seed <= 1000; seed += 1) {
    const markdown = generatedText(seed);
    const first = drawn(markdown);
    const carried = savedAndReadBack(positionsOf(first.places, first.text.things, first.text.arrows, first.crossings));
    for (const changed of [grownText, rewiredText]) {
      const read = readHoloText(changed(markdown));
      assert.doesNotThrow(() => drawingOf(read.blocks[0].diagram, carried, {}, 'topic.svg', newPageOf(read)), `seed ${seed}, ${changed.name}`);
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
  const downLabel = textNamed(down, 'becomes');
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

// A thing moved by hand takes what it holds along, the bends of the arrows between what it holds too (place-again.mjs, moveThing).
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

test('a fence moved by hand takes along the bends of the arrows with both ends in it, at any depth; an arrow with one end in it keeps its bends', () => {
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
  const hands = { moves: [{ name: 'k', x: 20, y: 400, size: [] }], bends: [{ from: 'A', to: 'B', label: undefined, points: [[520, 60]] }] };
  const placed = flowchartDrawer.place(diagram, { hands, newPage });
  assert.ok(placed.box.x + placed.box.width === 520 && placed.box.y + placed.box.height > 400 + 26, JSON.stringify(placed.box));
});

test('a text with a diamond, a cylinder, a document and a cloud draws each as its shape, with the arrows ending on their outlines and the plain cards as before', () => {
  const { elements, places } = drawn(textOf(
    'ask{"go on?"}', 'base[("the store")]', 'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'plain["a card"]',
    'ask -->|yes| base', 'base --> paper', 'paper --> sky', 'sky --> plain',
  ));
  assert.equal(elements.filter(({ type }) => type === 'line').length, 5, 'four bodies and the rim of the cylinder');
  assert.equal(elements.filter(({ type }) => type === 'rectangle').length, 1, 'the plain card');
  const outline = (name) => {
    const { x, y } = places.boxes.get(name);
    const shape = { ask: 'diamond', base: 'cylinder', paper: 'document', sky: 'cloud' }[name];
    return CARD_SHAPES[shape].outline(places.boxes.get(name).width, places.boxes.get(name).height).map(([across, down]) => [x + across, y + down]);
  };
  for (const [index, [from, to]] of [['ask', 'base'], ['base', 'paper'], ['paper', 'sky']].entries()) {
    const { start, end } = arrowsOf(elements)[index];
    assert.ok(distanceToOutline(outline(from), start) < 2, `${from}: the arrow leaves ${start}`);
    assert.ok(distanceToOutline(outline(to), end) < 2, `${to}: the arrow arrives ${end}`);
  }
});
