// The shapes a card can have: `plain`, the card of every drawing, and the diamond, a choice, which a reader of Mermaid knows by
// its shape. A thing known by sight is no card but a figure (figures.mjs). Everything that changes with the
// shape is here, a row for each, and nowhere else: a new shape is a new row (Strategy pattern). A row says, for a card of
// the `width` and `height` given:
//   around(words)           the size that holds the words, `words` being `{ width, height }` as `measure` (holo.mjs) gives them
//   heightFor(width)        the least height of a card that wide, whatever its words, for a shape that keeps a proportion; none: the height
//                           comes from the words alone. At the width `around` gives it asks no more than the height `around` gives
//   inner(width, height, words)  the box, from the top left corner of the card, the words stand in; its width is the room they have:
//                           `around` gives the narrowest card whose room is the width of the words, rounded up
//   centred                 whether the words are centred in that box, else they stand at its top left
//   outline(width, height)  the points of its contour, closed, from the top left corner of the card; none: a rounded rectangle

//   judgedByOutline         whether the measures judge the card by its outline, which must be convex, since it leaves the corners of
//                           its box empty; else by the box
// An arrow lands on the outline, not on the box around it (arrow-ends.mjs).

export const PADDING = 16;

const DIAMOND_RATIO = 2;       // how many times wider than tall a diamond is: one for all, so a choice looks the same whatever its words
const DIAMOND_ROUNDING = 0.25; // how much of each side the rounding of a corner takes, as Excalidraw rounds its diamond
const DIAMOND_FILL = 1 - DIAMOND_ROUNDING / 4; // how much of the box of the diamond with sharp corners the rounded one fills
const CORNER_STEPS = 10;       // the points of each rounded corner: few, since the measures go round them all; even, so the middle one, the farthest out, is one

const rounded = (value) => Math.ceil(value);
const half = (value) => value / 2;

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

/** The points of the outline of a card of `shape` that stands in `box`, on the page; undefined for a shape with none. */
export const outlineOn = (shape, box) => CARD_SHAPES[shape].outline?.(box.width, box.height).map(([across, down]) => [box.x + across, box.y + down]);
/** The box of a card of `shape` as the measures judge it: with the points of its outline when `judgedByOutline`. */
export const judgedBox = (shape, box) => (CARD_SHAPES[shape].judgedByOutline ? { ...box, outline: outlineOn(shape, box) } : box);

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
};
