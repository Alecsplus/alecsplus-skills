// What an arrow occupies on the page, and whether it passes through a thing: one count for the arrow as it is drawn
// (arrow-ends.mjs), the place chosen for a thing (place-again.mjs) and the drawing refused (refusals.mjs).

/** The lines an arrow is drawn as, `[[from, to], ...]`, one for each stretch between the points of its `path`. */
export const strokesOf = (path) => path.slice(1).map((point, index) => [path[index], point]);

/** Whether the segment from `from` to `to` passes through the inside of `box`, not only along its border. */
export function crosses(box, [from, to]) {
  const spans = [[box.x, box.width], [box.y, box.height]].map(([low, size], axis) => {
    const step = to[axis] - from[axis];
    const still = from[axis] > low && from[axis] < low + size ? [-Infinity, Infinity] : [Infinity, -Infinity];
    return step === 0 ? still : [(low - from[axis]) / step, (low + size - from[axis]) / step].sort((one, other) => one - other);
  });
  return Math.max(0, ...spans.map(([enter]) => enter)) < Math.min(1, ...spans.map(([, leave]) => leave));
}
