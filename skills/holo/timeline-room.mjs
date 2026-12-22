// Where the moments of a timeline stand across, as columns.mjs asks it of a kind of columns: `naturalLefts`, where the text alone
// puts them, and `roomOf`, how near they may stand drawn again, now that their words, or the names of their sections, grew.
//
// A section takes the room of its moments, or of its name when that is wider: its fence then goes past them on the right, and the
// moments after it stand clear of the fence. Each moment of a section saves how far the fence goes on its two sides (`fenceLeft`,
// `fenceRight`), so the drawing after knows where the fence stood, whichever moments the text still has.

import { SAME, isNew } from './columns.mjs';
import { fenceLabelBox } from './holo.mjs';

const COLUMN_GAP = 24;
const SECTION_GAP = 36;
/** How far the side of the fence of a section stands from the moments it holds. */
export const FENCE_SIDE = 18;

/** The room a fence needs for its name: how far its left edge is from its right edge at least. */
export const nameRoom = (text) => { const { x, width } = fenceLabelBox(text); return x + width + x; };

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

/** What the line of a moment that takes `box` saves of the `fence` of its section: how far it goes on the two sides of the box; nothing with no fence. */
export const fenceBeside = (box, fence) => (fence === undefined ? {}
  : { fenceLeft: box.x - fence.x, fenceRight: fence.x + fence.width - (box.x + box.width) });

/**
 * The fence of a section in the drawing before, from the boxes saved of the moments it still holds: how wide it was, and how far `past`
 * them it went for its name or for a moment taken away since. A drawing that saved no fence had smaller names: it counts as wide as its moments.
 */
function fenceBefore(boxes) {
  const left = Math.min(...boxes.map(({ x, fenceLeft = FENCE_SIDE }) => x - fenceLeft));
  const right = Math.max(...boxes.map(({ x, width, fenceRight = FENCE_SIDE }) => x + width + fenceRight));
  return { width: right - left, past: right - FENCE_SIDE - Math.max(...boxes.map(({ x, width }) => x + width)) };
}

/**
 * What the name of a section, that asks its fence to be `asks` wide, takes past the moments it holds, the `columns` `[from, to)`: how much
 * `further` past them the fence goes than in the drawing before, and how much `beyondNatural`, than where the text alone puts them; with
 * `grew`, whether the name made the fence wider than it was, and `holds`, whether the fence is too narrow for the name if its moments
 * come nearer. The distances between the moments are `natural` as the text alone puts them, `least` as near as they may come and `apart`
 * as far as they stand if none comes nearer.
 */
function sectionNow({ name, asks }, columns, [from, to], { natural, least, apart }) {
  const held = columns.slice(from, to);
  const pastAt = (distances) => Math.max(0, asks - (spanOf(held.map(({ width }) => width), distances.slice(from, to - 1)) + 2 * FENCE_SIDE));
  const past = pastAt(apart);
  const boxes = held.flatMap(({ saved }) => saved ?? []);
  const before = boxes.length === 0 ? { width: asks, past } : fenceBefore(boxes);
  const further = past - before.past;
  return {
    name, asks, from, last: to - 1,
    further: Math.abs(further) < SAME ? 0 : further,
    beyondNatural: past - pastAt(natural),
    grew: past > 0 && asks > before.width + SAME,
    holds: pastAt(least) > 0,
  };
}

const NO_NAME = { further: 0, beyondNatural: 0 };

/**
 * How near the moments may stand now, as columns.mjs asks it: two neighbours as far apart as they were and as much more as they grew, or
 * as the fence of the section that ends between them goes further past its moments, at most as far as the text alone puts them; a new one
 * as the text alone puts it. A moment that grew, or a section whose fence goes further, stays; what grew is said wider, and `leastSaid`
 * leaves out how much further the other fences go, which no line of `said` tells.
 */
export function roomOf(read, { columns, gaps, natural }) {
  const nearest = (index, { further, beyondNatural }) => {
    const [one, other] = [columns[index], columns[index + 1]];
    const usual = natural[index] + beyondNatural;
    return isNew(one) || isNew(other) ? usual : Math.min(gaps[index] + (growthOf(one) + growthOf(other)) / 2 + further, usual);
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
    leastSaid: leastWith(sections.map((section) => (section.grew ? section : { ...section, further: Math.min(0, section.further) }))),
    fixed: columns.map((column, index) => isNew(column) || growthOf(column) > 0 || endingAt(index)?.further > 0),
    said: wider.map(({ name, width }) => `wider: ${name}, ${width} px so its words fit`),
  };
}
