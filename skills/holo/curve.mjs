// The curve that passes smoothly through some points, as rough.js draws it for an element with roundness, and render.mjs and
// Excalidraw with it: a Catmull-Rom spline, curveTightness 0, its two ends doubled. One place for the arrows (drawn-line.mjs) and
// for the strokes of a figure (figure-strokes.mjs), so that what is measured is what is seen.

// Points of the curve along each stretch. The straight lines between them stray from the curve, measured, by under a tenth of a pixel
// in an arrow with no bends, and with bends by under a quarter of one percent of the longest stretch: under a pixel up to 400 px, 2.3 px
// at 1000 px. Even, so the middle of a stretch is one of them.
export const CURVE_STEPS = 16;

// How much each of the four points of a Bézier curve weighs at each of the `CURVE_STEPS` points of a stretch.
const WEIGHTS = Array.from({ length: CURVE_STEPS }, (_, index) => (index + 1) / CURVE_STEPS)
  .map((t) => [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3]);
const weighed = ([ofStart, ofFirst, ofSecond, ofEnd], start, first, second, end) => ofStart * start + ofFirst * first + ofSecond * second + ofEnd * end;

/** The curve through `points`, three at least, `[[x, y], ...]` from the first to the last, in `CURVE_STEPS` points to a stretch. */
export function curveThrough(points) {
  const doubled = [points[0], ...points, points.at(-1)];
  return [points[0], ...points.slice(1).flatMap((end, index) => {
    const [before, start, , after] = doubled.slice(index, index + 4);
    const first = [0, 1].map((axis) => start[axis] + (end[axis] - before[axis]) / 6);
    const second = [0, 1].map((axis) => end[axis] - (after[axis] - start[axis]) / 6);
    return WEIGHTS.map((weights) => [weighed(weights, start[0], first[0], second[0], end[0]), weighed(weights, start[1], first[1], second[1], end[1])]);
  })];
}
