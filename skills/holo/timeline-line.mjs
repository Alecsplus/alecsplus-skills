// The line of a timeline, that goes through the dots of its moments: the points it passes.

const LINE_AFTER = 40;
/** How far before the first dot the line starts. */
export const LINE_BEFORE = 24;

/** The points of the line through the dots of `columns` (each `{ x, y, anchor, dotAt }`), with a stretch before the first dot and one after the last. */
export function lineThrough(columns) {
  const dots = columns.map(({ x, y, anchor, dotAt }) => [x + anchor, y + dotAt]);
  return [[dots[0][0] - LINE_BEFORE, dots[0][1]], ...dots, [dots.at(-1)[0] + LINE_AFTER, dots.at(-1)[1]]];
}
