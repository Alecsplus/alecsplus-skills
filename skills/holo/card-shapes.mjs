// The shapes a card can have: `plain`, the card of every drawing, and the four a reader of Mermaid knows by their shape,
// the diamond (a choice), the cylinder (where data stands), the document and the cloud. Everything that changes with the
// shape is here, a row for each, and nowhere else: a new shape is a new row (Strategy pattern). A row says, for a card of
// the `width` and `height` given:
//   around(words)           the size that holds the words, `words` being `{ width, height }` as `measure` (holo.mjs) gives them
//   heightFor(width)        the least height of a card that wide, whatever its words, for a shape that keeps a proportion; none: the height
//                           comes from the words alone. At the width `around` gives it asks no more than the height `around` gives
//   inner(width, height, words)  the box, from the top left corner of the card, the words stand in; its width is the room they have:
//                           `around` gives the narrowest card whose room is the width of the words, rounded up
//   centred                 whether the words are centred in that box, else they stand at its top left
//   outline(width, height)  the points of its contour, closed, from the top left corner of the card; none: a rounded rectangle
//   details(width, height)  lines drawn inside the contour, each a list of points; none for most
//   judgedByOutline         whether the measures judge the card by its outline, which must be convex, since it leaves the corners of
//                           its box empty; else by the box
// An arrow lands on the outline, not on the box around it (arrow-ends.mjs).

export const PADDING = 16;

const RIM = 10;       // the height of the rim of the cylinder, half the height of the ellipse that closes it
const WAVE = 8;       // how far the bottom of the document rises and falls
const LOBES = 8;      // the bumps of the cloud
const STEPS = 24;     // the points of each curve of an outline
const DIAMOND_RATIO = 2;       // how many times wider than tall a diamond is: one for all, so a choice looks the same whatever its words
const DIAMOND_ROUNDING = 0.25; // how much of each side the rounding of a corner takes, as Excalidraw rounds its diamond
const DIAMOND_FILL = 1 - DIAMOND_ROUNDING / 4; // how much of the box of the diamond with sharp corners the rounded one fills
const CORNER_STEPS = 10;       // the points of each rounded corner: few, since the measures go round them all; even, so the middle one, the farthest out, is one

const rounded = (value) => Math.ceil(value);
const half = (value) => value / 2;

/** The points of the ellipse of the radii given, centred on (x, y), from the angle `from` to the angle `to`. */
const arc = ([x, y], [radiusX, radiusY], from, to) => Array.from({ length: STEPS + 1 }, (_, step) => {
  const angle = from + ((to - from) * step) / STEPS;
  return [x + radiusX * Math.cos(angle), y + radiusY * Math.sin(angle)];
});
const closed = (points) => [...points, points[0]];

/** The points `points` stretched so they touch the four sides of a box of `width` by `height`. */
function filling(points, width, height) {
  const [xs, ys] = [0, 1].map((axis) => points.map((point) => point[axis]));
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [across, down] = [Math.max(...xs) - left, Math.max(...ys) - top];
  return points.map(([x, y]) => [((x - left) / across) * width, ((y - top) / down) * height]);
}

/** The points of the convex polygon `corners` with each corner rounded as Excalidraw does: a Bézier curve drawn toward the corner from both its sides. */
const roundedPolygon = (corners) => corners.flatMap((corner, index) => {
  const [before, after] = [corners.at(index - 1), corners[(index + 1) % corners.length]];
  return Array.from({ length: CORNER_STEPS + 1 }, (_, step) => {
    const along = step / CORNER_STEPS;
    const [toBefore, toAfter] = [DIAMOND_ROUNDING * (1 - along) ** 3, DIAMOND_ROUNDING * along ** 3];
    return corner.map((value, axis) => value + toBefore * (before[axis] - value) + toAfter * (after[axis] - value));
  });
});
const ROUNDED_DIAMOND = filling(closed(roundedPolygon([[1, 0], [2, 1], [1, 2], [0, 1]])), 1, 1);

/** The words of a diamond with half a padding on each of their four sides, `[across, down]`: the corners of that box touch its slanting sides. */
const paddedInDiamond = ({ width, height }) => [rounded(width) + PADDING, rounded(height) + PADDING];

export const CARD_SHAPES = {
  plain: {
    around: ({ width, height }) => ({ width: rounded(width) + 2 * PADDING, height: height + 2 * PADDING }),
    inner: (width, height) => ({ x: PADDING, y: PADDING, width: width - 2 * PADDING, height: height - 2 * PADDING }),
    centred: false,
  },
  diamond: {
    around: (words) => {
      const [across, down] = paddedInDiamond(words);
      const height = rounded((DIAMOND_FILL * (across + DIAMOND_RATIO * down)) / DIAMOND_RATIO);
      return { width: rounded((DIAMOND_FILL * across) / (1 - (DIAMOND_FILL * down) / height)), height };
    },
    // Rounded down, since `around` rounds the width up, up to a pixel over the proportion.
    heightFor: (width) => Math.floor(width / DIAMOND_RATIO),
    // The higher the words, the nearer they reach to the top and the bottom, where the diamond is narrow. To the hundredth of a pixel.
    inner: (width, height, words) => {
      const [, down] = paddedInDiamond(words);
      const room = Math.round(100 * ((width / DIAMOND_FILL) * (1 - (DIAMOND_FILL * down) / height) - PADDING)) / 100;
      return { x: half(width - room), y: half(height - words.height), width: room, height: words.height };
    },
    centred: true,
    judgedByOutline: true,
    outline: (width, height) => ROUNDED_DIAMOND.map(([x, y]) => [x * width, y * height]),
  },
  cylinder: {
    around: ({ width, height }) => ({ width: rounded(width) + 2 * PADDING, height: rounded(height) + 3 * RIM + 12 }),
    inner: (width, height) => ({ x: PADDING, y: 2 * RIM + 6, width: width - 2 * PADDING, height: height - 3 * RIM - 12 }),
    centred: true,
    outline: (width, height) => closed([
      ...arc([half(width), RIM], [half(width), RIM], Math.PI, 2 * Math.PI),
      ...arc([half(width), height - RIM], [half(width), RIM], 0, Math.PI),
    ]),
    details: (width) => [arc([half(width), RIM], [half(width), RIM], 0, Math.PI)],
  },
  document: {
    around: ({ width, height }) => ({ width: rounded(width) + 2 * PADDING, height: rounded(height) + 2 * PADDING + 2 * WAVE }),
    inner: (width, height) => ({ x: PADDING, y: PADDING, width: width - 2 * PADDING, height: height - 2 * PADDING - 2 * WAVE }),
    centred: true,
    outline: (width, height) => closed([
      [0, 0], [width, 0],
      ...Array.from({ length: 2 * STEPS + 1 }, (_, step) => {
        const along = 1 - step / (2 * STEPS);
        return [width * along, height - WAVE + WAVE * Math.sin(2 * Math.PI * along)];
      }),
    ]),
  },
  cloud: {
    around: ({ width, height }) => ({ width: rounded((5 * (rounded(width) + PADDING)) / 3), height: rounded((5 * (rounded(height) + PADDING)) / 3) }),
    inner: (width, height) => ({ x: width / 5 + PADDING / 2, y: height / 5 + PADDING / 2, width: (3 * width) / 5 - PADDING, height: (3 * height) / 5 - PADDING }),
    centred: true,
    outline: (width, height) => closed(filling(Array.from({ length: 4 * LOBES * 3 }, (_, step) => {
      const angle = (2 * Math.PI * step) / (4 * LOBES * 3);
      const reach = 0.88 + 0.12 * Math.abs(Math.sin((LOBES * angle) / 2));
      return [half(width) + half(width) * reach * Math.cos(angle), half(height) + half(height) * reach * Math.sin(angle)];
    }), width, height)),
  },
};
