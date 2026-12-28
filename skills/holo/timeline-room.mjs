// Where the moments of a timeline stand across, as columns.mjs asks it of a kind of columns: `naturalLefts`, where the text alone
// puts them, and `roomOf`, how near they may stand drawn again, now that their words, or the names of their sections, grew, or that a
// moment stands in another section than it did.
//
// A section takes the room of its fence (timeline-fences.mjs), and the moments after it stand clear of the fence.

import { SAME, isNew, spread } from './columns.mjs';
import { overlaps } from './strokes.mjs';
import { FENCE_SIDE, fenceBefore, fenceOf, isFenceOver, isFenced, isSameFence, nameRoom } from './timeline-fences.mjs';
import { clearOfWords, nearUnderLine } from './timeline-line.mjs';

const COLUMN_GAP = 24;
const SECTION_GAP = 36;

/** The runs of moments of one section, each `[from, to)` by index, in the order of the text. */
const runsOf = (moments) => moments.reduce((runs, { section }, index) => (index > 0 && moments[index - 1].section === section
  ? [...runs.slice(0, -1), [runs.at(-1)[0], index + 1]] : [...runs, [index, index + 1]]), []);

/** Where across the text alone puts the left of the `columns`, one for each moment in the order of the text: a gap apart, the sections each with room for its fence. */
export function naturalLefts({ moments, sections }, columns) {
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

/** How much wider `column` is than the drawing before saved it (none for a new one). */
const growthOf = (column) => (isNew(column) ? 0 : column.width - column.saved.width);

/** How wide boxes of these `widths` stand together, each hanging on its middle, the middles `gaps` apart. */
function spanOf(widths, gaps) {
  const middles = gaps.reduce((known, gap) => [...known, known.at(-1) + gap], [0]);
  const sides = widths.flatMap((width, index) => [middles[index] - width / 2, middles[index] + width / 2]);
  return Math.max(...sides) - Math.min(...sides);
}

/** The boxes the drawing before saved of `columns`, none of a new one. */
const boxesOf = (columns) => columns.flatMap(({ saved }) => saved ?? []);

/**
 * Whether the section that holds the `columns` `[from, to)` was not in the drawing before, as far as the boxes saved tell: the fence it
 * saved round one of them was also round a moment of another section, or it had fences and none round any of them.
 */
function isBorn(columns, [from, to]) {
  const held = boxesOf(columns.slice(from, to));
  const others = boxesOf([...columns.slice(0, from), ...columns.slice(to)]);
  return others.some((other) => held.some((box) => isSameFence(box, other))) || (others.some(isFenced) && !held.some(isFenced));
}

/**
 * What the name of a section, that asks its fence to be `asks` wide, takes past the moments it holds, the `columns` `[from, to)`: how much
 * `further` past them the fence goes than in the drawing before, and how much `beyondNatural`, than where the text alone puts them; with
 * `grew`, whether the name made the fence wider than it was, `isBorn`, whether the drawing before had no such section, and `holds`,
 * whether the fence is too narrow for the name if its moments come nearer. The distances between the moments are `natural` as the text
 * alone puts them, `least` as near as they may come and `apart` as far as they stand if none comes nearer.
 */
function sectionNow({ name, asks }, columns, [from, to], { natural, least, apart }) {
  const held = columns.slice(from, to);
  const pastAt = (distances) => Math.max(0, asks - (spanOf(held.map(({ width }) => width), distances.slice(from, to - 1)) + 2 * FENCE_SIDE));
  const past = pastAt(apart);
  const boxes = boxesOf(held);
  const before = boxes.length === 0 ? { width: asks, past } : fenceBefore(boxes);
  const further = past - before.past;
  return {
    name, asks, from, last: to - 1,
    further: Math.abs(further) < SAME ? 0 : further,
    beyondNatural: past - pastAt(natural),
    grew: past > 0 && asks > before.width + SAME,
    isBorn: isBorn(columns, [from, to]),
    holds: pastAt(least) > 0,
  };
}

const NO_NAME = { further: 0, beyondNatural: 0 };

/**
 * How near the moments may stand for what grew, words and names: two neighbours as far apart as they were and as much more as they grew,
 * or as the fence of the section that ends between them goes further past its moments, at most as far as the text alone puts them; a new
 * one as the text alone puts it. A moment that grew, or a section whose fence goes further, stays; what grew is said wider, and
 * `leastSaid` leaves out how much further the other fences go, which no line of `said` tells, and the fence of a section just born, whose
 * line tells nothing to who never saw it narrower. `usual` is how far apart the text alone puts each two, past the fence as it stands now.
 */
function roomOfGrown(read, { columns, gaps, natural }) {
  const usualPast = (index, { beyondNatural }) => natural[index] + beyondNatural;
  const nearest = (index, name) => {
    const [one, other] = [columns[index], columns[index + 1]];
    const usual = usualPast(index, name);
    return isNew(one) || isNew(other) ? usual : Math.min(gaps[index] + (growthOf(one) + growthOf(other)) / 2 + name.further, usual);
  };
  const least = gaps.map((_, index) => nearest(index, NO_NAME));
  const apart = gaps.map((gap, index) => Math.max(gap, least[index]));
  const sections = runsOf(read.moments).filter(([from]) => read.moments[from].section !== undefined).map((run) => {
    const { name, text } = read.sections.find((section) => section.name === read.moments[run[0]].section);
    return sectionNow({ name, asks: nameRoom(text) }, columns, run, { natural, least, apart });
  });
  const endingAt = (index, among = sections) => among.find(({ last }) => last === index);
  const heldApart = (index) => sections.some(({ from, last, holds }) => holds && from <= index && index < last);
  const leastWith = (among) => gaps.map((_, index) => (heldApart(index) ? apart[index] : nearest(index, endingAt(index, among) ?? NO_NAME)));
  const wider = [...columns.filter((column) => growthOf(column) > 0), ...sections.filter(({ grew }) => grew).map(({ name, asks }) => ({ name, width: asks }))];
  return {
    least: leastWith(sections),
    leastSaid: leastWith(sections.map((section) => (section.grew && !section.isBorn ? section : { ...section, further: Math.min(0, section.further) }))),
    usual: gaps.map((_, index) => usualPast(index, endingAt(index) ?? NO_NAME)),
    fixed: columns.map((column, index) => isNew(column) || growthOf(column) > 0 || endingAt(index)?.further > 0),
    said: wider.map(({ name, width }) => `wider: ${name}, ${width} px so its words fit`),
  };
}

/** `room` with the two neighbours at each index of `parted` as far apart as it says, a Map, the first of the two kept where it stands. */
const roomParted = (room, parted) => ({
  ...room,
  least: room.least.map((distance, index) => parted.get(index) ?? distance),
  fixed: room.fixed.map((stays, index) => stays || parted.has(index)),
});

/**
 * Whether the moments of the columns `one` and those of `other` had each a fence of their own in the drawing before: no section line is
 * new between them.
 */
const hadFencesApart = (one, other) => boxesOf(one).every((box) => boxesOf(other).every((beside) => isFenced(box) && isFenced(beside) && !isSameFence(box, beside)));

/**
 * The indexes of the last moment of each run of one section that stands between a fence and what it stands over, with the `columns` where
 * they stand (`x`, `y`): the words or a card of a moment not its own, or the fence of a section after it that it had not beside it in the
 * drawing before. Two fences that were there already stand as a --move left them, and so does one that only a moment the command puts
 * (`put`) brings under the one before it: to part them moves the others and not that one.
 */
function endsUnderFences({ moments, sections }, columns) {
  const runs = runsOf(moments).map(([from, to]) => {
    const held = columns.slice(from, to);
    const things = held.flatMap(({ x, y, words, cards }) => [words, ...cards].map((box) => ({ ...box, x: x + box.x, y: y + box.y })));
    const fencesRound = (some) => (some.length === 0 ? [] : sections.filter(({ name }) => name === moments[from].section).map((section) => fenceOf(section, some)));
    return { last: to - 1, held, things, fences: fencesRound(held), fencesLeft: fencesRound(held.filter(({ put }) => put === undefined)) };
  });
  const standsOver = (one, other) => one.fences.some((fence) => other.things.some((thing) => overlaps(fence, thing)));
  const fencesMeet = (one, after) => !hadFencesApart(one.held, after.held) && one.fences.some((fence) => after.fencesLeft.some((other) => isFenceOver(fence, other)));
  const meet = (one, after) => standsOver(one, after) || standsOver(after, one) || fencesMeet(one, after);
  return runs.filter((_, at) => runs.slice(0, at + 1).some((one) => runs.slice(at + 1).some((other) => meet(one, other)))).map(({ last }) => last);
}

/**
 * How near the moments may stand now, as columns.mjs asks it: as their words and names ask (`roomOfGrown`), and, where a moment changed
 * section or a section was born between two, so that a fence would stand over a moment not its own or over another fence, as far as the
 * text alone puts them; then, where two on rows apart come so near that the line between them would pass over the words of one, as far as it
 * needs to pass under them (timeline-line.mjs), and no less than the text alone puts them. What those move no line tells. Moments moved away
 * can bring another fence over one, or two others near: it is asked again, until no other is. A fence, or the line, that the --moves of the
 * command take off a moment parts no one, and one that they alone bring over it is theirs, for the page to refuse.
 */
export function roomOf(read, { columns, gaps, natural }) {
  const grown = roomOfGrown(read, { columns, gaps, natural });
  const clearOfLine = grown.usual.map((usual, index) => Math.max(usual, clearOfWords(columns[index], columns[index + 1])));
  const clearWith = (parted) => {
    const room = roomParted(grown, parted);
    const shifts = spread(gaps, room.least, room.fixed);
    const standing = columns.map((column, index) => ({ ...column, x: column.x + shifts[index] }));
    const withMoves = standing.map((column) => ({ ...column, ...column.put }));
    // The indexes `indexesOf` gives with the --moves of the command and without, parted by less than `distances` says or not at all.
    const partedMore = (indexesOf, distances) => {
      const underWithMoves = indexesOf(withMoves);
      return indexesOf(standing).filter((index) => underWithMoves.includes(index) && (parted.get(index) ?? -Infinity) < distances[index]).map((index) => [index, distances[index]]);
    };
    const byFences = partedMore((some) => endsUnderFences(read, some), grown.usual);
    const more = byFences.length > 0 ? byFences : partedMore(nearUnderLine, clearOfLine);
    return more.length === 0 ? room : clearWith(new Map([...parted, ...more]));
  };
  return clearWith(new Map());
}
