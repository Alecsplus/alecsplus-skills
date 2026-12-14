import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crosses, strokesOf } from './strokes.mjs';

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
