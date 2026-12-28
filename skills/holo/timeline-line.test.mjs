// Which moments of a timeline stand too near for the line between them to pass under their words, and how far apart it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearOfWords, nearUnderLine } from './timeline-line.mjs';

// A column whose dot stands at (`x`, `y`), its words `width` wide and `height` high, 16 px above it.
const column = (x, y, { width = 88, height = 20 } = {}) => ({
  x: x - width / 2, y: y - height - 16, anchor: width / 2, dotAt: height + 16, words: { x: 0, y: 0, width, height },
});

test('the line between two moments passes under the words of the lower one, on its left or on its right, however wide or high, as far apart as clearOfWords says, and over them 5 px nearer; two on one row are never too near', () => {
  for (const sizes of [{}, { width: 9 }, { height: 60 }]) {
    for (const [leftDown, rightDown] of [[0, 80], [80, 0], [0, 17], [300, 0]]) {
      const pairApart = (across) => [column(0, leftDown, sizes), column(across, rightDown, sizes)];
      const clear = clearOfWords(...pairApart(0));
      assert.deepEqual([nearUnderLine(pairApart(clear)), nearUnderLine(pairApart(clear - 5 * Math.abs(leftDown - rightDown) / 16))], [[], [0]], `${leftDown} ${rightDown}`);
    }
  }
  assert.deepEqual([clearOfWords(column(0, 0), column(50, 0)), nearUnderLine([column(0, 0), column(50, 0), column(90, 0)])], [0, []]);
});

test('of more moments, each that stands too near the next is given by its index', () => {
  assert.deepEqual(nearUnderLine([column(0, 0), column(300, 0), column(400, 80), column(500, 0), column(800, 0)]), [1, 2]);
});
