// The drawer of a flowchart block of a holo text: it places the block `flowchart-text.mjs` reads and draws it.
//
// Every drawer, one for each type of block (drawers.mjs), is an object of five functions, which blocks.mjs calls in this
// order to draw its block on the page of the text, with the other blocks, and of `reads`: what the drawer reads, by the
// name of each construct, as the form of a line that has it (an object of regular expressions). The proof of
// mermaid-proved.test.mjs asks each of them an example in mermaid-examples.mjs, so a construct no example proves is red.
//   read(written, named)
//                    reads the lines of its block, `{ line, text }` with the line in the file, and gives what the block
//                    says and its problems, each `line N: …` (problem-at.mjs) with the words as written:
//                    `{ ...diagram, problems }`. The block is drawn only when there is none. Each name of a thing is
//                    given as `named(name)` calls it on the page: itself with one block, `<title>.<name>` with more.
//   names(diagram)   the names, as `read` gave them, that a --move or a --bend of draw.mjs can say in the block.
//   readPositions(lines, named)
//                    reads the lines of the positions it saved in the drawing before (one object each, read by the
//                    command), each name they say called as `named` calls it now: `{ positions, problems }`. What the
//                    lines say is the drawer's alone: `problems` says which line does not read and why,
//                    `{ index, problem }` by its index in `lines`, and the command refuses them saying where it read
//                    them; `positions` is what `place` takes as `before`.
//   place(diagram, { before, stood, shift, at, anew, hands, movedBy, handsElsewhere, newPage })
//                    places what `read` gave, in the coordinates of the page: again from `before`, as far `shift`,
//                    `{ x, y }`, from where they put it as the page asks the block to stand, or, with no `before`, for the first
//                    time with its top left corner `at`, its things said new when `anew` (a page drawn again that did
//                    not have the block: whoever looked at it has not seen them); a drawer that saves no positions
//                    (xychart.mjs) stands again where the page saw the block (`stood`, the box the page saved, `{ x, y,
//                    width, height }`, none at a first drawing) as far `shift`; then by the hands of this launch that
//                    name its things (`hands`, `{ moves, bends }`: the --move and --bend of draw.mjs, in order). `movedBy`,
//                    when the page has put the whole block where a --move of the block says, is that --move as a refusal
//                    says it to fix: nothing of the block was placed by the text or by a drawing before. `handsElsewhere` says
//                    whether the launch gives a hand to another block of the page, which may spoil what the block
//                    kept as a hand of its own does. It tries what it needs on pages of holo.mjs of its own, each a
//                    blank one `newPage()` gives, and gives what `draw` takes, with `box`, the box all it draws takes on
//                    the page, which the page saves: the next drawing measures against it how much the block grew; and
//                    `beneathTitle`, `{ x, y, labels }`, what the title of the block stands on: the top left corner of
//                    its things, and the boxes of the words it writes beside its arrows, which the title rises above
//                    only where it would stand over one.
//   draw(placed, page)
//                    draws what `place` gave on the page of the text `page` and gives `{ positions, saying, seen }`:
//                    the lines of the positions for the next drawing in the form `readPositions` reads, which the
//                    command saves (none for a drawer with no positions), each an object with no key `block` and some
//                    key besides `x`, `y`, `width` and `height`: the page adds `block` to them, and saves the box of
//                    the block in a line of those keys alone; `saying`, the lines of text, ready, in the
//                    order draw.mjs prints them, one `console.log` each (`wider:`/`taller:`, `moved:`, `new:`,
//                    `dropped bends:`, `crosses:` in a flowchart); and `seen`, what its arrows pass over that whoever
//                    draws has been told of, which the measure of the page lets stand (MEASURED: `drawingFor`).
//
// How it is drawn: the first time as layout.mjs lays it out, each arrow that passes over a thing, or then over the label
// of another or the name of a fence, turned around it when a detour clears it (detours.mjs), its bends kept as those of
// --bend; then where the drawing before put each thing, read back from what it saved (flowchart-positions.mjs, place-again.mjs),
// with what is new beside what ties it; `--move` moves one thing by its name, `--bend` makes an arrow pass through points
// (none: takes them away), each as often as given, in order, the last of one thing or arrow winning, and the bends stay in
// later drawings (bends.mjs). Then its arrows are drawn (arrow-ends.mjs). An arrow passing over a thing is a measure a
// first drawing does not fail, since Claude looks at it whole and retouches it: a drawing made again fails it only anew,
// and only when a hand brings it (a --move or a --bend given): what the same drawing made with no hand has too, whether
// the text brings it (a thing, a line, a word, an arrow) or placing things again puts it, passes, said.

import { arrowPaths } from './arrow-ends.mjs';
import { bendArrows, nameOfArrow, withBends } from './bends.mjs';
import { detoured } from './detours.mjs';
import { CARD_COLOR } from './holo.mjs';
import { ORIGIN, bounds, footprint, legendFootprint, placeThings } from './layout.mjs';
import { moveThing, placeAgain } from './place-again.mjs';
import { positionLines, positionsOf, positionsShifted, readPositionLines, shiftedPlaces } from './flowchart-positions.mjs';
import { FLOWCHART_READS, readFlowchart } from './flowchart-text.mjs';
import { crossingSaid, moveSaid, quoted, sameCrossing } from './refusals.mjs';

const FENCE_COLOR = '#1f4e8c';

const centreOf = (box) => [box.x + box.width / 2, box.y + box.height / 2];
const figureAt = (thing, box) => {
  const [dx, dy] = footprint(thing).at;
  return [box.x + dx, box.y + dy];
};

// What a thing tells the page of itself: its name, its fence in the text, and where its place is fixed (`placed`).
const named = ({ name, parent }, placed) => ({ name, fence: parent, placed });

// How each kind of thing is drawn on the page in its box, telling the page which thing of the text it is; the start and the
// end are things of a state diagram (state-text.mjs), drawn as Mermaid draws them.
const DRAWN_AS = {
  fence: (page, thing, box, placed) => page.fence(box.x, box.y, box.width, box.height, thing.text, { color: thing.style.fill ?? FENCE_COLOR, thing: named(thing, placed) }),
  card: (page, thing, box, placed) => page.card(box.x, box.y, box.width, thing.text, {
    color: thing.style.fill ?? CARD_COLOR, corner: thing.corner, shape: thing.shape, opacity: thing.style.opacity, thing: named(thing, placed),
  }),
  slot: (page, thing, box, placed) => page.slot(box.x, box.y, box.width, box.height, thing.text, { thing: named(thing, placed) }),
  text: (page, thing, box, placed) => page.text(box.x, box.y, thing.text, {
    size: thing.style.fontSize, color: thing.style.color, opacity: thing.style.opacity, thing: named(thing, placed),
  }),
  person: (page, thing, box, placed) => page.person(...figureAt(thing, box), thing.text, { color: thing.style.fill, thing: named(thing, placed) }),
  claude: (page, thing, box, placed) => page.claude(...figureAt(thing, box), thing.text, { thing: named(thing, placed) }),
  start: (page, thing, box, placed) => page.dot(...centreOf(box), { name: thing.name, thing: named(thing, placed) }),
  end: (page, thing, box, placed) => page.bullseye(...centreOf(box), { name: thing.name, thing: named(thing, placed) }),
};

/**
 * The page of a flowchart block: its things and arrows, as `readFlowchart` gives them (the arrows with their `bends`, if
 * any), drawn on the blank page `newPage()` gives, where `placeThings` puts each thing; `placedIn` gives, by the name of a
 * thing, where its place is fixed when that is not the text (a --move, a position saved before), or undefined when the
 * text places it; `bentIn` gives the same for the bends of an arrow of the text (a --bend), when it has any.
 */
export function drawText({ things, arrows }, { boxes, legends }, newPage, placedIn = () => undefined, bentIn = () => undefined) {
  const page = newPage();
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  for (const thing of [...drawn.filter(({ kind }) => kind === 'fence'), ...drawn.filter(({ kind }) => kind !== 'fence')]) {
    DRAWN_AS[thing.kind](page, thing, boxes.get(thing.name), placedIn(thing.name));
  }
  for (const { x, y, items } of legends) page.legend(x, y, items.map(({ text, style: { fill } }) => ({ sample: 'card', color: fill ?? CARD_COLOR, text })));
  page.arrows(arrowPaths(arrows, things, boxes).map((path, index) => {
    const { from, to, stroke, start, end, label, color } = arrows[index];
    return { from: path[0], to: path.at(-1), stroke, start, end, color, label, bends: path.slice(1, -1), joins: { from, to, label, placed: bentIn(arrows[index], arrows) } };
  }));
  return page;
}

const sameBox = (one, other) => one !== undefined && ['x', 'y', 'width', 'height'].every((side) => one[side] === other[side]);
// The names of the things the boxes `to` (a Map by name) put where the boxes `from` do not.
const placedBetween = (from, to) => new Set([...to].filter(([name, box]) => !sameBox(from.get(name), box)).map(([name]) => name));

// Where layout.mjs puts the top left corner of a first drawing; a block drawn alone on its page stands there.
const ALONE = { x: ORIGIN, y: ORIGIN };
const NOT_SHIFTED = { x: 0, y: 0 };

/**
 * The first drawing of `text` before anything is moved: where layout.mjs lays each thing out, its top left corner `at`;
 * when `anew`, each thing that stands in no fence is said new, as a drawing made again says what it did not have.
 */
const firstPlaces = (text, at, anew) => ({
  places: shiftedPlaces(placeThings(text), at.x - ORIGIN, at.y - ORIGIN),
  kept: [],
  news: anew ? text.things.filter(({ parent }) => parent === null).map(({ name }) => ({ name, where: 'with its block, drawn anew' })) : [],
  stayed: [],
  moved: [],
});

/**
 * The arrows of `text` of a first drawing, each one that passes over a thing it does not join turned around it (detours.mjs) where
 * the things stand in `places`, but for those any `--bend` bent (`bentNow`), which the hand places.
 */
const detouredIn = (text, places, bentNow, newPage) => detoured(text.arrows, places.boxes, (arrows) => drawText({ ...text, arrows }, places, newPage).crossings(), bentNow);

/**
 * Where each thing stands: as laid out the first time (`firstPlaces`) from `at`, said new when `anew`, else where the drawing before (`before`, as `readPositionLines` gives it) puts it; then moved.
 * `moves` are the `--move` of this drawing, applied in order; `bentNow` is the arrows of `text` that any `--bend` bent in it.
 * `text` is the text as placed: a first drawing turns its arrows around what they pass over once the things stand where they stand moved.
 * `said` is what placing them again has to say, as `placeAgain` gives it: nothing of the thing moved by name, whose place is given.
 * `placedIn` and `bentIn`, for `drawText`, say where a refusal fixes a thing and the bends of an arrow, by who placed it (`fixedIn`);
 * `handsElsewhere`, whether a hand of this launch is given to another block of the page, which may spoil what this one kept;
 * `movedBy`, how a refusal says the --move that put the whole block where it stands (what stands so is placed by it, but for what a hand of a thing moved after).
 */
function placesFor(text, before, moves, bentNow, newPage, { at = ALONE, anew = false, movedBy, handsElsewhere = false } = {}) {
  const { places: again, kept, ...said } = before === undefined ? firstPlaces(text, at, anew) : placeAgain(text, before);
  const { places, arrows: carried, byHand } = moves.reduce((placed, move) => {
    const next = moveThing(placed.places, text.things, move, placed.arrows, bentNow);
    return { places: next.places, arrows: next.arrows, byHand: [...placed.byHand, [move, [...placedBetween(placed.places.boxes, next.places.boxes)]]] };
  }, { places: again, arrows: text.arrows, byHand: [] });
  const arrows = before === undefined ? detouredIn({ ...text, arrows: carried }, places, bentNow, newPage) : carried;
  const unmoved = (things) => things.filter(({ name }) => !moves.some((move) => move.name === name));
  const wholeBlock = (ones) => (movedBy === undefined ? [] : [['block', ones]]);
  const placers = {
    thing: placersOf(['layout', [...places.boxes.keys()]], ['saved', kept], ...wholeBlock([...places.boxes.keys()]), ...byHand),
    bend: placersOf(['layout', arrows], ['saved', carried.filter(({ bends }) => bends.length > 0)], ...wholeBlock(carried.filter(({ bends }) => bends.length > 0)), ['hand', bentNow]),
    handed: handsElsewhere || movedBy !== undefined || byHand.some(([, names]) => names.length > 0) || bentNow.length > 0,
    movedBy,
  };
  return {
    text: { ...text, arrows },
    places,
    said: Object.fromEntries(Object.entries(said).map(([list, things]) => [list, unmoved(things)])),
    ...fixedIn(placers),
  };
}

// Who placed each one: every one is `layout`'s (laid out now: the text's) until a later `[who, ones]` says it was placed by another,
// the last to say winning; a thing a hand placed has for who the `--move` that placed it.
const placersOf = (...lists) => new Map(lists.flatMap(([who, ones]) => ones.map((one) => [one, who])));

const bendsOf = (arrow, arrows) => {
  const { from, to, label } = nameOfArrow(arrow, arrows);
  return `the bends of the arrow (--bend ${[from, to, label].filter((word) => word !== undefined).map(quoted).concat('<x>,<y> ...').join(' ')})`;
};

// What a refusal says to fix, by who placed a thing (`placedIn`) or the bends of an arrow (`bentIn`): `hand`, what the hand gave (the
// --move that placed the thing, the --bend of the arrow); `saved`, the --move that would put the thing elsewhere, or the --bend that would bend the arrow again, but only when
// no hand of this drawing placed anything, since what a drawing before kept passed, and the hand is what spoils it; `block`, the --move
// of the whole block (`movedBy`), which put all it holds; `layout`: nothing, the text places it.
function fixedIn({ thing, bend, handed, movedBy }) {
  const say = (says, who, ...args) => (who === 'saved' && handed ? undefined : says[typeof who === 'string' ? who : 'hand']?.(...args));
  const thingSays = { hand: (name) => moveSaid(thing.get(name)), saved: (name) => `the position of ${name} (--move ${quoted(name)} <x> <y>)`, block: () => movedBy };
  const bendSays = { hand: bendsOf, saved: bendsOf, block: () => movedBy };
  return {
    placedIn: (name) => say(thingSays, thing.get(name), name),
    bentIn: (arrow, arrows) => say(bendSays, bend.get(arrow), arrow, arrows),
  };
}

/**
 * What the arrows of `read` pass over in the drawing of it with no hand of this launch (no --move, no --bend): where placing
 * things again puts each thing, the bends as the drawing before kept them. It is the measure of what the hands have broken.
 */
function crossingsWithoutHands(read, before, newPage) {
  const { text, places } = placesFor(read, before, [], [], newPage);
  return drawText(text, places, newPage).crossings();
}

/**
 * What the arrows passing over things in `crossings` (as `crossingsOf` gives them) the measure of the page lets stand.
 * Claude looks at a first drawing (no `before`) whole, so all it passes over stands, said; a drawing made again from
 * `before` (as `readPositionLines` gives it) keeps what that one passed over, says what passes over anew when the drawing
 * with no hand of this launch has it too (`unhanded`, as `crossingsWithoutHands` gives it), and the measure refuses the
 * rest, which a hand brings there now.
 */
const seenOf = (before, crossings, unhanded) => (before === undefined ? crossings
  : [...before.crossings, ...crossings.filter((crossing) => unhanded.some(sameCrossing(crossing)))]);

/**
 * Where a flowchart `text` stands on the page, its things where `places` puts them (a Map of boxes by name and the legends):
 * `box`, all it draws, its things, the legends, the bends of its arrows and their labels, which stand where the page puts
 * them when it draws it; and `beneathTitle`, the top left corner of its things, its legends and its bends, with those labels.
 */
function whereItStands(text, places, newPage) {
  const { boxes, legends } = places;
  const legendBoxes = legends.map(({ x, y, items }) => ({ x, y, ...legendFootprint(items) }));
  const bendBoxes = text.arrows.flatMap(({ bends }) => bends.map(([x, y]) => ({ x, y, width: 0, height: 0 })));
  const drawn = bounds([...boxes.values(), ...legendBoxes, ...bendBoxes]);
  const labels = drawText(text, places, newPage).arrowLabels();
  return { box: bounds([drawn, ...labels]), beneathTitle: { x: drawn.x, y: drawn.y, labels } };
}


/**
 * The flowchart `read` (as `readFlowchart` gives it) placed on the page, by the contract at the top of this file: the
 * first time with no `before`, its top left corner `at`, its things said new when `anew`, else again from the positions `before` (as `readPositionLines`
 * gives them) as far `shift` as asked, then moved by each of `moves` and bent by each of `bends` as the command line gives
 * them, in order; `movedBy` how a refusal says the --move of the whole block; `handsElsewhere` whether the launch gives a hand to another block of the page.
 * `{ text, places, said, dropped, box, ... }`: the text with the bends of its arrows, where each thing stands, what placing
 * them again has to say, the bends kept in `before` that no arrow of the text took, the box it takes, and what
 * `drawFlowchart` needs to draw it.
 */
function placeFlowchart(read, { before: saved, shift = NOT_SHIFTED, at = ALONE, anew = false, hands: { moves = [], bends = [] } = {}, movedBy, handsElsewhere = false, newPage }) {
  const before = saved === undefined ? undefined : positionsShifted(saved, shift);
  const { arrows: kept, dropped } = withBends(read.arrows, before?.arrows ?? []);
  const { arrows, bentNow } = bendArrows(kept, bends);
  const placed = placesFor({ ...read, arrows }, before, moves, bentNow, newPage, { at, anew, movedBy, handsElsewhere });
  const handed = handsElsewhere || movedBy !== undefined || moves.length > 0 || bends.length > 0;
  return { ...placed, dropped, ...whereItStands(placed.text, placed.places, newPage), withoutHands: { ...read, arrows: kept }, before, handed, newPage };
}

/**
 * The flowchart placed by `placeFlowchart` drawn on `page`: `{ crossings, seen }`, what its arrows pass over and what of
 * it the measure of the page lets stand (`seenOf`). The page may hold other blocks: of what passes over, only what its
 * own arrows do is its.
 */
function drawnOn({ text, places, placedIn, bentIn, withoutHands, before, handed, newPage }, page) {
  drawText(text, places, () => page, placedIn, bentIn);
  const own = new Set(text.things.map(({ name }) => name));
  const crossings = page.crossings().filter(({ from }) => own.has(from));
  // Only a drawing made again compares with the one with no hand: a first drawing says all it passes over.
  const unhanded = before !== undefined && handed ? crossingsWithoutHands(withoutHands, before, newPage) : crossings;
  return { crossings, seen: seenOf(before, crossings, unhanded) };
}

/**
 * The drawing of the flowchart `read` (as `readFlowchart` gives it) alone on a page `newPage()` gives, for `svgPath`, placed
 * as `placeFlowchart` places it from `before` with the hands `{ moves, bends }`; checked, so a Refusal is thrown when it
 * fails a measure. `{ text, places, said, dropped, drawing, crossings }`: what `placeFlowchart` gives, the drawing and
 * what its arrows pass over.
 */
export function drawingOf(read, before, hands, svgPath, newPage) {
  const placed = placeFlowchart(read, { before, hands, newPage });
  const page = newPage();
  const { crossings, seen } = drawnOn(placed, page);
  const { text, places, said, dropped } = placed;
  return { text, places, said, dropped, drawing: page.drawingFor(svgPath, seen), crossings };
}

const provisional = (where) => `in a provisional place ${where}`;

// What a flowchart says of each thing placed again, by the list `placeAgain` gives it in; the lines come in this order.
const SAYS = {
  stayed: ({ name, was, size }) => [
    ...(size.width > was.width ? [`wider: ${name}, ${size.width} px so its words fit`] : []),
    ...(size.height > was.height ? [`taller: ${name}, ${size.height} px so its words fit`] : []),
  ],
  moved: ({ name, where }) => [`moved: ${name}, ${provisional(where)}`],
  news: ({ name, where }) => [`new: ${name}, ${provisional(where)}`],
  dropped: ({ from, to, label }) => [`dropped bends: arrow ${from} → ${to}${label === undefined ? '' : ` labelled "${label}"`}`],
  crosses: (crossing) => [crossingSaid(crossing)],
};

/** The lines a flowchart says, as text: what placing again says (`said`), the bends dropped and what its arrows pass over. */
const sayingOf = (lists) => Object.entries(SAYS).flatMap(([list, say]) => lists[list].flatMap(say));

/** The flowchart placed by `placeFlowchart` drawn on `page`, by the contract at the top of this file. */
function drawFlowchart(placed, page) {
  const { text, places, said, dropped } = placed;
  const { crossings, seen } = drawnOn(placed, page);
  return {
    positions: positionLines(positionsOf(places, text.things, text.arrows, crossings)),
    saying: sayingOf({ ...said, dropped, crosses: crossings }),
    seen,
  };
}

/** The drawer of a flowchart block, by the contract at the top of this file. */
export const flowchartDrawer = {
  reads: FLOWCHART_READS,
  read: readFlowchart,
  names: ({ things }) => things.map(({ name }) => name),
  readPositions: readPositionLines,
  place: placeFlowchart,
  draw: drawFlowchart,
};
