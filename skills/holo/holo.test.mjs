import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnLine } from './drawn-line.mjs';
import { holo, cardWidth } from './holo.mjs';
import { named } from './things-for-tests.mjs';
import { says, sources, assertRefused, assertNotRefused, joins, arrowBetweenAAndB, SHAPES } from './drawn-by-hand-for-tests.mjs';


test('a corner word gets the room it is drawn in, up to 12 px from the right edge', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'Patatine', { color: '#5e2a4b', corner: 'x'.repeat(24), thing: named('A') });
  assertNotRefused(page);
});

test('the corner word of a card is the light tint of its colour, the default one when none is chosen', () => {
  const cornerColorOf = (options) => {
    const page = holo({ says, sources });
    page.card(0, 0, 200, 'Patatine', { corner: 'store', ...options, thing: named('A') });
    return page.drawingFor('topic.excalidraw').elements.find((element) => element.text === 'store').strokeColor;
  };
  assert.equal(cornerColorOf({}), '#aaadb3');
  assert.equal(cornerColorOf({ color: '#5e2a4b' }), '#bfaab7');
});

test('a card, a fence and a legend entry given no colour take the default one of holo', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'Patatine', { thing: named('A') });
  page.fence(0, 100, 300, 200, 'the store keeps', { thing: named('F') });
  page.legend(400, 0, [{ text: 'slate: the store' }]);
  const rectangles = page.drawingFor('topic.excalidraw').elements.filter(({ type }) => type === 'rectangle');
  const coloursOf = ({ strokeColor, backgroundColor }) => [strokeColor, backgroundColor];
  assert.deepEqual(rectangles.map(coloursOf), [
    ['#2b3340', '#2b3340'], ['transparent', '#1f4e8c'], ['#1f4e8c', 'transparent'], ['#2b3340', '#2b3340'],
  ]);
});


test('a segment is drawn as a filled rectangle of the width, height, colour and opacity given, and nothing written on it', () => {
  const page = holo({ says, sources });
  page.segment(10, 20, 42, 14, { color: '#d8d8d8', opacity: 45, thing: named('done') });
  const { elements } = page.drawingFor('topic.excalidraw');
  assert.deepEqual(elements.map(({ type, x, y, width, height, backgroundColor, opacity }) => [type, x, y, width, height, backgroundColor, opacity]), [['rectangle', 10, 20, 42, 14, '#d8d8d8', 45]]);
});



// The elements of the drawing of an arrow between two cards, one above the other, with the `options` the page takes for it.
function elementsOfArrow(options = {}) {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, options);
  return page.drawingFor('topic.excalidraw').elements;
}

test('an arrow with no option is drawn as it always was: solid, 2 px, a head at its end and none at its start', () => {
  const arrow = elementsOfArrow().find(({ type }) => type === 'arrow');
  assert.deepEqual([arrow.strokeStyle, arrow.strokeWidth, arrow.startArrowhead, arrow.endArrowhead], ['solid', 2, null, 'arrow']);
});

test('an arrow takes its stroke (dotted, thick) and what stands at each end (nothing, a head) as the page is told', () => {
  const drawnAs = (options) => {
    const arrow = elementsOfArrow(options).find(({ type }) => type === 'arrow');
    return [arrow.strokeStyle, arrow.strokeWidth, arrow.startArrowhead, arrow.endArrowhead];
  };
  assert.deepEqual(drawnAs({ stroke: 'dotted' }), ['dotted', 2, null, 'arrow']);
  assert.deepEqual(drawnAs({ stroke: 'thick' }), ['solid', 4, null, 'arrow']);
  assert.deepEqual(drawnAs({ start: null, end: null }), ['solid', 2, null, null]);
  assert.deepEqual(drawnAs({ start: 'arrow', end: 'arrow' }), ['solid', 2, 'arrow', 'arrow']);
});

test('a cross at the end of an arrow is two short lines of the colour of the arrow, crossing where the arrow ends, and no head', () => {
  const elements = elementsOfArrow({ end: 'cross', color: '#cc3333' });
  const arrow = elements.find(({ type }) => type === 'arrow');
  const strokes = elements.filter(({ type }) => type === 'line').map(({ x, y, points, strokeColor }) => (
    { colour: strokeColor, from: [x, y], to: [x + points[1][0], y + points[1][1]] }));
  const end = [arrow.x + arrow.points.at(-1)[0], arrow.y + arrow.points.at(-1)[1]];
  assert.equal(arrow.endArrowhead, null);
  assert.deepEqual(strokes.map(({ colour }) => colour), ['#cc3333', '#cc3333']);
  assert.deepEqual(strokes.map(({ from, to }) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]), [end, end]);
  assert.notDeepEqual(strokes[0].to.map((value, axis) => value - strokes[0].from[axis]), strokes[1].to.map((value, axis) => value - strokes[1].from[axis]));
});




test('an arrow that does not say what it joins stops the page, as a fault of holo and no refusal', () => {
  const page = holo({ says, sources });
  assert.throws(() => page.arrows([{ from: [100, 54], to: [100, 300] }]), { name: 'AssertionError', message: /joins/ });
});

test('an arrow with bends is one element through all its points, with its label beside the middle of its longest stretch as drawn when that goes down the page', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'MySQL row', { thing: named('A') });
  page.card(0, 300, 200, 'shop document', { thing: named('B') });
  page.arrows([{ from: [200, 30], to: [200, 330], bends: [[300, 30], [300, 330]], label: 'becomes', joins }]);
  const { elements } = page.drawingFor('topic.excalidraw');
  const arrow = elements.find(({ type }) => type === 'arrow');
  assert.deepEqual([arrow.x, arrow.y, arrow.width, arrow.height, arrow.points], [200, 30, 100, 300, [[0, 0], [100, 0], [100, 300], [0, 300]]]);
  assert.deepEqual(arrow.roundness, { type: 2 });
  const label = elements.find(({ text }) => text === 'becomes');
  const [x, y] = drawnLine([[200, 30], [300, 30], [300, 330], [200, 330]])[1 * 16 + 8];
  assert.equal(label.x, x + 14);
  assert.equal(label.y + label.height / 2, y);
});


test('an arrow with bends that comes back over the card it leaves passes over it, as the page says once drawn and before drawing it', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'MySQL row', { thing: named('A') });
  page.card(400, 0, 200, 'shop document', { thing: named('B') });
  // Out of the bottom of A, round its left, and across it to B.
  const [from, ...bends] = [[100, 54], [100, 120], [-80, 120], [-80, 27]];
  const to = [400, 27];
  assert.equal(page.passesOverThing(joins, [from, ...bends, to]), true);
  page.arrows([{ from, to, bends, joins }]);
  assert.deepEqual(page.crossings().filter(({ label }) => label === undefined), [{ ...joins, over: { kind: 'thing', name: 'A' } }]);
});

test('an arrow with no bends is drawn as a light arc, the curved arrow of Excalidraw: it passes beside the middle of the straight line, by a little on a short one, more on a long one (Alessandro, 14 dic 2026)', () => {
  const arcOf = (from, to) => {
    const page = holo({ says, sources });
    [from, to].forEach(([x, y], index) => page.card(x - 50, y - 10, 100, `end ${index}`, { thing: named(['A', 'B'][index]) }));
    page.arrows([{ from, to, joins }]);
    const arrow = page.drawingFor('topic.excalidraw').elements.find(({ type }) => type === 'arrow');
    const [start, middle, end] = arrow.points.map(([x, y]) => [arrow.x + x, arrow.y + y]);
    const aside = Math.hypot(middle[0] - (from[0] + to[0]) / 2, middle[1] - (from[1] + to[1]) / 2);
    const square = (middle[0] - (from[0] + to[0]) / 2) * (to[0] - from[0]) + (middle[1] - (from[1] + to[1]) / 2) * (to[1] - from[1]);
    return { roundness: arrow.roundness, ends: [start, end], count: arrow.points.length, aside, square, box: [arrow.width, arrow.height] };
  };
  const short = arcOf([0, 0], [100, 0]);
  assert.deepEqual([short.roundness, short.ends, short.count, short.square], [{ type: 2 }, [[0, 0], [100, 0]], 3, 0]);
  assert.ok(short.aside > 0 && short.aside <= 5, `aside ${short.aside}`);
  assert.deepEqual(short.box, [100, short.aside]);
  const long = arcOf([0, 0], [0, 900]);
  assert.ok(long.aside > short.aside && long.aside <= 36, `aside ${long.aside}`);
});

test('Claude is the terracotta burst of twelve rays with its caption on the left, the same as drawn line by line', () => {
  const lineByLine = holo({ says, sources });
  for (let ray = 0; ray < 12; ray += 1) {
    const angle = (ray / 12) * 2 * Math.PI, length = 26 - (ray % 2) * 6;
    lineByLine.line([200 + 7 * Math.cos(angle), 300 + 7 * Math.sin(angle)], [200 + length * Math.cos(angle), 300 + length * Math.sin(angle)], { color: '#d97757', width: 5 });
  }
  lineByLine.text(200 - 26 - 8, 300 - 9, 'Claude', { size: 15, color: '#d97757', align: 'right' });
  const page = holo({ says, sources });
  page.claude(200, 300, 'Claude', { thing: named('A') });
  assert.deepEqual(page.drawingFor('topic.excalidraw').elements, lineByLine.drawingFor('topic.excalidraw').elements);
});




test('a card with a shape is drawn as one closed line filled with its colour, in the box it has, with its words in the middle', () => {
  for (const shape of SHAPES) {
    const page = holo({ says, sources });
    const width = cardWidth('MySQL row', { shape });
    const height = page.card(100, 50, width, 'MySQL row', { shape, color: '#5e2a4b', thing: named('A') });
    const { elements } = page.drawingFor('topic.excalidraw');
    const body = elements.find(({ type, backgroundColor }) => type === 'line' && backgroundColor === '#5e2a4b');
    assert.equal(body.polygon, true, shape);
    assert.deepEqual([body.x + Math.min(...body.points.map(([across]) => across)), body.y + Math.min(...body.points.map(([, down]) => down)), body.width, body.height].map(Math.round), [100, 50, width, height], shape);
    assert.deepEqual(body.points[0], body.points.at(-1), `${shape} is closed`);
    const words = elements.find(({ type }) => type === 'text');
    assert.equal(words.textAlign, 'center');
    assert.ok(Math.abs(words.x + words.width / 2 - (100 + width / 2)) < 1 && Math.abs(words.y + words.height / 2 - (50 + height / 2)) < height / 4, `${shape}: the words stand in the middle`);
  }
});


test('a plain card is still the rounded rectangle it was', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'MySQL row', { color: '#5e2a4b', thing: named('A') });
  assert.deepEqual(page.drawingFor('topic.excalidraw').elements.map(({ type }) => type), ['rectangle', 'text']);
});

test('a bar is a filled rectangle in its colour; one of no height draws nothing and is still a bar of the page', () => {
  const page = holo({ says, sources });
  page.bar(100, 50, 70, 120, { color: '#2b3340', name: 'oct' });
  page.bar(200, 170, 70, 0, { color: '#2b3340', name: 'nov' });
  const rectangles = page.drawingFor('topic.excalidraw').elements.filter(({ type }) => type === 'rectangle');
  assert.deepEqual(rectangles.map(({ x, y, width, height, backgroundColor }) => [x, y, width, height, backgroundColor]), [[100, 50, 70, 120, '#2b3340']]);
  page.bar(150, 100, 70, 70, { color: '#2b3340', name: 'dec' });
  assertRefused(page, /bar "oct" and bar "dec" overlap/);
});


test('a lifeline is drawn dashed, and an arrow can have a filled head or an open one', () => {
  const page = holo({ says, sources });
  page.lifeline(100, 50, 400, { name: 'A' });
  page.arrows([{ from: [100, 200], to: [300, 200], end: 'triangle', joins }]);
  page.arrows([{ from: [100, 250], to: [300, 250], end: 'arrow', joins }]);
  page.lifeline(300, 50, 400, { name: 'B' });
  const { elements } = page.drawingFor('topic.excalidraw');
  const [firstLine] = elements.filter(({ type }) => type === 'line');
  assert.deepEqual([firstLine.strokeStyle, firstLine.x, firstLine.y, firstLine.points], ['dashed', 100, 50, [[0, 0], [0, 350]]]);
  assert.deepEqual(elements.filter(({ type }) => type === 'arrow').map(({ endArrowhead }) => endArrowhead), ['triangle', 'arrow']);
});
