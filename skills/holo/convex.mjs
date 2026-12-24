// Whether two convex shapes meet: what the measures ask of a thing judged by its outline and not by its box (strokes.mjs).

const edgesOf = (points) => points.map(([x, y], index) => {
  const [nextX, nextY] = points[(index + 1) % points.length];
  return [nextX - x, nextY - y];
}).filter(([dx, dy]) => dx !== 0 || dy !== 0);

const shadowOn = ([axisX, axisY], points) => {
  const along = points.map(([x, y]) => x * axisX + y * axisY);
  return [Math.min(...along), Math.max(...along)];
};

/**
 * Whether the convex shapes of the points `one` and `other`, in order around each, share some of their inside: touching borders do not. A
 * straight line is the shape of its two ends. Two convex shapes are apart when, square to a side of one of them, their shadows are.
 */
export const convexMeet = (one, other) => [...edgesOf(one), ...edgesOf(other)].every(([dx, dy]) => {
  const [[low, high], [otherLow, otherHigh]] = [one, other].map((points) => shadowOn([-dy, dx], points));
  return low < otherHigh && otherLow < high;
});
