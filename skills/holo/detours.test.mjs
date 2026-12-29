import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detoured as detouredAlong } from './detours.mjs';
import { drawnLine } from './drawn-line.mjs';
import { arrowsJudgedOn, drawText } from './flowchart-page.mjs';
import { readHoloText } from './holo-text.mjs';
import { drawn, newPageOf } from './drawings-for-tests.mjs';
import { placeThings } from './layout.mjs';
import { textOf } from './texts-for-tests.mjs';

// A column of three cards, A on B on C, 100 px wide, and the ring that goes back up it from C to A, over B.
const boxes = new Map([['A', { x: 0, y: 0, width: 100, height: 50 }], ['B', { x: 0, y: 100, width: 100, height: 50 }], ['C', { x: 0, y: 200, width: 100, height: 50 }]]);
const ring = [{ from: 'A', to: 'B', bends: [] }, { from: 'B', to: 'C', bends: [] }, { from: 'C', to: 'A', bends: [] }];
const overB = { from: 'C', to: 'A', over: { kind: 'thing', name: 'B' } };
// What the arrow from C to A passes over: B, when it goes straight or a bend stands in the column, or `alsoOver` its bends.
const judged = (alsoOver = () => false) => (arrows) => arrows
  .filter(({ from, to }) => from === 'C' && to === 'A')
  .flatMap(({ bends }) => (bends.length === 0 || bends.some(([x]) => x >= 0 && x <= 100) || alsoOver(bends) ? [overB] : []));
// The line of each arrow, between the middles of its things.
const middleOf = (name) => [boxes.get(name).x + 50, boxes.get(name).y + 25];
const linesOf = (arrows) => arrows.map(({ from, to, bends }) => drawnLine([middleOf(from), ...bends, middleOf(to)]));
const detoured = (arrows, places, crossingsWith, fixed) => detouredAlong(arrows, places, crossingsWith, linesOf, fixed);
const onTheRight = (bends) => bends.length > 0 && bends.every(([x]) => x > 100);

test('of an arrow that passes over nothing the page is asked once, and once more of all of them together', () => {
  const asked = [];
  const chain = ring.slice(0, 2);
  assert.deepEqual(detoured(chain, boxes, (arrows) => { asked.push(arrows.length); return judged()(arrows); }), chain);
  assert.deepEqual(asked, [1, 1, 2]);
});

test('an arrow no detour clears, or one a --bend bent, stays as it is', () => {
  assert.deepEqual(detoured(ring, boxes, judged(() => true)), ring);
  assert.deepEqual(detoured(ring, boxes, judged(), [ring[2]]), ring);
});

test('an arrow takes the shortest detour that passes over nothing, through a bend beside what it passes over', () => {
  assert.deepEqual(detoured(ring, boxes, judged())[2].bends, [[130, 125]]);
  assert.deepEqual(detoured(ring, boxes, judged(onTheRight))[2].bends, [[-30, 125]]);
});

test('an arrow no detour of one bend clears takes the shortest detour of two bends, along a side of what it passes over, and one bend frees it first when it can', () => {
  const overUnless = (clears) => (arrows) => arrows.filter(({ from, to, bends }) => from === 'C' && to === 'A' && !clears(bends)).map(() => overB);
  assert.deepEqual(detoured(ring, boxes, overUnless((bends) => bends.length === 2))[2].bends, [[130, 180], [130, 70]]);
  // The detour of two bends is the shorter here, and still the one bend that frees the arrow comes first.
  assert.deepEqual(detoured(ring, boxes, overUnless((bends) => bends.length === 2 || (bends.length === 1 && bends[0][0] === 190)))[2].bends, [[190, 125]]);
});

test('of two arrows from one thing to another that both pass over a third, each is turned around it, and not both the same way', () => {
  const twins = detoured([ring[2], { ...ring[2] }], boxes, judged());
  assert.deepEqual(twins.map(({ bends }) => bends), [[[130, 125]], [[-30, 125]]]);
});

test('a detour that brings another arrow over a thing is not taken', () => {
  const another = { from: 'B', to: 'C', over: { kind: 'thing', name: 'A' } };
  const bringing = (arrows) => [...judged()(arrows), ...arrows.filter(({ from, bends }) => from === 'C' && onTheRight(bends)).map(() => another)];
  assert.deepEqual(detoured(ring, boxes, bringing)[2].bends, [[-30, 125]]);
});

test('an arrow that passes over the label of another on the whole page is turned around it, by the first detour the whole page finds clean too, of the first few it is asked about', () => {
  const label = { kind: 'label', from: 'A', to: 'B', label: 'reads', box: { x: 200, y: 300, width: 60, height: 20 } };
  // On the left of that label, the label of the arrow from C to A would stand where the arrow from A to B passes.
  const own = { kind: 'label', from: 'C', to: 'A', label: 'writes', box: { x: 0, y: 0, width: 60, height: 20 } };
  const page = (overOwn) => (arrows) => arrows.filter(({ from }) => from === 'C').flatMap(({ bends }) => [
    ...(bends.length === 0 ? [{ from: 'C', to: 'A', over: label }] : []),
    ...(arrows.length === ring.length && overOwn(bends) ? [{ from: 'A', to: 'B', over: own }] : []),
  ]);
  assert.deepEqual(detoured(ring, boxes, page(() => false))[2].bends, [[110, 310]]);
  assert.deepEqual(detoured(ring, boxes, page((bends) => bends.some(([x]) => x < 200)))[2].bends, [[230, 210]]);
  const asked = [];
  assert.deepEqual(detoured(ring, boxes, page((bends) => bends.length > 0 && asked.push(bends) > 0))[2].bends, []);
  assert.equal(asked.length, 6);
});

test('an arrow that jumps over a thing goes around the label of the arrow between that thing and the next', () => {
  const { crossings, text } = drawn(textOf('market["the market<br>and the shops"]', 'subgraph kitchen["the bakery"]', 'trays["the trays of the day<br>for the shops"]',
    'ask["one question a time<br>«what does the cake<br>need»<small>it opens the book to answer</small>"]', 'dough["Ada<br>makes the dough"]', 'oven["Bruno<br>bakes and checks"]', 'end',
    'trays -->|go on show at| market', 'market ==>|orders a cake| dough', 'ask -.->|tells| dough', 'ask -.->|tells| oven', 'dough ==>|the dough is ready| oven'));
  assert.deepEqual(crossings, []);
  assert.ok(text.arrows.find(({ from, to }) => from === 'ask' && to === 'oven').bends.length > 0);
});

test('an arrow whose line passes over its own label is not turned around it: the label moves with the arrow', () => {
  const own = { kind: 'label', from: 'C', to: 'A', label: 'writes', box: { x: 200, y: 300, width: 60, height: 20 } };
  const page = (arrows) => arrows.filter(({ from }) => from === 'C').flatMap(({ bends }) => (bends.length === 0 ? [{ from: 'C', to: 'A', over: own }] : []));
  assert.deepEqual(detoured(ring.map((arrow) => (arrow.from === 'C' ? { ...arrow, label: 'writes' } : arrow)), boxes, page)[2].bends, []);
});

test('an arrow takes the shortest detour around a thing also when it passes over the name of a fence: a name waits for the turns around labels', () => {
  const name = { kind: 'fence name', fence: 'F', box: { x: 110, y: 115, width: 80, height: 20 } };
  const overName = (arrows) => [...judged()(arrows), ...arrows.filter(({ from, bends }) => from === 'C' && onTheRight(bends)).map(() => ({ from: 'C', to: 'A', over: name }))];
  assert.deepEqual(detoured(ring, boxes, overName)[2].bends, [[130, 125]]);
});

test('an arrow that passes over the name of a fence, and over no thing, is turned around it when the whole page finds the detour clean', () => {
  const name = { kind: 'fence name', fence: 'F', box: { x: 200, y: 60, width: 80, height: 20 } };
  const overName = (arrows) => arrows.filter(({ from, to, bends }) => from === 'A' && to === 'B' && bends.length === 0).map(() => ({ from: 'A', to: 'B', over: name }));
  assert.deepEqual(detoured(ring, boxes, overName)[0].bends, [[110, 70]]);
});

test('a detour whose line alone passes over something is not judged with the arrows beside it', () => {
  const beside = { from: 'C', to: 'A', bends: [[400, 125]] };
  const together = [];
  const counted = (arrows) => { if (arrows.length > 1) together.push(...arrows.map(({ bends }) => bends)); return judged((bends) => onTheRight(bends) && bends[0][0] < 400)(arrows); };
  assert.deepEqual(detoured([...ring, beside], boxes, counted, [beside])[2].bends, [[-30, 125]]);
  assert.deepEqual(together.filter((bends) => onTheRight(bends) && bends !== beside.bends), []);
});

test('what an arrow passes over among things already drawn is what the page says once it has drawn it', () => {
  const read = readHoloText(textOf('A["MySQL row"]', 'B["two Mongo documents"]', 'C["shop init"]', 'A --> B', 'B --> C'));
  const { diagram: { things } } = read.blocks[0];
  const places = placeThings(read.blocks[0].diagram);
  const { crossingsWith } = arrowsJudgedOn(things, places, newPageOf(read));
  const b = places.boxes.get('B');
  // Bends about the side of the card between the two, where the curve drawn and the straight lines between the points part.
  for (let beside = -30; beside <= 30; beside += 3) {
    for (let above = -60; above <= 60; above += 12) {
      const arrow = { from: 'A', to: 'C', bends: [[b.x + b.width + beside, b.y + above]] };
      assert.deepEqual(crossingsWith([arrow]), drawText({ things, arrows: [arrow] }, places, newPageOf(read)).crossings(), JSON.stringify(arrow.bends));
    }
  }
});
