// The drawer of a flowchart block of a holo text: it places the block `flowchart-text.mjs` reads and draws it, by the
// contract at the top of drawers.mjs.
//
// How it is drawn: the first time as layout.mjs lays it out, each arrow that passes over a thing, or then over the label
// of another or the name of a fence, turned around it when a detour clears it (detours.mjs), its bends kept as those of
// --bend, and with more room where something is still covered (widening.mjs), then turned around another it runs along (arrows-along.mjs, detours-apart.mjs), and two opposite ones together where one alone does not free them (detours-together.mjs); then where the drawing before put each thing, read back from what it saved (flowchart-positions.mjs, place-again.mjs),
// with what is new beside what ties it; `--move` moves one thing by its name, `--bend` makes an arrow pass through points
// (none: takes them away), each as often as given, in order, the last of one thing or arrow winning, and the bends stay in
// later drawings (bends.mjs); then the name of each fence takes the room it needs (fence-names.mjs). Then it is drawn on the
// page as flowchart-page.mjs says. An arrow passing over a thing is a measure a first drawing does not fail, since Claude looks
// at it whole and retouches it: a drawing made again fails it only anew, and only when the command brings it (a --move or a --bend
// given): what the same drawing made with nothing given has too, whether the text brings it (a thing, a line, a word, an arrow) or
// placing things again puts it, passes, said, and so does what the room for the name of a fence brings.

import assert from 'node:assert/strict';
import { nameOfArrow } from './arrow-names.mjs';
import { bendArrows, withBends } from './bends.mjs';
import { blockCorner } from './block-corner.mjs';
import { carriedRigid, changesOf } from './changes.mjs';
import { crossingSaid, sameCrossingByArrow } from './crossings.mjs';
import { detouredApart } from './detours-apart.mjs';
import { detouredTogether } from './detours-together.mjs';
import { detoured } from './detours.mjs';
import { roomForNames } from './fence-names.mjs';
import { arrowsJudgedOn, drawText } from './flowchart-page.mjs';
import { legendSize } from './holo.mjs';
import { placeThings } from './layout.mjs';
import { ORIGIN, bounds } from './thing-room.mjs';
import { moveThing, placeAgain } from './place-again.mjs';
import { positionLines, positionsOf, positionsShifted, readPositionLines, shiftedPlaces } from './flowchart-positions.mjs';
import { FLOWCHART_READS, readFlowchart } from './flowchart-text.mjs';
import { bendSaid, moveSaid, quoted } from './refusals.mjs';
import { widened } from './widening.mjs';

const sameBox = (one, other) => one !== undefined && ['x', 'y', 'width', 'height'].every((side) => one[side] === other[side]);
// Where the places `{ boxes, legends }` put each thing, by name, and each entry of a legend, which stands where its legend does.
const standsAt = ({ boxes, legends }) => new Map([...boxes, ...legends.flatMap((legend) => legend.items.map(({ name }) => [name, legend]))]);
// The names of the things and the entries the places `to` put where the places `from` do not.
function placedBetween(from, to) {
  const was = standsAt(from);
  return [...standsAt(to)].filter(([name, box]) => !sameBox(was.get(name), box)).map(([name]) => name);
}

// Where layout.mjs puts the top left corner of a first drawing; a block drawn alone on its page stands there.
const ALONE = { x: ORIGIN, y: ORIGIN };
const NOT_SHIFTED = { x: 0, y: 0 };

/** Where layout.mjs lays out each thing of `text`, its top left `corner`, with `room` as `placeThings` takes it. */
const laidOut = (text, corner, room) => shiftedPlaces(placeThings(text, room), corner.x - ORIGIN, corner.y - ORIGIN);

const isEntry = ({ kind }) => kind === 'legend';

/**
 * The first drawing of `text` before anything is moved: each thing where `places` puts it;
 * when `anew`, each thing that stands in no fence is said new, as a drawing made again says what it did not have.
 */
const firstPlaces = (text, places, anew) => ({
  places,
  stood: { boxes: new Map(), legends: [] },
  steps: [],
  widened: [],
  kept: [],
  news: anew ? text.things.filter(({ parent }) => parent === null).map((thing) => ({ name: thing.name, where: isEntry(thing) ? 'in the legend' : 'with its block, drawn anew' })) : [],
  moved: [],
});

/** The first drawing of `text` from `corner`, made wider where something on it is covered: `{ places, arrows }`, as `widened` (widening.mjs) gives them, and `judged`, what judges arrows on it (`arrowsJudgedOn`). */
const widenedFirst = (text, corner, newPage) => widened(text, (room) => {
  const places = laidOut(text, corner, room);
  // Judged anew for each of the two: few of the drawings laid out are drawn, and to keep the page of every one costs more than to draw those few again.
  const judgedHere = () => arrowsJudgedOn(text.things, places, newPage);
  return {
    places,
    straight: () => judgedHere().crossingsWith(text.arrows).length,
    drawn: () => {
      const judged = judgedHere();
      const arrows = detoured(text.arrows, places.boxes, judged.crossingsWith, judged.linesOf);
      return { arrows, crossings: judged.crossingsWith(arrows), judged };
    },
  };
});

/**
 * Where each thing stands: as laid out the first time (`firstPlaces`) from `corner`, said new when `anew`, and made wider where something is covered (`widenedFirst`) unless
 * `moves` or `bentNow` hold something, given for the drawing as laid out; else where the drawing before (`before`, as `readPositionLines` gives it) puts it, from `corner` when nothing of it stays; then moved.
 * `moves` are the `--move` of this drawing, applied in order; `bentNow` is the arrows of `text` that any `--bend` bent in it.
 * `text` is the text as placed: a first drawing turns its arrows around what they pass over once the things stand where they stand moved.
 * `changes` is what the drawing says of where they stand (changes.mjs).
 * `beforeRoom`, `{ text, places, placedIn, bentIn }`, is the drawing before the names of the fences took the room they needed once every thing was moved (`roomForNames`), undefined when none did.
 * `placedIn` and `bentIn`, for `drawText`, say where a refusal fixes a thing and the bends of an arrow of their own drawing, by who placed it (`fixedIn`);
 * `isGivenElsewhere`, whether this launch gives something to another block of the page, which may spoil what this one kept;
 * `movedBy`, how a refusal says the --move that put the whole block where it stands (what stands so is placed by it, but for what a --move of a thing moved after);
 * `cornerGiven`, where that --move puts the corner of a block the drawing before had, whose arrows, `keptArrows`, had then the bends it kept, before any --bend.
 */
function placesFor(text, before, moves, bentNow, newPage, { corner = ALONE, anew = false, movedBy, cornerGiven, keptArrows, isGivenElsewhere = false } = {}) {
  const namesOfMoves = new Set(moves.map(({ name }) => name));
  const wide = before === undefined && moves.length === 0 && bentNow.length === 0 ? widenedFirst(text, corner, newPage) : undefined;
  const { places: again, kept, stood, steps, widened: fencesWidened, ...why } = before === undefined ? firstPlaces(text, wide?.places ?? laidOut(text, corner), anew)
    : placeAgain(text, before, namesOfMoves, corner);
  const { places: asGiven, arrows: moved, byMove } = moves.reduce((placed, move) => {
    const next = moveThing(placed.places, text.things, move, placed.arrows, bentNow);
    return { places: next.places, arrows: next.arrows, byMove: [...placed.byMove, [move, placedBetween(placed.places, next.places)]] };
  }, { places: again, arrows: text.arrows, byMove: [] });
  const { places, arrows: carried, ...room } = roomForNames(asGiven, text.things, moved, { namesOfMoves, bentNow });
  const byRules = { stood, steps: { before: steps, after: room.steps } };
  const expected = cornerGiven === undefined ? byRules : carriedRigid(byRules, before, keptArrows, cornerGiven);
  assert(wide === undefined || places === wide.places, 'the layout leaves a fence no room for its name');
  // Around what they pass over, then none along another when a detour parts them, then two opposite ones together. The command places the arrows it bent, so no detour turns them.
  const turned = () => {
    const { crossingsWith, linesOf } = wide?.judged ?? arrowsJudgedOn(text.things, places, newPage);
    const around = wide?.arrows ?? detoured(carried, places.boxes, crossingsWith, linesOf, bentNow);
    const apart = detouredApart(around, places.boxes, crossingsWith, linesOf, bentNow);
    return detouredTogether(apart, places.boxes, crossingsWith, linesOf, bentNow);
  };
  const arrows = before === undefined ? turned() : carried;
  const wholeBlock = (ones) => (movedBy === undefined ? [] : [['block', ones]]);
  // The room of the names moves things and arrows, and adds and takes away none: both drawings have the same things.
  const names = [...standsAt(places).keys()];
  const thing = placersOf(['layout', names], ['saved', kept], ...wholeBlock(names), ...byMove);
  const isAnyGiven = isGivenElsewhere || movedBy !== undefined || byMove.some(([, names]) => names.length > 0) || bentNow.length > 0;
  // `fixedIn` of the drawing whose arrows are `drawn`; `beforeDetours` are the same before any detour, bent only by the drawing before or the command.
  const fixedInDrawing = (beforeDetours, drawn = beforeDetours) => {
    const bent = beforeDetours.filter(({ bends }) => bends.length > 0);
    const bend = placersOf(['layout', drawn], ['saved', bent], ...wholeBlock(bent), ['command', bentNow]);
    return fixedIn({ thing, bend, isAnyGiven, movedBy });
  };
  return {
    text: { ...text, arrows },
    places,
    beforeRoom: places === asGiven ? undefined : { text: { ...text, arrows: moved }, places: asGiven, ...fixedInDrawing(moved) },
    changes: changesOf(text.things, places, { ...why, ...expected, placed: again, moves, widened: [...fencesWidened, ...room.widened] }),
    ...fixedInDrawing(carried, arrows),
  };
}

// Who placed each one: every one is `layout`'s (laid out now: the text's) until a later `[who, ones]` says it was placed by another,
// the last to say winning; a thing the command moved has for who the `--move` that placed it.
const placersOf = (...lists) => new Map(lists.flatMap(([who, ones]) => ones.map((one) => [one, who])));

const bendsOf = (arrow, arrows) => bendSaid(nameOfArrow(arrow, arrows));

// What a refusal says to fix, by who placed a thing (`placedIn`) or the bends of an arrow (`bentIn`): `command`, what the command gave (the
// --move that placed the thing, the --bend of the arrow); `saved`, the --move that would put the thing elsewhere, or the --bend that would bend the arrow again, but only when
// this drawing is given nothing, since what a drawing before kept passed, and what the command gives is what spoils it; `block`, the --move
// of the whole block (`movedBy`), which put all it holds; `layout`: nothing, the text places it. A thing or an arrow that `thing` or
// `bend` does not have is not of this drawing: nobody can say who placed it.
function fixedIn({ thing, bend, isAnyGiven, movedBy }) {
  const say = (says, placers, one, ...args) => {
    assert(placers.has(one), `holo does not know who placed ${JSON.stringify(one)}`);
    const who = placers.get(one);
    return who === 'saved' && isAnyGiven ? undefined : says[typeof who === 'string' ? who : 'command']?.(one, ...args);
  };
  const thingSays = { command: (name) => moveSaid(thing.get(name)), saved: (name) => `the position of ${name} (--move ${quoted(name)} <x> <y>)`, block: () => movedBy };
  const bendSays = { command: bendsOf, saved: bendsOf, block: () => movedBy };
  return {
    placedIn: (name) => say(thingSays, thing, name),
    bentIn: (arrow, arrows) => say(bendSays, bend, arrow, arrows),
  };
}

/**
 * What the arrows of `read` pass over in the drawing of it with nothing given by this launch (no --move, no --bend): where placing
 * things again puts each thing (`placeAgain`), the bends as the drawing before kept them. It is the measure of what the command has broken.
 */
function crossingsWithNothingGiven(read, before, newPage) {
  const { text, places } = placesFor(read, before, [], [], newPage);
  return drawText(text, places, newPage).crossingsByArrow();
}

/**
 * What the arrows passing over things in `crossings` (as `crossingsByArrowOf` gives them) the measure of the page lets stand.
 * Claude looks at a first drawing (no `before`) whole, so all it passes over stands, said; a drawing made again from
 * `before` (as `readPositionLines` gives it) keeps what that one passed over, says what passes over anew when the drawing
 * with nothing given by this launch has it too (`ungiven`, as `crossingsWithNothingGiven` gives it) or the one before the names of the
 * fences took their room has it not (`roomless`), and the measure refuses the rest, which the command brings there now.
 */
const seenOf = (before, crossings, ungiven, roomless) => (before === undefined ? crossings
  : [...before.crossings, ...crossings.filter((crossing) => ungiven.some(sameCrossingByArrow(crossing)) || !roomless.some(sameCrossingByArrow(crossing)))]);

/**
 * Where a flowchart `text` stands on the page, its things where `places` puts them (a Map of boxes by name and the legends):
 * `box`, all it draws, its things, the legends, the bends of its arrows and their labels, which stand where the page puts
 * them when it draws it; `beneathTitle`, the top left corner of its things, its legends and its bends, with those labels; and
 * `drawnAlone`, the page it was drawn on to know it, as `drawText` gives it from `placedIn` and `bentIn` too: the drawing itself when nothing else is on its page.
 */
function whereItStands({ text, places, placedIn, bentIn }, newPage, corner) {
  const { boxes, legends } = places;
  const legendBoxes = legends.map(({ x, y, items }) => ({ x, y, ...legendSize(items) }));
  const bendBoxes = text.arrows.flatMap(({ bends }) => bends.map(([x, y]) => ({ x, y, width: 0, height: 0 })));
  const all = [...boxes.values(), ...legendBoxes, ...bendBoxes];
  // A block that holds nothing, its entries drawn in the legend of another, stands at its corner all the same.
  const drawn = bounds(all.length > 0 ? all : [{ ...corner, width: 0, height: 0 }]);
  const drawnAlone = drawText(text, places, newPage, placedIn, bentIn);
  const labels = drawnAlone.arrowLabels();
  return { box: bounds([drawn, ...labels]), beneathTitle: { x: drawn.x, y: drawn.y, labels }, drawnAlone };
}

/**
 * A first drawing `placed` by the text alone, with the place `where` it stands, whose labels or the bends of its detours reach left of `at`
 * (`detoursAround` bends an arrow up to 90 px left of what it goes around): the same drawing, carried right by whole pixels, as far as they
 * need, so all it draws starts at `at.x`, less than a pixel more, and the page takes no room left of where it starts; each arrow carried
 * is bent by whoever bent it before. Whole pixels, since the detours and the ends of the arrows round to the pixel (`detoursAround`, `arrowEnds`):
 * a part of a pixel would change which of them the drawing has, and the drawing would no more be the one that stood left of `at`.
 */
function carriedInto(placed, where, at, newPage) {
  const by = Math.ceil(at.x - where.box.x);
  const arrows = placed.text.arrows.map((arrow) => ({ ...arrow, bends: arrow.bends.map(([x, y]) => [x + by, y]) }));
  // `bentIn` knows the arrows it was made with, and a carried arrow is a new one; any other goes as it is, for `bentIn` to stop on it by name.
  const uncarried = new Map(arrows.map((arrow, index) => [arrow, placed.text.arrows[index]]));
  const carried = {
    ...placed,
    places: shiftedPlaces(placed.places, by, 0),
    text: { ...placed.text, arrows },
    bentIn: (arrow) => placed.bentIn(uncarried.get(arrow) ?? arrow, placed.text.arrows),
  };
  return [carried, whereItStands(carried, newPage, at)];
}

/**
 * The flowchart `read` (as `readFlowchart` gives it) placed on the page, by the contract at the top of drawers.mjs: the
 * first time with no `before`, its top left corner `at` (carried right when its labels or its bends stand left of `at.x`: `carriedInto`), its things said new when `anew`, else again from the positions `before` (as `readPositionLines`
 * gives them) as far `shift` as asked, then moved by each of `moves` and bent by each of `bends` as the command line gives
 * them, in order; `movedBy` how a refusal says the --move of the whole block, `cornerGiven` where it puts the corner of one drawn before; `isGivenElsewhere` whether the launch gives something to another block of the page.
 * Where nothing of the drawing before stays, what is new starts from where the page saw the block (`stood`, the box it saved), as far `shift`.
 * `{ text, places, changes, dropped, box, beforeRoom, ... }`: the text with the bends of its arrows, where each thing stands, what the drawing
 * says of it (`placesFor`), the bends kept in `before` that no arrow of the text took, the box it takes, the same block as it stood before the names
 * of its fences took room (undefined when none did), the page it is drawn alone on (`drawnAlone`), and what `drawFlowchart` needs to draw it.
 */
function placeFlowchart(read, { before: saved, stood, shift = NOT_SHIFTED, at = ALONE, anew = false, given: { moves = [], bends = [] } = {}, movedBy, cornerGiven, isGivenElsewhere = false, newPage }) {
  const corner = blockCorner(stood, shift, at);
  const before = saved === undefined ? undefined : positionsShifted(saved, shift);
  const { arrows: kept, dropped } = withBends(read.arrows, before?.arrows ?? []);
  const { arrows, bentNow } = bendArrows(kept, bends);
  const isAnyGiven = isGivenElsewhere || movedBy !== undefined || moves.length > 0 || bends.length > 0;
  const placed = placesFor({ ...read, arrows }, before, moves, bentNow, newPage, { corner, anew, movedBy, cornerGiven, keptArrows: kept, isGivenElsewhere });
  const byText = before === undefined && movedBy === undefined && moves.length === 0 && bends.length === 0;
  const where = whereItStands(placed, newPage, corner);
  const [inside, whereInside] = byText && where.box.x < at.x ? carriedInto(placed, where, at, newPage) : [placed, where];
  const block = { ...inside, dropped, ...whereInside, withNothingGiven: { ...read, arrows: kept }, before, isAnyGiven, newPage };
  const { beforeRoom } = placed;
  return { ...block, beforeRoom: beforeRoom && { ...block, ...beforeRoom, ...whereItStands(beforeRoom, newPage, corner), beforeRoom: undefined } };
}

/**
 * The flowchart placed by `placeFlowchart` drawn on `page`, unless that is the page it is drawn alone on already: `{ crossings, seen }`, what its arrows
 * pass over and what of it the measure of the page lets stand (`seenOf`). The page may hold other blocks: of what passes over, only what its
 * own arrows do is its, and over the legend of another block, as over a title, nothing may pass.
 */
function drawnOn({ text, places, placedIn, bentIn, drawnAlone, withNothingGiven, before, isAnyGiven, beforeRoom, newPage }, page) {
  if (page !== drawnAlone) drawText(text, places, () => page, placedIn, bentIn);
  const own = new Set(text.things.map(({ name }) => name));
  const crossings = page.crossingsByArrow().filter(({ from, over }) => own.has(from) && (over.kind !== 'legend' || own.has(over.entry)));
  // Only a drawing made again compares with the one with nothing given: a first drawing says all it passes over.
  const compared = before !== undefined && isAnyGiven;
  const ungiven = compared ? crossingsWithNothingGiven(withNothingGiven, before, newPage) : crossings;
  const roomless = compared && beforeRoom !== undefined ? beforeRoom.drawnAlone.crossingsByArrow() : crossings;
  return { crossings, seen: seenOf(before, crossings, ungiven, roomless) };
}

/**
 * The drawing of the flowchart `read` (as `readFlowchart` gives it) alone on a page `newPage()` gives, for `svgPath`, placed
 * as `placeFlowchart` places it from `before` with what is `given`, `{ moves, bends }`; checked, so a Refusal is thrown when it
 * fails a measure. `{ text, places, changes, dropped, drawing, crossings }`: what `placeFlowchart` gives, the drawing and what its arrows pass over.
 */
export function drawingOf(read, before, given, svgPath, newPage) {
  const placed = placeFlowchart(read, { before, given, newPage });
  const { text, places, changes, dropped, drawnAlone } = placed;
  const { crossings, seen } = drawnOn(placed, drawnAlone);
  return { text, places, changes, dropped, drawing: drawnAlone.drawingFor(svgPath, seen), crossings };
}

const provisional = (where) => `in a provisional place ${where}`;

// How a flowchart says each change of its things, by the list `changesOf` gives it in; the lines come in this order.
const SAYS = {
  sizes: ({ name, larger, size, fits }) => `${larger}: ${name}, ${size} px so ${fits}`,
  moved: ({ name, where }) => `moved: ${name}, ${provisional(where)}`,
  news: ({ name, where }) => `new: ${name}, ${provisional(where)}`,
};
const droppedSaid = ({ from, to, label }) => `dropped bends: arrow ${from} → ${to}${label === undefined ? '' : ` labelled "${label}"`}`;

/** The flowchart placed by `placeFlowchart` drawn on `page`, by the contract at the top of drawers.mjs. */
function drawFlowchart(placed, page) {
  const { text, places, changes, dropped } = placed;
  const { crossings, seen } = drawnOn(placed, page);
  return {
    positions: positionLines(positionsOf(places, text.things, text.arrows, crossings)),
    saying: Object.entries(SAYS).flatMap(([list, say]) => changes[list].map(say)),
    sayingOfArrows: [...dropped.map(droppedSaid), ...crossings.map(crossingSaid)],
    seen,
  };
}

/** The drawer of a flowchart block, by the contract at the top of drawers.mjs. */
export const flowchartDrawer = {
  reads: FLOWCHART_READS,
  read: readFlowchart,
  names: ({ things }) => things.map(({ name }) => name),
  readPositions: readPositionLines,
  place: placeFlowchart,
  draw: drawFlowchart,
  legend: {
    entries: ({ things }) => things.filter(isEntry),
    saved: ({ legends }) => legends,
    holding: ({ things, ...diagram }, entries) => ({
      ...diagram, things: [...things.filter((thing) => !isEntry(thing) || entries.includes(thing)), ...entries.filter((entry) => !things.includes(entry))],
    }),
  },
};
