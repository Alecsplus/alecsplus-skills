// What the tests of the shapes of a card ask of an outline (a closed list of points), used by card-shapes.test.mjs, arrow-ends.test.mjs and flowchart.test.mjs.

/** How far `point` is from the nearest place of the closed `outline`, along its edges. */
export const distanceToOutline = (outline, [x, y]) => Math.min(...outline.slice(1).map(([toX, toY], index) => {
  const [fromX, fromY] = outline[index];
  const [dx, dy] = [toX - fromX, toY - fromY];
  const along = Math.max(0, Math.min(1, ((x - fromX) * dx + (y - fromY) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (fromX + along * dx), y - (fromY + along * dy));
}));

/** Whether `point` is inside the closed `outline` (even-odd). */
export function insideOutline(outline, [x, y]) {
  let crossings = 0;
  outline.slice(1).forEach(([toX, toY], index) => {
    const [fromX, fromY] = outline[index];
    if ((fromY > y) !== (toY > y) && x < fromX + ((y - fromY) / (toY - fromY)) * (toX - fromX)) crossings += 1;
  });
  return crossings % 2 === 1;
}
