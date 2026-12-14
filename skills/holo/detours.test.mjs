import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detoured } from './detours.mjs';

// A column of three cards, A on B on C, 100 px wide, and the ring that goes back up it from C to A, over B.
const boxes = new Map([['A', { x: 0, y: 0, width: 100, height: 50 }], ['B', { x: 0, y: 100, width: 100, height: 50 }], ['C', { x: 0, y: 200, width: 100, height: 50 }]]);
const ring = [{ from: 'A', to: 'B', bends: [] }, { from: 'B', to: 'C', bends: [] }, { from: 'C', to: 'A', bends: [] }];
const overB = { from: 'C', to: 'A', over: 'B' };
// What the arrow from C to A passes over: B, when it goes straight or a bend stands in the column, or `alsoOver` its bends.
const judged = (alsoOver = () => false) => (arrows) => arrows
  .filter(({ from, to }) => from === 'C' && to === 'A')
  .flatMap(({ bends }) => (bends.length === 0 || bends.some(([x]) => x >= 0 && x <= 100) || alsoOver(bends) ? [overB] : []));
const onTheRight = (bends) => bends.length > 0 && bends.every(([x]) => x > 100);

test('an arrow no detour clears, or one a hand bent, stays as it is', () => {
  assert.deepEqual(detoured(ring, boxes, judged(() => true)), ring);
  assert.deepEqual(detoured(ring, boxes, judged(), [ring[2]]), ring);
});

test('an arrow takes the shortest detour that passes over nothing, through a bend beside what it passes over', () => {
  assert.deepEqual(detoured(ring, boxes, judged())[2].bends, [[130, 125]]);
  assert.deepEqual(detoured(ring, boxes, judged(onTheRight))[2].bends, [[-30, 125]]);
});

test('a detour that brings another arrow over a thing is not taken', () => {
  const another = { from: 'B', to: 'C', over: 'A' };
  const bringing = (arrows) => [...judged()(arrows), ...arrows.filter(({ from, bends }) => from === 'C' && onTheRight(bends)).map(() => another)];
  assert.deepEqual(detoured(ring, boxes, bringing)[2].bends, [[-30, 125]]);
});
