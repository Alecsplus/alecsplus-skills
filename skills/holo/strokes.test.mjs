import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crosses, crossingsAmong, strokesOf } from './strokes.mjs';

const box = { x: 100, y: 100, width: 100, height: 50 };

test('an arrow is one line for each stretch between its points', () => {
  assert.deepEqual(strokesOf([[0, 0], [10, 0], [10, 20]]), [[[0, 0], [10, 0]], [[10, 0], [10, 20]]]);
  assert.deepEqual(strokesOf([[0, 0], [5, 5]]), [[[0, 0], [5, 5]]]);
});

test('a line crosses a box only through its inside: along the border, short of it or past it is not crossing', () => {
  assert.equal(crosses(box, [[0, 125], [300, 125]]), true);
  assert.equal(crosses(box, [[150, 0], [150, 300]]), true);
  assert.equal(crosses(box, [[0, 100], [300, 100]]), false);
  assert.equal(crosses(box, [[0, 125], [90, 125]]), false);
  assert.equal(crosses(box, [[210, 125], [300, 125]]), false);
});

test('an arrow passes over the things it does not join; a fence, the two things it joins and what stands in a fence it joins are not passed over', () => {
  const at = (x) => ({ x, y: 0, width: 50, height: 50 });
  const things = [
    { name: 'A', kind: 'card', fence: null, box: at(0) },
    { name: 'K', kind: 'card', fence: null, box: at(100) },
    { name: 'F', kind: 'fence', fence: null, box: { x: 180, y: -20, width: 260, height: 90 } },
    { name: 'G', kind: 'fence', fence: 'F', box: { x: 190, y: -10, width: 120, height: 70 } },
    { name: 'P', kind: 'person', fence: 'G', box: at(200) },
    { name: 'B', kind: 'card', fence: 'F', box: at(350) },
  ];
  const across = { from: 'A', to: 'B', path: [[25, 25], [375, 25]] };
  const intoFence = { from: 'A', to: 'F', path: [[25, 25], [375, 25]] };
  const over = (crossings) => crossings.map(({ arrow, over: { name } }) => `${arrow.from}-${arrow.to} over ${name}`);
  assert.deepEqual(over(crossingsAmong(things, [across, intoFence])), ['A-B over K', 'A-B over P', 'A-F over K']);
});

test('what an arrow passes over is judged on the arc the page draws, not on the straight line between its ends', () => {
  const things = [
    { name: 'A', kind: 'card', fence: null, box: { x: -50, y: 75, width: 50, height: 50 } },
    { name: 'B', kind: 'card', fence: null, box: { x: 800, y: 75, width: 50, height: 50 } },
    { name: 'K', kind: 'card', fence: null, box: { x: 350, y: 40, width: 100, height: 50 } },
    { name: 'L', kind: 'card', fence: null, box: { x: 300, y: 92, width: 200, height: 60 } },
  ];
  const long = { from: 'A', to: 'B', path: [[0, 100], [800, 100]] };
  const over = crossingsAmong(things, [long]).map(({ over: { name } }) => name);
  assert.deepEqual(over, ['K']);
});
