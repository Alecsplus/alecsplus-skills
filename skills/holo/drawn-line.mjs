// Where an arrow drawn along a path passes on the page: one place for the page that draws it (holo.mjs) and for the
// judgment of what it passes over (strokes.mjs), so that what is said crossed is what is seen crossed (MEASURED in THE-WAY.md).

// An arrow is drawn by hand, never with a ruler: with no bends it bows to its left by a twentieth of its length, 36 px at
// most, a light arc and not a belly; with bends it passes smoothly through them. Both are Excalidraw's curved arrow.
const BOW_SHARE = 0.05;
const BOW_AT_MOST = 36;
// Points of the drawn line along each stretch of its curve: enough that straight lines between them stray under a pixel.
// Even, so the middle of a stretch is one of them.
const STEPS = 16;

/** The points the arrow along `path` is drawn through: `path` when it bends, else its two ends with a point beside their middle. */
export function handDrawnPoints(path) {
  const [from, to] = [path[0], path.at(-1)];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const bow = Math.min(length * BOW_SHARE, BOW_AT_MOST) / (length || 1);
  const beside = [(from[0] + to[0]) / 2 + (to[1] - from[1]) * bow, (from[1] + to[1]) / 2 - (to[0] - from[0]) * bow];
  return path.length > 2 ? path : [from, beside, to];
}

const along = (controls, t) => [0, 1].map((axis) => {
  const [a, b, c, d] = controls.map((point) => point[axis]);
  return (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
});

/**
 * The line the page draws for the arrow along `path` (`[start, ...bends, end]`), `[[x, y], ...]` from its start to its
 * end: the curve rough.js draws through `handDrawnPoints(path)` for an element with roundness, as render.mjs and
 * Excalidraw do (a Catmull-Rom spline, curveTightness 0, its two ends doubled), in points `STEPS` to a stretch.
 */
export function drawnLine(path) {
  const points = handDrawnPoints(path);
  const doubled = [points[0], ...points, points.at(-1)];
  const steps = Array.from({ length: STEPS }, (_, index) => (index + 1) / STEPS);
  return [points[0], ...points.slice(1).flatMap((end, index) => {
    const [before, start, , after] = doubled.slice(index, index + 4);
    const controls = [start, [0, 1].map((axis) => start[axis] + (end[axis] - before[axis]) / 6),
      [0, 1].map((axis) => end[axis] - (after[axis] - start[axis]) / 6), end];
    return steps.map((t) => along(controls, t));
  })];
}
