// The drawer of a timeline block of a holo text: it places the block `timeline-text.mjs` reads and draws it, by the contract
// at the top of drawers.mjs. It is drawn by hand with the signs of holo (strada A of the prototype): the moments in a row
// from left to right on a line drawn by hand, a dot for each, its words above the dot and its events in cards one under the
// other below it; a section is a fence round its moments, the title is written above everything.
//
// A moment is a column: its words, its dot and its cards, as wide as the widest of its words and its cards, so no word covers
// another and no card is wider than its column. The columns stand in the order of the text a gap apart, the sections a gap
// apart too, each fence as wide as its moments and as its name.
//
// What a moment saves is where its column stands (`kind: 'moment'`, columns.mjs): `--move <moment> <x> <y>` puts its words,
// its dot and its cards there, the line goes through the dot where it is, and it stays there in the drawings after. A fence
// follows its moments, and so does the title. A moment new in the text stands beside the one before it, on the row of the nearest saved one of its section
// (the one before it, else the one after it; with none in its section the one before it in the text, with none the top row), as far as a first drawing puts them, said provisional, and the moments after it move away to stand as far from it as a first drawing puts
// them. Drawn again, a column whose words grew widens from its middle, its dot where it was,
// and the moments on its two sides move away keeping the distance they had, at most the one a first drawing gives them
// (`wider:` the moment, with its width). What a --move spoils the page refuses (refusals.mjs): the line over a word, a card
// over another or across a fence, a card in a fence that is not its section's.

import { columnLines, isNew, placeColumns, readColumnLines } from './columns.mjs';
import { CARD_COLOR, cardHeight, cardWidth, fenceLabelBox, measure } from './holo.mjs';
import { bounds } from './layout.mjs';
import { TIMELINE_READS, readTimeline } from './timeline-text.mjs';

const SIZES = { title: 18, moment: 16, event: 16 };
const INK = '#e6e6e6';
const GRAY = '#9a9a9a';
const TITLE_GAP = 20;
const WORDS_GAP = 16;
const EVENT_GAP = 24;
const CARD_GAP = 10;
const COLUMN_GAP = 24;
const SECTION_GAP = 36;
const FENCE_SIDE = 18;
const FENCE_TOP_GAP = 12;
const FENCE_BOTTOM = 16;
const LINE_BEFORE = 24;
const LINE_AFTER = 40;
const FENCE_COLOR = '#1f4e8c';

/** The size of a moment as a column, from its words and its events: `{ width, height, wordsWidth, dotAt, cards }`, `dotAt` and each card's `top` down from the top of the column. */
function sizeOf({ text, events }) {
  const words = measure(text, SIZES.moment);
  const width = Math.max(words.width, ...events.map((event) => cardWidth(event, { size: SIZES.event })));
  const dotAt = words.height + WORDS_GAP;
  const cards = events.reduce((laid, event) => {
    const top = laid.length === 0 ? dotAt + EVENT_GAP : laid.at(-1).top + laid.at(-1).height + CARD_GAP;
    return [...laid, { event, top, height: cardHeight(event, { size: SIZES.event }) }];
  }, []);
  return { width, height: cards.at(-1).top + cards.at(-1).height, wordsWidth: words.width, wordsHeight: words.height, dotAt, cards };
}

/** The room a fence needs for its name: how far its left edge is from its right edge at least. */
const nameRoom = (text) => { const { x, width } = fenceLabelBox(text); return x + width + x; };

/** The fence round the columns `held` (each `{ x, y, width, height }`) of the section `{ name, text }`, wide enough for its words. */
function fenceOf({ name, text }, held) {
  const { y, height } = fenceLabelBox(text);
  const around = bounds(held);
  const top = around.y - (y + height + FENCE_TOP_GAP);
  return { name, text, x: around.x - FENCE_SIDE, y: top, width: Math.max(around.width + 2 * FENCE_SIDE, nameRoom(text)), height: around.y + around.height + FENCE_BOTTOM - top };
}

/** The runs of moments of one section, each `[from, to)` by index, in the order of the text. */
const runsOf = (moments) => moments.reduce((runs, { section }, index) => (index > 0 && moments[index - 1].section === section
  ? [...runs.slice(0, -1), [runs.at(-1)[0], index + 1]] : [...runs, [index, index + 1]]), []);

/** Where across the text alone puts the left of the `columns`, one for each moment in the order of the text: a gap apart, the sections each with room for its fence. */
function naturalLefts({ moments, sections }, columns) {
  const lefts = [];
  let cursor = 0;
  for (const [from, to] of runsOf(moments)) {
    const { section } = moments[from];
    const left = cursor + (section === undefined ? 0 : FENCE_SIDE);
    cursor = left;
    for (let index = from; index < to; index += 1) {
      lefts[index] = cursor;
      cursor += columns[index].width + COLUMN_GAP;
    }
    const right = cursor - COLUMN_GAP;
    const needed = section === undefined ? 0 : nameRoom(sections.find(({ name }) => name === section).text);
    cursor = (section === undefined ? right : Math.max(right + FENCE_SIDE, left - FENCE_SIDE + needed)) + SECTION_GAP;
  }
  return lefts;
}

/**
 * The block laid out from the `columns` (`{ moment, x, y, placed, ... }` and its size, where each stands): `{ columns, fences, line, title, box }`:
 * a fence for each section round its columns, the points the line passes through (a dot in each column and a stretch before and after),
 * the title above the highest thing, and the box the block takes.
 */
function layOut({ title, sections, moments }, columns) {
  const boxes = columns.map(({ x, y, width, height }) => ({ x, y, width, height }));
  const fences = sections.map((section) => fenceOf(section, boxes.filter((_, index) => moments[index].section === section.name)));
  const dots = columns.map(({ x, y, anchor, dotAt }) => [x + anchor, y + dotAt]);
  const line = [[dots[0][0] - LINE_BEFORE, dots[0][1]], ...dots, [dots.at(-1)[0] + LINE_AFTER, dots.at(-1)[1]]];
  const around = bounds([...boxes, ...fences]);
  const written = title === undefined ? undefined : { text: title, x: around.x, y: around.y - TITLE_GAP - measure(title, SIZES.title).height, ...measure(title, SIZES.title) };
  const box = bounds([...boxes, ...fences, ...(written ? [written] : []), ...line.map(([x, y]) => ({ x, y, width: 0, height: 0 }))]);
  return { columns, fences, line, title: written, box };
}


/** How much wider `column` is than the drawing before saved it (none for a new one). */
const growthOf = (column) => (isNew(column) ? 0 : column.width - column.saved.width);

/**
 * The row a new moment stands on: that of the nearest moment in its own section that has one, the one before it, else the one after it;
 * with none in its section, that of the one before it in the text; with none, `highest`.
 */
function rowOfNew({ columns, rows, index, highest }) {
  const near = rows.flatMap((row, at) => (row === undefined || at === index ? [] : [{ row, at, same: columns[at].moment.section === columns[index].moment.section }]));
  const found = near.filter(({ at, same }) => same && at < index).at(-1) ?? near.find(({ at, same }) => same && at > index) ?? near.filter(({ at }) => at < index).at(-1);
  return found?.row ?? highest;
}

// The moments as columns (columns.mjs): each as wide as its words and its cards, its dot in its middle.
const MOMENTS = {
  column: 'moment',
  unbent: 'a timeline has no arrow to bend',
  kinds: ['moment'],
  saves: 'a timeline saves where each moment stands',
  columnsOf: ({ moments }) => moments.map((moment) => { const size = sizeOf(moment); return { name: moment.name, kind: 'moment', moment, ...size, anchor: size.width / 2 }; }),
  naturalLefts,
  leftIn: (column, box) => box.x - (column.width - box.width) / 2,
  rowOfNew,
  roomOf: (read, { columns, gaps, natural }) => ({
    least: gaps.map((gap, index) => (isNew(columns[index]) || isNew(columns[index + 1])
      ? natural[index] : Math.min(gap + (growthOf(columns[index]) + growthOf(columns[index + 1])) / 2, natural[index]))),
    fixed: columns.map((column) => isNew(column) || growthOf(column) > 0),
    said: columns.flatMap((column) => (growthOf(column) > 0 ? [`wider: ${column.name}, ${column.width} px so its words fit`] : [])),
  }),
  layOut,
};

/** The fence of a section drawn for its place on `page`. */
const drawFence = (page, { name, text, x, y, width, height }) => page.fence(x, y, width, height, text, { color: FENCE_COLOR, thing: { name, fence: null, placed: undefined } });

/** The column `column` drawn on `page`: its words, its dot, each of its events in a card. */
function drawColumn(page, { moment, width, wordsWidth, dotAt, cards, x, y, placed }) {
  const thing = { name: moment.name, fence: moment.section, placed };
  page.text(x + (width - wordsWidth) / 2, y, moment.text, { size: SIZES.moment, color: GRAY, thing });
  page.dot(x + width / 2, y + dotAt, { name: moment.name });
  cards.forEach(({ event, top }) => page.card(x, y + top, width, event, { color: CARD_COLOR, size: SIZES.event, thing }));
}

/** The timeline placed by `placeColumns` drawn on `page`: the positions of its moments, what it says, and no crossing it has been told of. */
function drawTimeline({ columns, fences, line, title, said }, page) {
  fences.forEach((fence) => drawFence(page, fence));
  page.trace(line, { color: INK, width: 2, name: title?.text ?? 'timeline', placed: columns.flatMap(({ placed }) => placed ?? []) });
  columns.forEach((column) => drawColumn(page, column));
  if (title !== undefined) page.text(title.x, title.y, title.text, { size: SIZES.title });
  return { positions: columnLines(columns), saying: said, seen: [] };
}

/** The drawer of a timeline block, by the contract at the top of drawers.mjs. */
export const timelineDrawer = {
  reads: TIMELINE_READS,
  read: readTimeline,
  names: ({ moments }) => moments.map(({ name }) => name),
  readPositions: (lines, named) => readColumnLines(lines, named, MOMENTS),
  place: (read, options) => placeColumns(MOMENTS, read, options),
  draw: drawTimeline,
};
