// Whether two convex shapes meet: what the measures ask of a thing judged by its outline and not by its box (strokes.mjs).

// A crowded drawing asks this all the time: a loop, with no list made of the points.
function shadowOn(axisX, axisY, points) {
  let [low, high] = [Infinity, -Infinity];
  for (const [x, y] of points) {
    const along = x * axisX + y * axisY;
    low = Math.min(low, along);
    high = Math.max(high, along);
  }
  return [low, high];
}

// Whether, square to a side of `one`, the shadows of the two shapes are apart; two equal points in a row make no side.
const areApartBySideOf = (one, other) => one.some(([x, y], index) => {
  const [nextX, nextY] = one[(index + 1) % one.length];
  const [axisX, axisY] = [y - nextY, nextX - x];
  const [low, high] = shadowOn(axisX, axisY, one);
  const [otherLow, otherHigh] = shadowOn(axisX, axisY, other);
  return (axisX !== 0 || axisY !== 0) && (low >= otherHigh || otherLow >= high);
});

/**
 * Whether the convex shapes of the points `one` and `other`, in order around each, share some of their inside: touching borders do not. A
 * straight line is the shape of its two ends. Two convex shapes are apart when, square to a side of one of them, their shadows are. The sides of
 * `other` are asked first: it is mostly the line of an arrow, which has the fewest.
 */
export const convexMeet = (one, other) => !areApartBySideOf(other, one) && !areApartBySideOf(one, other);
