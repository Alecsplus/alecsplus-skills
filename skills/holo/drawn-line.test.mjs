import assert from 'node:assert/strict';
import { test } from 'node:test';
import rough from './vendor/rough.esm.mjs';
import { drawnLine, drawnStretch, handDrawnPoints, labelBoxes, longestStretchIndex } from './drawn-line.mjs';
import { passingOver } from './strokes.mjs';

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

const size = { width: 60, height: 20 };
// The two places by the middle of the stretch, which the places further along follow.
const byTheMiddle = (path) => [...labelBoxes(path, size)].slice(0, 2);

test('the label of an arrow across with no bends stands 8 px from the middle of the straight line between its ends, on the side the arc does not bow to, else 8 px past the arc', () => {
  assert.deepEqual(byTheMiddle([[0, 0], [900, 0]]), [{ x: 420, y: 8, ...size }, { x: 420, y: -36 - 8 - 20, ...size }]);
  assert.deepEqual(byTheMiddle([[900, 0], [0, 0]]), [{ x: 420, y: -8 - 20, ...size }, { x: 420, y: 36 + 8, ...size }]);
});

test('the label of an arrow down the page with no bends stands 14 px beside the middle of the straight line between its ends, right then left, past the arc on the side it bows to', () => {
  assert.deepEqual(byTheMiddle([[0, 0], [0, 900]]), [{ x: 36 + 14, y: 450 - 10, ...size }, { x: -14 - 60, y: 450 - 10, ...size }]);
  assert.deepEqual(byTheMiddle([[0, 900], [0, 0]]), [{ x: 14, y: 450 - 10, ...size }, { x: -36 - 14 - 60, y: 450 - 10, ...size }]);
});

test('the label of an arrow with bends whose longest stretch goes down the page stands 14 px beside the middle of it as drawn, right then left', () => {
  const path = [[200, 30], [300, 30], [300, 330], [200, 330]];
  const [x, y] = drawnLine(path)[1 * 16 + 8];
  assert.deepEqual(byTheMiddle(path), [{ x: x + 14, y: y - 10, ...size }, { x: x - 14 - 60, y: y - 10, ...size }]);
});

test('the label of an arrow with bends whose longest stretch goes across stands 8 px above the middle of it as drawn, else below', () => {
  const path = [[0, 30], [300, 30], [300, 130], [0, 130]];
  const [x, y] = drawnLine(path)[0 * 16 + 8];
  assert.deepEqual(byTheMiddle(path), [{ x: x - 30, y: y - 8 - 20, ...size }, { x: x - 30, y: y + 8, ...size }]);
});

test('the drawn line of the stretch a label stands by passes over neither of its places, whichever way the stretch goes', () => {
  const turned = ([x, y], degrees) => {
    const angle = (degrees * Math.PI) / 180;
    return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
  };
  const plus = ([ax, ay], [bx, by], times = 1) => [ax + times * bx, ay + times * by];
  for (let degrees = 0; degrees < 360; degrees += 5) {
    for (const length of [80, 900]) {
      const [start, leg] = [[500, 500], turned([0, length / 4], degrees)];
      const end = plus(start, turned([length, 0], degrees));
      const noBends = [start, end];
      const bendingOneWay = [plus(start, leg), start, end, plus(end, leg)];
      const bendingBothWays = [plus(start, leg), start, end, plus(end, leg, -1)];
      for (const path of [noBends, bendingOneWay, bendingBothWays]) {
        const index = longestStretchIndex(path);
        const line = drawnStretch(path, index);
        for (const label of [size, { width: 200, height: 40 }]) {
          [...labelBoxes(path, label)].forEach((place) => assert.ok(!passingOver(line)(place), `${degrees}°, ${length} px, ${path.length - 2} bends: ${JSON.stringify(place)}`));
        }
      }
    }
  }
});

test('after the two places by the middle of the stretch a label has the places further along it, at 0.3, 0.7, 0.2 and 0.8 of the way, each on the two sides, never in the fifth near an end', () => {
  const path = [[0, 0], [0, 900]];
  const [first, second, ...further] = [...labelBoxes(path, size)].slice(0, 10);
  assert.deepEqual([first, second], [{ x: 36 + 14, y: 450 - 10, ...size }, { x: -14 - 60, y: 450 - 10, ...size }]);
  assert.deepEqual(further.map(({ y }) => (y + size.height / 2) / 900), [0.3, 0.3, 0.7, 0.7, 0.2, 0.2, 0.8, 0.8]);
  assert.deepEqual(further.map(({ x }) => x < 0), [false, true, false, true, false, true, false, true]);
});

test('after the places square to the arrow a label has them laid flat: beside it at its height when it goes down the page, above and below it when it goes across', () => {
  const flatPlaces = (to) => [...labelBoxes([[0, 0], to], size)].slice(10);
  const shares = [0.5, 0.5, 0.3, 0.3, 0.7, 0.7, 0.2, 0.2, 0.8, 0.8];
  const down = flatPlaces([100, 400]);
  assert.deepEqual(down.map(({ y }) => (y + size.height / 2) / 400), shares);
  assert.deepEqual(down.map(({ x, y }) => x + size.width / 2 > (y + size.height / 2) / 4), shares.map((_, index) => index % 2 === 0));
  const across = flatPlaces([400, 100]);
  assert.deepEqual(across.map(({ x }) => (x + size.width / 2) / 400), shares);
  assert.deepEqual(across.map(({ x, y }) => y + size.height / 2 > (x + size.width / 2) / 4), shares.map((_, index) => index % 2 === 0));
});
