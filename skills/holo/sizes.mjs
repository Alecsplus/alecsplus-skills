// How much room what a page draws takes, known before drawing it: who places a thing asks here, and the page (holo.mjs) draws
// with the same sizes.
import { CARD_SHAPES, PADDING } from './card-shapes.mjs';
import { strokesBox } from './figure-strokes.mjs';

const CHARACTER_WIDTH = 0.55;
export const LINE_HEIGHT = 1.25;
export const CORNER_INSET = 12;
export const CORNER_SIZE = 13;
export const FIGURE = { head: 16, arms: 22, armsFrom: -4, armsTo: 20, hips: 34, feet: 46 };
export const BURST = { rays: 12, outer: 26, inner: 7, shortBy: 6, color: '#d97757' };
export const DOT_RADIUS = 7;
export const RING_RADIUS = 11;
/** How wide and tall `page.dot` and `page.bullseye` draw their mark. */
export const DOT_SIZE = 2 * DOT_RADIUS;
export const BULLSEYE_SIZE = 2 * RING_RADIUS;
export const CAPTION_SIZE = 15;
export const SLOT_SIZE = 14;
/** Titles are written larger than the words of a card (18), the title of a block the largest; its subtitle smaller than them. */
export const FENCE_LABEL_SIZE = 20;
export const BLOCK_TITLE_SIZE = 30;
export const BLOCK_SUBTITLE_SIZE = 16;
/** Between the title `page.blockTitle` writes and what its block draws; under a subtitle, as small as the words of a thing, more, so it is not read as one. */
const BLOCK_TITLE_GAP = 10;
const BLOCK_SUBTITLE_GAP = 24;
/** Between a figure and its name under it. */
export const FIGURE_NAME_GAP = 8;

/** The width and height a text takes at a size: 0.55 × size per character of its longest line, 1.25 × size per line. */
export function measure(text, size) {
  const lines = text.split('\n');
  const longest = Math.max(...lines.map((line) => line.length));
  return { width: CHARACTER_WIDTH * size * longest, height: LINE_HEIGHT * size * lines.length };
}

/**
 * How tall `page.card` draws a card with this text, corner word, size and shape (a key of `CARD_SHAPES`), known before drawing it: as its words
 * need, or as its shape asks at that `width` when it is taller; with no `width`, the narrowest that holds the words.
 */
export function cardHeight(content, { corner, size = 18, shape = 'plain', width = 0 } = {}) {
  const { around, heightFor = () => 0 } = CARD_SHAPES[shape];
  const cornerHeight = corner ? measure(corner, CORNER_SIZE).height : 0;
  return Math.max(around(measure(content, size)).height, heightFor(width)) + cornerHeight;
}

/** The narrowest card of that shape that holds its text and its corner word, in whole pixels. */
export function cardWidth(content, { corner, size = 18, shape = 'plain' } = {}) {
  const forText = CARD_SHAPES[shape].around(measure(content, size)).width;
  return corner ? Math.max(forText, Math.ceil(measure(corner, CORNER_SIZE).width) + PADDING + CORNER_INSET) : forText;
}

/** The smallest dashed box `page.slot` needs for its words, padded as a card. */
export function slotSize(content) {
  const { width, height } = measure(content, SLOT_SIZE);
  return { width: Math.ceil(width) + 2 * PADDING, height: Math.ceil(height) + 2 * PADDING };
}

/** The box of an element, or of anything placed as one: where it stands and how big it is, and nothing else. */
export const boxOf = ({ x, y, width, height }) => ({ x, y, width, height });

export const fenceLabelAt = (x, y) => [x + 14, y + 10];

/** Where `page.fence` writes its label, as a box relative to the fence's top left corner. */
export function fenceLabelBox(label) {
  const [x, y] = fenceLabelAt(0, 0);
  return { x, y, ...measure(label, FENCE_LABEL_SIZE) };
}

/** The width and height of the words `page.blockTitle` writes: the `title`, and under it the `subtitle`, when there is one. */
function blockTitleWords(title, subtitle) {
  const name = measure(title, BLOCK_TITLE_SIZE);
  const under = subtitle === undefined ? { width: 0, height: 0 } : measure(subtitle, BLOCK_SUBTITLE_SIZE);
  return { width: Math.max(name.width, under.width), height: name.height + under.height };
}

/** The room `page.blockTitle` takes above a block for its `title` and its `subtitle`: as tall as their words, and the gap below them. */
export const blockTitleRoom = (title, subtitle) => blockTitleWords(title, subtitle).height + (subtitle === undefined ? BLOCK_TITLE_GAP : BLOCK_SUBTITLE_GAP);

/** The box of the room `page.blockTitle` takes for its `title` and `subtitle` above a block whose top left corner is (x, y). */
export const blockTitleBox = (title, x, y, subtitle) => {
  const height = blockTitleRoom(title, subtitle);
  return { x, y: y - height, width: blockTitleWords(title, subtitle).width, height };
};

export const personCaptionAt = (x, y, caption) => [x + 30, y + FIGURE.head / 2 - measure(caption, CAPTION_SIZE).height / 2];
export const claudeCaptionEnd = (x, y) => [x - BURST.outer - 8, y - 9];

/** Where `page.person(x, y, caption)` draws, as boxes relative to (x, y): its figure, then its caption if it has one. */
export function personParts(caption) {
  const { head, armsFrom, armsTo, feet } = FIGURE;
  const figure = { x: armsFrom, y: 0, width: armsTo - armsFrom, height: feet };
  if (!caption) return [figure];
  const [left, top] = personCaptionAt(0, 0, caption);
  return [figure, { x: left, y: top, ...measure(caption, CAPTION_SIZE) }];
}

/** Where `page.claude(x, y, caption)` draws, as boxes relative to (x, y): its burst, then its caption. */
export function claudeParts(caption) {
  const { outer } = BURST;
  const [right, top] = claudeCaptionEnd(0, 0);
  const words = measure(caption, CAPTION_SIZE);
  return [{ x: -outer, y: -outer, width: 2 * outer, height: 2 * outer }, { x: right - words.width, y: top, ...words }];
}

const borderOf = ({ x, y, width, height }) => [[x, y], [x + width, y], [x + width, y + height], [x, y + height], [x, y]];

/**
 * Where `page.figure(x, y, strokes, caption)` draws, as boxes relative to (x, y), each with the `lines` an arrow lands on: the figure, with its
 * strokes, then its caption, centred under it, with the border of its words. The box of the caption starts where the figure ends, above
 * its words: no arrow passes between the two, and none lands there.
 */
export function figureParts(strokes, caption) {
  const figure = strokesBox(strokes);
  const size = measure(caption, CAPTION_SIZE);
  const bottom = figure.y + figure.height;
  const words = { x: figure.x + (figure.width - size.width) / 2, y: bottom + FIGURE_NAME_GAP, ...size };
  return [
    { ...figure, lines: strokes.map(({ points }) => points) },
    { ...words, y: bottom, height: FIGURE_NAME_GAP + words.height, lines: [borderOf(words)] },
  ];
}

/** How tall a row of `page.legend` is: its sample, a small card, with its words beside it. */
export const LEGEND_ROW_HEIGHT = 26;
export const LEGEND_ROW_GAP = 12;
export const LEGEND_SAMPLE_WIDTH = 60;
/** How far from the left of a legend its words start: past the sample and the room after it. */
export const LEGEND_LABEL_INSET = LEGEND_SAMPLE_WIDTH + 16;
export const LEGEND_LABEL_SIZE = 16;

/** How tall `page.legend` draws a legend of `rows` rows. */
export const legendHeight = (rows) => rows * (LEGEND_ROW_HEIGHT + LEGEND_ROW_GAP) - LEGEND_ROW_GAP;

/** The width and height `page.legend` takes for these items. */
export function legendSize(items) {
  const width = LEGEND_LABEL_INSET + Math.max(...items.map(({ text: label }) => measure(label, LEGEND_LABEL_SIZE).width));
  return { width, height: legendHeight(items.length) };
}
