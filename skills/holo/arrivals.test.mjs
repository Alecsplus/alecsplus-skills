import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowPaths } from './arrow-ends.mjs';
import { drawnLine } from './drawn-line.mjs';
import { FIGURES } from './figures.mjs';

const card = (name) => ({ name, kind: 'card', text: name, parent: null, style: {} });
const database = (name) => ({ ...card(name), kind: 'figure', figure: FIGURES.database.strokes });
const boxAt = (x, y, width = 100, height = 60) => ({ x, y, width, height });
/** Where the arrows from the boxes `starts` to `thing`, in `box`, pass; `more` is what each arrow has besides, by its place. */
function pathsInto(thing, box, starts, more = {}) {
  const names = starts.map((_, index) => `from${index}`);
  const boxes = new Map([[thing.name, box], ...names.map((name, index) => [name, starts[index]])]);
  return arrowPaths(names.map((from, index) => ({ from, to: thing.name, ...more[index] })), [thing, ...names.map(card)], boxes);
}
const nearest = (one, other) => Math.min(...one.flatMap(([x, y]) => other.map(([otherX, otherY]) => Math.hypot(x - otherX, y - otherY))));
const NEAR = [boxAt(0, 300), boxAt(0, 380)];

test('two arrows that come side by side to a thing from two things near each other land apart on its side, in the order they come, and stay apart all their way', () => {
  for (const thing of [card('T'), database('T')]) {
    const [upper, lower] = pathsInto(thing, boxAt(600, 100, 120, 96), NEAR);
    assert.ok(lower.at(-1)[1] - upper.at(-1)[1] >= 22, `${thing.kind}: ${JSON.stringify([upper, lower])}`);
    assert.ok(nearest(drawnLine(upper), drawnLine(lower)) >= 20, thing.kind);
  }
});

test('the ends that move stand about where the two ends stood', () => {
  const [upper, lower] = pathsInto(card('T'), boxAt(600, 100, 120, 96), NEAR).map((path) => path.at(-1));
  const alone = NEAR.map((start) => pathsInto(card('T'), boxAt(600, 100, 120, 96), [start])[0].at(-1));
  assert.ok(Math.abs((upper[1] + lower[1]) - (alone[0][1] + alone[1][1])) <= 2);
  assert.deepEqual([upper[0], lower[0]], alone.map(([x]) => x));
});

test('more arrows than the side has room for share it, each on it', () => {
  const box = boxAt(600, 100, 120, 40);
  const ends = pathsInto(card('T'), box, Array.from({ length: 5 }, (_, index) => boxAt(0, 60 + index * 30, 100, 20))).map((path) => path.at(-1));
  ends.forEach(([x, y]) => assert.ok(x === box.x && y >= box.y && y <= box.y + box.height, JSON.stringify(ends)));
  ends.slice(1).forEach(([, y], index) => assert.ok(y - ends[index][1] >= 5, JSON.stringify(ends)));
});

test('two arrows that come from apart, one with bends, or two from the same thing, land where they land alone', () => {
  const box = boxAt(600, 100, 120, 96);
  const alone = (starts, more) => starts.map((start, index) => pathsInto(card('T'), box, [start], { 0: more?.[index] })[0]);
  const apart = [boxAt(300, -100), boxAt(300, 340)];
  assert.deepEqual(pathsInto(card('T'), box, apart), alone(apart));
  const bent = { 1: { bends: [[400, 200]] } };
  assert.deepEqual(pathsInto(card('T'), box, NEAR, bent), alone(NEAR, bent));
  const boxes = new Map([['T', box], ['A', NEAR[0]]]);
  const [one, other] = arrowPaths([{ from: 'A', to: 'T' }, { from: 'A', to: 'T' }], [card('T'), card('A')], boxes).map((path) => path.at(-1));
  assert.ok(Math.hypot(one[0] - other[0], one[1] - other[1]) < 20);
});

test('two arrows that come side by side from inside a fence to the fence land apart on its border', () => {
  const box = boxAt(0, 0, 900, 300);
  const fence = { ...card('F'), kind: 'fence' };
  const [upper, lower] = pathsInto(fence, box, [boxAt(40, 100, 100, 30), boxAt(40, 140, 100, 30)], {}).map((path) => path.at(-1));
  assert.deepEqual([upper[0], lower[0]], [box.x, box.x]);
  assert.ok(lower[1] - upper[1] >= 24, JSON.stringify([upper, lower]));
  // Near the middle of the long fence, still on the side they reach.
  const above = pathsInto(fence, box, [boxAt(150, 60, 12, 30), boxAt(164, 60, 12, 30)], {}).map((path) => path.at(-1));
  assert.deepEqual(above.map(([, y]) => y), [box.y, box.y]);
  assert.ok(above[1][0] - above[0][0] >= 24, JSON.stringify(above));
});
