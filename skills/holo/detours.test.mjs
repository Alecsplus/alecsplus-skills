import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detoured } from './detours.mjs';

// A column of three cards, A on B on C, 100 px wide, and the ring that goes back up it from C to A, over B.
const boxes = new Map([['A', { x: 0, y: 0, width: 100, height: 50 }], ['B', { x: 0, y: 100, width: 100, height: 50 }], ['C', { x: 0, y: 200, width: 100, height: 50 }]]);
const ring = [{ from: 'A', to: 'B', bends: [] }, { from: 'B', to: 'C', bends: [] }, { from: 'C', to: 'A', bends: [] }];
const overB = { from: 'C', to: 'A', over: { kind: 'thing', name: 'B' } };
// What the arrow from C to A passes over: B, when it goes straight or a bend stands in the column, or `alsoOver` its bends.
const judged = (alsoOver = () => false) => (arrows) => arrows
  .filter(({ from, to }) => from === 'C' && to === 'A')
  .flatMap(({ bends }) => (bends.length === 0 || bends.some(([x]) => x >= 0 && x <= 100) || alsoOver(bends) ? [overB] : []));
const onTheRight = (bends) => bends.length > 0 && bends.every(([x]) => x > 100);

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

test('a detour that brings another arrow over a thing is not taken', () => {
  const another = { from: 'B', to: 'C', over: { kind: 'thing', name: 'A' } };
  const bringing = (arrows) => [...judged()(arrows), ...arrows.filter(({ from, bends }) => from === 'C' && onTheRight(bends)).map(() => another)];
  assert.deepEqual(detoured(ring, boxes, bringing)[2].bends, [[-30, 125]]);
});

test('an arrow that passes over the label of another on the whole page is turned around it, when the whole page finds the detour clean', () => {
  const label = { kind: 'label', from: 'A', to: 'B', label: 'reads', box: { x: 200, y: 300, width: 60, height: 20 } };
  // On the left of that label, the label of the arrow from C to A would stand where the arrow from A to B passes.
  const own = { kind: 'label', from: 'C', to: 'A', label: 'writes', box: { x: 0, y: 0, width: 60, height: 20 } };
  const page = (overOwn) => (arrows) => arrows.filter(({ from }) => from === 'C').flatMap(({ bends }) => [
    ...(bends.length === 0 ? [{ from: 'C', to: 'A', over: label }] : []),
    ...(arrows.length === ring.length && overOwn(bends) ? [{ from: 'A', to: 'B', over: own }] : []),
  ]);
  assert.deepEqual(detoured(ring, boxes, page(() => false))[2].bends, [[110, 310]]);
  assert.deepEqual(detoured(ring, boxes, page((bends) => bends.some(([x]) => x < 200)))[2].bends, []);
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

test('a detour whose line is known to pass over a thing is not drawn', () => {
  const drawn = [];
  const counted = (arrows) => { drawn.push(...arrows.map(({ bends }) => bends)); return judged()(arrows); };
  const overOnTheRight = ({ bends }) => onTheRight(bends);
  assert.deepEqual(detoured(ring, boxes, counted, [], overOnTheRight)[2].bends, [[-30, 125]]);
  assert.deepEqual(drawn.filter(onTheRight), []);
});
