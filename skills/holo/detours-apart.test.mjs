import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detouredApart } from './detours-apart.mjs';
import { drawnLine } from './drawn-line.mjs';

// T at the bottom of the page, A and B above it, their arrows drawn between these points: the two lines are 8 px apart at T and 20 at the other end.
const boxes = new Map([['T', { x: 0, y: 500, width: 100, height: 50 }], ['A', { x: -60, y: 0, width: 100, height: 50 }], ['B', { x: 60, y: 0, width: 100, height: 50 }]]);
const points = { AT: [[40, 50], [46, 500]], TB: [[54, 500], [60, 50]], TA: [[46, 500], [40, 50]] };
const linesOf = (arrows) => arrows.map(({ from, to, bends }) => { const [start, end] = points[from + to]; return drawnLine([start, ...bends, end]); });
const nearest = ([one, other]) => Math.min(...one.flatMap(([x, y]) => other.map(([otherX, otherY]) => Math.hypot(x - otherX, y - otherY))));
const areOneOnTheOther = ([one, other]) => one.filter(([x, y]) => other.some(([otherX, otherY]) => Math.hypot(x - otherX, y - otherY) < 8)).length > one.length / 2;
const nothing = () => [];
const [arriving, leaving] = [{ from: 'A', to: 'T', bends: [] }, { from: 'T', to: 'B', bends: [] }];

test('of two arrows that run one along the other at a thing, one arriving and one leaving, the first is turned around the other', () => {
  const [turned, kept] = detouredApart([arriving, leaving], boxes, nothing, linesOf);
  assert.ok(turned.bends.length > 0 && kept === leaving, JSON.stringify([turned, kept]));
  assert.ok(nearest(linesOf([turned, kept])) >= 8, String(nearest(linesOf([turned, kept]))));
});

test('an arrow the command bent stays, and the other is turned; both stay when every detour brings something new on the page', () => {
  const [kept, turned] = detouredApart([arriving, leaving], boxes, nothing, linesOf, [arriving]);
  assert.ok(kept === arriving && turned.bends.length > 0, JSON.stringify([kept, turned]));
  const overA = { from: 'A', to: 'T', over: { kind: 'thing', name: 'B' } };
  const bringing = (arrows) => (arrows.some(({ bends }) => bends.length > 0) ? [overA] : []);
  assert.deepEqual(detouredApart([arriving, leaving], boxes, bringing, linesOf), [arriving, leaving]);
});

test('two arrows between the same two things whose bends bring one on the other are parted, and two side by side with no bends stay', () => {
  const twins = [{ ...arriving, bends: [[200, 280]] }, { ...arriving, bends: [[202, 280]] }];
  assert.ok(!areOneOnTheOther(linesOf(detouredApart(twins, boxes, nothing, linesOf))));
  const straight = [arriving, { ...arriving }];
  assert.deepEqual(detouredApart(straight, boxes, nothing, linesOf), straight);
});

test('a detour that parts an arrow from one and brings it on another between the same two things is not taken', () => {
  const [shortest] = detouredApart([arriving, leaving], boxes, nothing, linesOf);
  const [turned] = detouredApart([arriving, leaving, shortest], boxes, nothing, linesOf, [leaving, shortest]);
  assert.ok(turned.bends.length > 0 && !areOneOnTheOther(linesOf([turned, shortest])), JSON.stringify([turned, shortest]));
});

test('two arrows that leave a thing one along the other stay, and so do two that are near each other only by it', () => {
  const both = [{ from: 'T', to: 'A', bends: [] }, leaving];
  assert.deepEqual(detouredApart(both, boxes, nothing, linesOf), both);
  const parting = [arriving, { ...leaving, bends: [[400, 300]] }];
  assert.deepEqual(detouredApart(parting, boxes, nothing, linesOf), parting);
});
