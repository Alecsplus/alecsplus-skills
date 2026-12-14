import assert from 'node:assert/strict';
import { test } from 'node:test';
import rough from './vendor/rough.esm.mjs';
import { drawnLine, handDrawnPoints, labelBox, longestStretchIndex } from './drawn-line.mjs';

// The curve rough.js draws through the points of an arrow with roundness (render.mjs, and Excalidraw), with no tremble:
// its points halfway along each of its stretches.
function roughHalfways(points) {
  const { ops } = rough.generator().curve(points, { roughness: 0, disableMultiStroke: true }).sets[0];
  return ops.slice(1).map(({ data: [ax, ay, bx, by, endX, endY] }, index) => {
    const start = index === 0 ? ops[0].data : ops[index].data.slice(4);
    return [(start[0] + 3 * ax + 3 * bx + endX) / 8, (start[1] + 3 * ay + 3 * by + endY) / 8];
  });
}

const near = (point, line) => line.some(([x, y]) => Math.hypot(x - point[0], y - point[1]) < 1e-6);

test('an arrow is drawn along the curve rough.js draws through its hand-drawn points, from its start to its end', () => {
  for (const path of [[[0, 0], [800, 0]], [[0, 0], [100, 30]], [[200, 30], [300, 30], [300, 330], [200, 330]]]) {
    const line = drawnLine(path);
    const points = handDrawnPoints(path);
    assert.deepEqual([line[0], line.at(-1)], [path[0], path.at(-1)]);
    assert.ok(points.every((point) => near(point, line)), `through ${JSON.stringify(points)}`);
    assert.ok(roughHalfways(points).every((point) => near(point, line)), `along the curve of ${JSON.stringify(path)}`);
  }
});

test('the drawn line of a long arrow with no bends passes its middle 36 px to its left, the most an arc bows', () => {
  const line = drawnLine([[0, 0], [800, 0]]);
  assert.equal(Math.min(...line.map(([, y]) => y)), -36);
});

test('the longest stretch of a path is the first of those equally long', () => {
  assert.equal(longestStretchIndex([[0, 0], [10, 0], [10, 30], [40, 30], [40, 60]]), 1);
  assert.equal(longestStretchIndex([[0, 0], [10, 0], [10, 10]]), 0);
  assert.equal(longestStretchIndex([[0, 0], [5, 5]]), 0);
});

test('the label of an arrow with no bends stands 8 px from the middle of the straight line between its ends, on the side the arc does not bow to', () => {
  const size = { width: 60, height: 20 };
  assert.deepEqual(labelBox([[0, 0], [900, 0]], size), { x: 420, y: 8 });
  assert.deepEqual(labelBox([[900, 0], [0, 0]], size), { x: 420, y: -8 - 20 });
  assert.deepEqual(labelBox([[0, 0], [0, 900]], size), { x: -8 - 60, y: 450 - 10 });
});

test('the label of an arrow with bends stands 8 px above the middle of its longest stretch as drawn', () => {
  const path = [[200, 30], [300, 30], [300, 330], [200, 330]];
  const [x, y] = drawnLine(path)[1 * 16 + 8];
  assert.deepEqual(labelBox(path, { width: 60, height: 20 }), { x: x - 30, y: y - 8 - 20 });
});
