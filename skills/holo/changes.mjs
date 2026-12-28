// What a flowchart drawn says of where its things stand: the one place that says which of them it names. A thing that stands elsewhere, or is
// larger, than the drawing before had it, or than the command (--move) put it, is said, once: by what it is (`new:`), by where it went
// (`moved:`, a fence for all it takes along), by its size (`wider:`, `taller:`). One that stands exactly where the command put it is not; one the
// command put that does not stand there is said by its own name, also when a fence or its block took it along.
// It compares the places drawn with the places expected, whatever rule moved the things between the two; why a thing is not where it was
// expected is the step between the two that moved it: the rules (place-again.mjs, fence-names.mjs) give the places after each, one for what is new
// or grew and one for the name of each fence.
import assert from 'node:assert/strict';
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
 * The fence whose name moved what stands under `key`, undefined when what is new or grew did: that of the first of the `steps` from the places expected to the ones
 * drawn, `{ fence, from, to }`, that moved it by itself; with none, that moved it with the fence around it. A name comes first: `steps` begin with those.
 */
function movedBy(key, steps) {
  const step = steps.find(({ from, to }) => to.wentByItself(key, from)) ?? steps.find(({ from, to }) => to.standsApart(key, from));
  assert(step !== undefined, `"${key}" is not where it was expected, and nothing moved it`);
  return step.fence;
}

// The sides of a box, what a thing larger along each is said to be, and what a fence is larger for, `named` when its name asked for it: any
// other thing is larger only for its words.
const LARGER = [
  { side: 'width', larger: 'wider', fenceFits: (named) => (named ? 'its words fit' : 'what it holds fits') },
  { side: 'height', larger: 'taller', fenceFits: () => 'what it holds fits' },
];

/**
 * What the flowchart of `things` drawn at `places` says of them: `{ sizes, moved, news }`, each of a thing by its `name`, `news` in the order they
 * were placed: `sizes` the ones larger than expected, `{ name, larger, size, fits }`, once for each side; `moved` and `news` `{ name, where }`.
 * `stood`, `placed` and `moves` say where they are expected (`asCommanded`); `news` and `moved` (as `placeAgain` gives them) and the `steps`, `before` the
 * moves (`placeAgain`) and `after` them (`roomForNames`), why they are not there; `widened`, the fences made wider for their names in any of them.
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
  const reached = [...steps.before.map(({ fence, places: then }) => ({ fence, to: commanded(then) })), ...steps.after.map(({ fence, places: then }) => ({ fence, to: Sheet.of(then, things) }))]
    .map((step, index, all) => ({ ...step, from: index === 0 ? expected : all[index - 1].to }));
  const [byName, byWords] = [reached.filter(({ fence }) => fence !== undefined), reached.filter(({ fence }) => fence === undefined)];
  const whyMoved = (key) => {
    const fence = movedBy(key, [...byName, ...byWords]);
    return fence === undefined ? 'so what is new or grew has room' : `so the name of ${fence} has room`;
  };
  const withItsBlock = isAmong(moves.filter(({ asGiven }) => asGiven !== undefined));
  const wentByItself = (key) => drawn.wentByItself(key, expected);
  const notWhereGiven = (key, name) => namesOfMoves.has(name) && (drawn.standsApart(key, expected) || withItsBlock(name));
  const elsewhere = [...drawn.boxes.keys()].flatMap((key) => drawn.namesOf(key)
    .filter((name) => !isSaidNew(name) && !isPlacedAnew(name) && (wentByItself(key) || notWhereGiven(key, name)))
    .map((name) => ({ name, where: wentByItself(key) || !withItsBlock(name) ? whyMoved(key) : 'with its block' })));

  const sizes = things.filter(({ name, kind }) => kind !== 'legend' && !isSaidNew(name)).flatMap(({ name, kind }) => {
    const [was, now] = [expected, drawn].map((sheet) => sheet.boxes.get(name));
    return LARGER.filter(({ side }) => now[side] > was[side] + SAME)
      .map(({ side, larger, fenceFits }) => ({ name, larger, size: now[side], fits: kind === 'fence' ? fenceFits(widened.includes(name)) : 'its words fit' }));
  });
  return { sizes, moved: [...elsewhere, ...landedElsewhere], news: byRule(news) };
}
