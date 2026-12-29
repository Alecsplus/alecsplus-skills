// What a flowchart drawn says of where its things stand: the one place that says which of them it names. A thing that stands elsewhere, or is
// larger, than the drawing before had it, or than the command (--move) put it, is said, once: by what it is (`new:`), by where it went
// (`moved:`, a fence for all it takes along), by its size (`wider:`, `taller:`). One that stands exactly where the command put it is not; one the
// command put that does not stand there is said by its own name, also when a fence or its block took it along.
// It compares the places drawn with the places expected, whatever rule moved the things between the two; why a thing is not where it was
// expected is the step between the two that moved it: the rules (place-again.mjs, fence-names.mjs) give the places after each, one for what is new
// or grew and one for the name of each fence. When the command puts the whole block somewhere, by its corner, its things are expected where the
// block saved, carried rigid, would have them (`carriedRigid`): what moves the corner moves all the block holds away from there.
import assert from 'node:assert/strict';
import { cornerOf, shiftedPlaces } from './flowchart-positions.mjs';
import { moveThing } from './place-again.mjs';
import { SAME, Sheet } from './sheet.mjs';

/**
 * The places `placed` (as `placeAgain` gives them, before any --move), with what the `earlier` places have where they have it, as each of the `moves` puts it.
 * Those of the drawing before are where whoever has it and the command expects each thing.
 */
function asCommanded(earlier, things, { placed, moves }) {
  const legendEarlier = ({ items }) => earlier.legends.find((legend) => legend.items.some((item) => items.includes(item)));
  const start = {
    boxes: new Map([...placed.boxes].map(([name, box]) => [name, earlier.boxes.get(name) ?? box])),
    legends: placed.legends.map((legend) => { const { x, y } = legendEarlier(legend) ?? legend; return { ...legend, x, y }; }),
  };
  return moves.reduce((places, move) => moveThing(places, things, move, []).places, start);
}

/**
 * The places `stood` and the `steps` from them (as `changesOf` takes them) of a block whose top left corner the command puts at `cornerGiven`: `{ stood, steps }`,
 * `stood` where the block the drawing before had, `before` (as `readPositionLines` gives it), would have what the text still has once carried there rigid; each step before
 * the moves with the corner the block has after it there, the bends of its `arrows` with it, after a first one, `isGone`, for the corner without what is gone from the text.
 * The page puts there the corner the text alone gives the block, not the one it has with the things the command moves: one more step before the moves tells of what stands
 * elsewhere for that, which carries the block, rigid, to where it was placed; so no name that takes room after the moves is said to have moved it.
 */
export function carriedRigid({ stood, steps }, before, arrows, cornerGiven) {
  const carried = (places, corner) => shiftedPlaces(places, cornerGiven.x - corner.x, cornerGiven.y - corner.y);
  const byItsCorner = ({ places, ...step }) => ({ ...step, places: carried(places, cornerOf(places, arrows)) });
  const toWherePlaced = { places: steps.before.at(-1).places };
  return {
    stood: carried(stood, cornerOf(before, before.arrows)),
    steps: { before: [...[{ isGone: true, places: stood }, ...steps.before].map(byItsCorner), toWherePlaced], after: steps.after },
  };
}

/**
 * The first of the `steps` from the places expected to the ones drawn, each with the sheets `from` and `to`, that moved what stands under `key` by itself; with
 * none, that moved it with the fence around it.
 */
function movedBy(key, steps) {
  const step = steps.find(({ from, to }) => to.wentByItself(key, from)) ?? steps.find(({ from, to }) => to.standsApart(key, from));
  assert(step !== undefined, `"${key}" is not where it was expected, and nothing moved it`);
  return step;
}

/** Why a step moved what it moved: the name of its `fence`, what is gone from the text (`isGone`), or what is new or grew. */
const reasonOf = ({ fence, isGone }) => (fence !== undefined ? `so the name of ${fence} has room`
  : isGone ? 'so the block starts where --move puts it, without what is gone' : 'so what is new or grew has room');

// The sides of a box, what a thing larger along each is said to be, and what a fence is larger for, `named` when its name asked for it.
const LARGER = [
  { side: 'width', larger: 'wider', fenceFits: (named) => (named ? 'its words fit' : 'what it holds fits') },
  { side: 'height', larger: 'taller', fenceFits: () => 'what it holds fits' },
];
// What any other thing is larger for: a figure for itself too, since a card that became one is larger with the same words.
const fitsOf = (kind) => (kind === 'figure' ? 'its figure and name fit' : 'its words fit');

/**
 * What the flowchart of `things` drawn at `places` says of them: `{ sizes, moved, news }`, each of a thing by its `name`, `news` in the order they
 * were placed: `sizes` the ones larger than expected, `{ name, larger, size, fits }`, once for each side; `moved` and `news` `{ name, where }`.
 * `stood`, `placed` and `moves` say where they are expected (`asCommanded`); `news` and `moved` (as `placeAgain` gives them) and the `steps`, `before` the
 * moves (`placeAgain`, or `carriedRigid` with the whole block put by the command) and `after` them (`roomForNames`), why they are not there; `widened`, the fences made wider for their names in any of them.
 */
export function changesOf(things, places, { stood, placed, moves, news, moved: placedAnew, steps, widened }) {
  const commanded = (earlier) => Sheet.of(asCommanded(earlier, things, { placed, moves }), things);
  const [expected, drawn] = [commanded(stood), Sheet.of(places, things)];
  const namesOfMoves = new Set(moves.map(({ name }) => name));
  const byRule = (ones) => ones.filter(({ name }) => !namesOfMoves.has(name));
  const isAmong = (ones) => { const names = new Set(ones.map(({ name }) => name)); return (name) => names.has(name); };
  const [isNew, isPlacedAnew] = [byRule(news), byRule(placedAnew)].map(isAmong);
  const landedElsewhere = byRule(placedAnew).filter(({ name }) => drawn.standsApart(name, expected));
  // What a new thing holds is new with it: its `new:` says them all.
  const isSaidNew = (name) => !stood.boxes.has(name) && !namesOfMoves.has(name) && [name, ...drawn.fencesAround(name)].some(isNew);

  // Each step as the command leaves it: a fence made wider from its middle, then put by its left edge where the command says, moves what it holds.
  const reached = [
    ...steps.before.map(({ places: then, ...step }) => ({ ...step, to: commanded(then) })),
    ...steps.after.map(({ places: then, ...step }) => ({ ...step, to: Sheet.of(then, things) })),
  ].map((step, index, all) => ({ ...step, from: index === 0 ? expected : all[index - 1].to }));
  // A name comes first, what is gone last.
  const byReason = [({ fence }) => fence !== undefined, ({ fence, isGone }) => fence === undefined && !isGone, ({ isGone }) => isGone].flatMap((isOne) => reached.filter(isOne));
  const whyMoved = (key) => reasonOf(movedBy(key, byReason));
  const withItsBlock = isAmong(moves.filter(({ asGiven }) => asGiven !== undefined));
  const wentByItself = (key) => drawn.wentByItself(key, expected);
  const notWhereGiven = (key, name) => namesOfMoves.has(name) && (drawn.standsApart(key, expected) || withItsBlock(name));
  const elsewhere = [...drawn.boxes.keys()].flatMap((key) => drawn.namesOf(key)
    .filter((name) => !isSaidNew(name) && !isPlacedAnew(name) && (wentByItself(key) || notWhereGiven(key, name)))
    .map((name) => ({ name, where: wentByItself(key) || !withItsBlock(name) ? whyMoved(key) : 'with its block' })));

  const sizes = things.filter(({ name, kind }) => kind !== 'legend' && !isSaidNew(name)).flatMap(({ name, kind }) => {
    const [was, now] = [expected, drawn].map((sheet) => sheet.boxes.get(name));
    return LARGER.filter(({ side }) => now[side] > was[side] + SAME)
      .map(({ side, larger, fenceFits }) => ({ name, larger, size: now[side], fits: kind === 'fence' ? fenceFits(widened.includes(name)) : fitsOf(kind) }));
  });
  return { sizes, moved: [...elsewhere, ...landedElsewhere], news: byRule(news) };
}
