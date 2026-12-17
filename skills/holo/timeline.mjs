// The drawer of a timeline block of a holo text: it places the block `timeline-text.mjs` reads and draws it, by the contract
// at the top of flowchart.mjs. It is drawn by hand with the signs of holo (strada A of the prototype): the moments in a row
// from left to right on a line drawn by hand, a dot for each, its words above the dot and its events in cards one under the
// other below it; a section is a fence round its moments, the title is written above everything.
//
// A moment is a column: its words, its dot and its cards, as wide as the widest of its words and its cards, so no word covers
// another and no card is wider than its column. The columns stand in the order of the text a gap apart, the sections a gap
// apart too, each fence as wide as its moments and as its name.
//
// What a moment saves is where its column stands (`kind: 'moment'`, flowchart-positions.mjs): `--move <moment> <x> <y>` puts
// its words, its dot and its cards there, the line goes through the dot where it is, and it stays there in the drawings
// after. A fence follows its moments, and so does the title. A moment new in the text stands beside the one before it, said
// provisional. What a --move spoils the page refuses (refusals.mjs): the line over a word, a card over another or across a
// fence, a card in a fence that is not its section's.

import { placedBy, readColumnLines } from './columns.mjs';
import { positionsShifted } from './flowchart-positions.mjs';
import { CARD_COLOR, cardHeight, cardWidth, fenceLabelBox, measure } from './holo.mjs';
import { ORIGIN, bounds } from './layout.mjs';
import { Refusal } from './refusals.mjs';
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
const ALONE = { x: ORIGIN, y: ORIGIN };
const NOT_SHIFTED = { x: 0, y: 0 };
const MOMENT_KINDS = ['moment'];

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

/** Where the text alone puts the columns, `{ x, y: 0 }` for each moment in the order of the text: a gap apart, the sections each with room for its fence. */
function naturalPlaces(moments, sections, sizes) {
  const places = [];
  let cursor = 0;
  for (const [from, to] of runsOf(moments)) {
    const { section } = moments[from];
    const left = cursor + (section === undefined ? 0 : FENCE_SIDE);
    cursor = left;
    for (let index = from; index < to; index += 1) {
      places[index] = { x: cursor, y: 0 };
      cursor += sizes[index].width + COLUMN_GAP;
    }
    const right = cursor - COLUMN_GAP;
    const needed = section === undefined ? 0 : nameRoom(sections.find(({ name }) => name === section).text);
    cursor = (section === undefined ? right : Math.max(right + FENCE_SIDE, left - FENCE_SIDE + needed)) + SECTION_GAP;
  }
  return places;
}

/**
 * The block laid out from the `columns` (`{ moment, size, x, y, placed }`, where each stands): `{ columns, fences, line, title, box }`:
 * a fence for each section round its columns, the points the line passes through (a dot in each column and a stretch before and after),
 * the title above the highest thing, and the box the block takes.
 */
function layOut({ title, sections, moments }, columns) {
  const boxes = columns.map(({ x, y, size }) => ({ x, y, width: size.width, height: size.height }));
  const fences = sections.map((section) => fenceOf(section, boxes.filter((_, index) => moments[index].section === section.name)));
  const dots = columns.map(({ x, y, size }) => [x + size.width / 2, y + size.dotAt]);
  const line = [[dots[0][0] - LINE_BEFORE, dots[0][1]], ...dots, [dots.at(-1)[0] + LINE_AFTER, dots.at(-1)[1]]];
  const around = bounds([...boxes, ...fences]);
  const written = title === undefined ? undefined : { text: title, x: around.x, y: around.y - TITLE_GAP - measure(title, SIZES.title).height, ...measure(title, SIZES.title) };
  const box = bounds([...boxes, ...fences, ...(written ? [written] : []), ...line.map(([x, y]) => ({ x, y, width: 0, height: 0 }))]);
  return { columns, fences, line, title: written, box };
}

/** The columns of the moments of `read` where the text alone puts them, the box of the block with its top left corner at `corner`. */
function firstColumns(read, sizes, corner) {
  const places = naturalPlaces(read.moments, read.sections, sizes);
  const local = read.moments.map((moment, index) => ({ moment, size: sizes[index], ...places[index], saved: false }));
  const { box } = layOut(read, local);
  return local.map((column) => ({ ...column, x: column.x + corner.x - box.x, y: column.y + corner.y - box.y }));
}

/** The columns as the drawing before stood them (`saved`, as `readPositions` gives them, already shifted); each new one beside the one before it, the first beside the one after it. */
function savedColumns(read, sizes, saved) {
  const columns = read.moments.map((moment, index) => {
    const box = saved.boxes.get(moment.name);
    return { moment, size: sizes[index], x: box?.x, y: box?.y, saved: box !== undefined };
  });
  columns.forEach((column, index) => {
    const before = columns[index - 1];
    if (!column.saved && before?.x !== undefined) Object.assign(column, { x: before.x + before.size.width + COLUMN_GAP, y: before.y });
  });
  for (let index = columns.length - 2; index >= 0; index -= 1) {
    const after = columns[index + 1];
    if (columns[index].x === undefined) Object.assign(columns[index], { x: after.x - columns[index].size.width - COLUMN_GAP, y: after.y });
  }
  return columns;
}

/** Throws the Refusal of a hand a timeline does not take: a bend (it has no arrow) and a size for a moment. */
function assertHandsTaken({ moves, bends }) {
  const sized = moves.find(({ size }) => size.length > 0);
  if (bends.length > 0) throw new Refusal('draw.mjs did not bend anything: a timeline has no arrow to bend');
  if (sized !== undefined) throw new Refusal(`draw.mjs did not move anything: "${sized.name}" is a moment: it takes x and y`);
}

/**
 * The block `read` (as `readTimeline` gives it) placed on the page, by the contract at the top of flowchart.mjs: the moments where the
 * drawing before (`before`, as `readPositions` gives it) put them as far `shift` as the page asks, the new ones beside the one before;
 * else, with no moment saved, as the text puts them with the top left corner of the block where the page saw it (`stood`) or at `at`;
 * then moved by each of the `moves` of the hands, in order. `{ columns, fences, line, title, box, beneathTitle, said }`: the
 * title of the block stands on the corner of its box, with no label.
 */
function placeTimeline(read, { before, stood, shift = NOT_SHIFTED, at = ALONE, hands: { moves = [], bends = [] } = {}, movedBy, handsElsewhere = false }) {
  assertHandsTaken({ moves, bends });
  const sizes = read.moments.map(sizeOf);
  const saved = before === undefined ? undefined : positionsShifted(before, shift);
  const standing = saved !== undefined && read.moments.some(({ name }) => saved.boxes.has(name));
  const corner = stood === undefined ? at : { x: stood.x + shift.x, y: stood.y + shift.y };
  const starting = standing ? savedColumns(read, sizes, saved) : firstColumns(read, sizes, corner);
  const handed = handsElsewhere || movedBy !== undefined || moves.length > 0;
  const columns = moves.reduce((placed, { name, x, y }) => placed.map((column) => (column.moment.name === name ? { ...column, x, y } : column)), starting)
    .map((column) => ({ ...column, placed: placedBy(column.moment.name, { moves, movedBy, handed, saved: column.saved }) }));
  const said = standing ? columns.flatMap(({ moment, saved: kept }, index) => (kept ? []
    : [`new: ${moment.name}, in a provisional place beside ${(columns[index - 1] ?? columns[index + 1]).moment.name}`])) : [];
  const laid = layOut(read, columns);
  return { ...laid, beneathTitle: { x: laid.box.x, y: laid.box.y, labels: [] }, said };
}

/** The fence of a section drawn for its place on `page`. */
const drawFence = (page, { name, text, x, y, width, height }) => page.fence(x, y, width, height, text, { color: FENCE_COLOR, thing: { name, fence: null, placed: undefined } });

/** The column `column` drawn on `page`: its words, its dot, each of its events in a card. */
function drawColumn(page, { moment, size, x, y, placed }) {
  const thing = { name: moment.name, fence: moment.section, placed };
  page.text(x + (size.width - size.wordsWidth) / 2, y, moment.text, { size: SIZES.moment, color: GRAY, thing });
  page.dot(x + size.width / 2, y + size.dotAt, { name: moment.name });
  size.cards.forEach(({ event, top }) => page.card(x, y + top, size.width, event, { color: CARD_COLOR, size: SIZES.event, thing }));
}

/** The timeline placed by `placeTimeline` drawn on `page`: the positions of its moments, what it says, and no crossing it has been told of. */
function drawTimeline({ columns, fences, line, title, said }, page) {
  fences.forEach((fence) => drawFence(page, fence));
  page.trace(line, { color: INK, width: 2, name: title?.text ?? 'timeline', placed: columns.flatMap(({ placed }) => placed ?? []) });
  columns.forEach((column) => drawColumn(page, column));
  if (title !== undefined) page.text(title.x, title.y, title.text, { size: SIZES.title });
  return {
    positions: columns.map(({ moment, x, y, size }) => ({ name: moment.name, kind: 'moment', x, y, width: size.width, height: size.height })),
    saying: said,
    seen: [],
  };
}

/** The drawer of a timeline block, by the contract at the top of flowchart.mjs. */
export const timelineDrawer = {
  reads: TIMELINE_READS,
  read: readTimeline,
  names: ({ moments }) => moments.map(({ name }) => name),
  readPositions: (lines, named) => readColumnLines(lines, named, { kinds: MOMENT_KINDS, saved: 'a timeline saves where each moment stands' }),
  place: placeTimeline,
  draw: drawTimeline,
};
