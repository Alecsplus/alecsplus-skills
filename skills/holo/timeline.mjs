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
// (`wider:` the moment, with its width); a section whose name no longer fits widens on the right, `wider:` too, and the moments after
// it move away the same way (timeline-room.mjs); one that moves because a fence reaches further with no name grown is said `moved:`.
// Where a moment changed section, or a section is new between two, and a fence would then stand over a moment not its own or over
// another fence, the moments after the end of the section move away as far as a first drawing puts them, each said `moved:`; so do the
// ones after a moment that comes so near one on another row that the line would pass over the words of one, as far as it needs to pass
// under them (timeline-line.mjs). What a
// --move spoils the page refuses (refusals.mjs): the line over a word, a card over another or across a fence, a card in a fence that
// is not its section's.

import { DASHED_GRAY, INK } from './colors.mjs';
import { columnLines, placeColumns, readColumnLines } from './columns.mjs';
import { CARD_COLOR, cardHeight, cardWidth, measure } from './holo.mjs';
import { boxOf } from './sizes.mjs';
import { bounds } from './thing-room.mjs';
import { FENCE_SIDE, fenceBeside, fenceOf } from './timeline-fences.mjs';
import { LINE_BEFORE, lineThrough } from './timeline-line.mjs';
import { naturalLefts, roomOf } from './timeline-room.mjs';
import { TIMELINE_READS, readTimeline } from './timeline-text.mjs';
import { unseenInTimelineSaid } from './unseen-names.mjs';

const SIZES = { title: 18, moment: 16, event: 16 };

const TITLE_GAP = 20;
const WORDS_GAP = 16;
const EVENT_GAP = 24;
const CARD_GAP = 10;

/** The size of a moment as a column, from its words and its events: `{ width, height, words, dotAt, cards }`, `words` and each of the `cards` a box from the top left corner of the column, `dotAt` down from its top. */
function sizeOf({ text, events }) {
  const words = measure(text, SIZES.moment);
  const width = Math.max(words.width, ...events.map((event) => cardWidth(event, { size: SIZES.event })));
  const dotAt = words.height + WORDS_GAP;
  const cards = events.reduce((laid, event) => {
    const y = laid.length === 0 ? dotAt + EVENT_GAP : laid.at(-1).y + laid.at(-1).height + CARD_GAP;
    return [...laid, { event, x: 0, y, width, height: cardHeight(event, { size: SIZES.event }) }];
  }, []);
  return { width, height: cards.at(-1).y + cards.at(-1).height, words: { x: (width - words.width) / 2, y: 0, ...words }, dotAt, cards };
}


/**
 * The block laid out from the `columns` (`{ moment, x, y, placed, ... }` and its size, where each stands): `{ columns, fences, line, title, box }`:
 * the columns, each with how far the fence of its section goes beside it (`fenceBeside`), a fence for each section round its columns,
 * the points the line passes through (a dot in each column and a stretch before and after), the title above the highest thing, and the box the block takes.
 */
function layOut({ title, sections, moments }, columns) {
  const boxes = columns.map(boxOf);
  const fences = sections.map((section) => fenceOf(section, boxes.filter((_, index) => moments[index].section === section.name)));
  const line = lineThrough(columns);
  const around = bounds([...boxes, ...fences]);
  const written = title === undefined ? undefined : { text: title, x: around.x, y: around.y - TITLE_GAP - measure(title, SIZES.title).height, ...measure(title, SIZES.title) };
  const box = bounds([...boxes, ...fences, ...(written ? [written] : []), ...line.map(([x, y]) => ({ x, y, width: 0, height: 0 }))]);
  const fenced = columns.map((column, index) => ({ ...column, ...fenceBeside(column, fences.find(({ name }) => name === moments[index].section)) }));
  return { columns: fenced, fences, line, title: written, box };
}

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
  // The line before the first dot, a moment, or the fence round it.
  startOf: (boxes) => Math.min(boxes[0].x + boxes[0].width / 2 - LINE_BEFORE, ...boxes.map(({ x, fenceLeft }) => (fenceLeft === undefined ? x : x - FENCE_SIDE))),
  rowOfNew,
  roomOf,
  layOut,
};

/** The fence of a section drawn for its place on `page`. */
const drawFence = (page, { name, text, x, y, width, height }) => page.fence(x, y, width, height, text, { thing: { name, fence: null, placed: undefined } });

/** The column `column` drawn on `page`: its words, its dot, each of its events in a card. */
function drawColumn(page, { moment, width, words, dotAt, cards, x, y, placed }) {
  const thing = { name: moment.name, fence: moment.section, placed };
  page.text(x + words.x, y + words.y, moment.text, { size: SIZES.moment, color: DASHED_GRAY, thing });
  page.dot(x + width / 2, y + dotAt, { name: moment.name });
  cards.forEach((card) => page.card(x + card.x, y + card.y, card.width, card.event, { color: CARD_COLOR, size: SIZES.event, thing }));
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
  unseenNameSaid: unseenInTimelineSaid,
  names: ({ moments }) => moments.map(({ name }) => name),
  readPositions: (lines, named) => readColumnLines(lines, named, MOMENTS),
  place: (read, options) => placeColumns(MOMENTS, read, options),
  draw: drawTimeline,
};
