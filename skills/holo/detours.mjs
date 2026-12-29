// How the first drawing (draw.mjs) turns an arrow that passes over a thing it does not join around it, as Claude would
// with --bend: of a few detours, each a bend beside what it passes over, on its right, left, below or above, a few
// distances out, and then, when none of those is clean (what it passes over is wide, or is several things in a row, and the line to
// a bend beside the middle still crosses it), each two bends along one of its sides, the shortest way first in each kind, it takes
// the first that passes over nothing, a thing or the label of another
// arrow, and brings nothing new on the page (no other arrow over anything, no label over another); when none does, the
// arrow stays as it is and the command says what it passes over. What a detour passes over is what the page says
// (crossingsAmong, strokes.mjs). A bend so placed is written in the drawing as one of --bend is.
// The arrows go around the things first, each judged on the page of the arrows between the same two things alone, the
// only ones whose lines move with it since they stand side by side (arrow-ends.mjs), on a page that has no names of
// fences: a line over a thing hides the thing, over a name a word, so a detour around a thing that passes over a name
// is good, and the names wait for the next turn, which never costs a thing; then those that pass over the label of
// another arrow or over the name of a fence go around them, judged on the page of those arrows and of the arrows whose
// labels it passes over, and
// a detour clean there is taken only when the whole page finds it clean too: a turned arrow takes its label with it, and
// every label keeps clear of every line, its own arrow's too (holo.mjs). The whole page costs as many arrows as the drawing has, so it
// judges only the first few detours the smaller one finds clean (`JUDGED_ON_WHOLE`): judging them all takes a crowded drawing twice as long and frees little more.
import { pairOf } from './arrow-ends.mjs';
import { isOnAnother } from './arrows-along.mjs';
import { bounds, centre } from './thing-room.mjs';
import { isOverThing, sameCrossing } from './refusals.mjs';
import { distance } from './strokes.mjs';

const DISTANCES = [30, 60, 90]; // between what an arrow goes around and the bend that takes it there
const JUDGED_ON_WHOLE = 6;      // detours of an arrow the whole page judges, at most


const lengthOf = (points) => points.slice(1).reduce((length, point, index) => length + distance(points[index], point), 0);

/**
 * The bends of each detour of an arrow from the box `from` to the box `to` around the box `around`: first those of one bend,
 * beside the middle of each side, then those of two, along each side from its end nearer to `from` to the other; each kind the shortest first.
 */
export function detoursAround(from, to, around) {
  const [x, y] = centre(around);
  const [start, end] = [centre(from), centre(to)];
  const withOneBend = DISTANCES.flatMap((distance) => [
    [around.x + around.width + distance, y], [around.x - distance, y], [x, around.y + around.height + distance], [x, around.y - distance],
  ]).map((bend) => [bend]);
  const nearerToStart = (bends) => (lengthOf([start, bends[0]]) <= lengthOf([start, bends[1]]) ? bends : [bends[1], bends[0]]);
  const withTwoBends = DISTANCES.flatMap((distance) => {
    const [left, right, above, below] = [around.x - distance, around.x + around.width + distance, around.y - distance, around.y + around.height + distance];
    return [[[right, above], [right, below]], [[left, above], [left, below]], [[left, below], [right, below]], [[left, above], [right, above]]];
  }).map(nearerToStart);
  const length = (bends) => lengthOf([start, ...bends, end]);
  const shortestFirst = (detours) => detours.map((bends) => bends.map((bend) => bend.map(Math.round))).sort((one, other) => length(one) - length(other));
  return [...shortestFirst(withOneBend), ...shortestFirst(withTwoBends)];
}

// What the line of `arrow` passes over, of crossings as `crossingsOf` (refusals.mjs) gives them.
const lineOf = (arrow) => (crossing) => crossing.label === undefined && crossing.from === arrow.from && crossing.to === arrow.to;

/** `arrows`, the one at `index` bent by `bends`. */
export const bentAt = (arrows, index, bends) => arrows.map((arrow, at) => (at === index ? { ...arrow, bends } : arrow));

/**
 * What says whether `arrows` pass over what a crossing says, `(crossing) => boolean`, `crossingsWith` as `detoured` takes it: the page is asked once, when the first
 * crossing comes, since most detours pass over nothing, or are not clean on a smaller page.
 */
function passedOverBy(crossingsWith, arrows) {
  let before;
  return (crossing) => {
    before ??= crossingsWith(arrows);
    return before.some(sameCrossing(crossing));
  };
}

/** What judges whether arrows pass over nothing that `arrows` do not, `(others) => boolean`, `crossingsWith` as `detoured` takes it. */
export function cleanOn(crossingsWith, arrows) {
  const wasPassedOver = passedOverBy(crossingsWith, arrows);
  return (others) => crossingsWith(others).every(wasPassedOver);
}

/** The page of the arrows whose lines move with that of `arrow`, and of those `alsoOn` picks: `(arrows) => arrows`. */
function pageAround(arrow, alsoOn = () => false) {
  const pair = pairOf(arrow);
  return (all) => all.filter((other) => pairOf(other) === pair || alsoOn(other));
}

/**
 * `arrows`, each of `turning` in their order that passes over a thing it does not join on the page `nearOf(arrow)`
 * gives, or over the boxes `under(arrow)`, given the bends of the first detour (see above) around them clean on that
 * page and on the one `wholeOf(arrow)` gives, if any, that brings it on no other (`isOnAnother`, arrows-along.mjs); as it is when none is.
 */
function turnedAround(arrows, boxes, crossingsWith, linesOf, { turning, nearOf, under = () => [], wholeOf }) {
  // The arrows with the one at `index` around the boxes `over`; as they are when no detour is clean.
  const around = (current, index, over) => {
    const arrow = current[index];
    const trial = (bends) => bentAt(current, index, bends);
    // An arrow from the same thing to the same one goes by the same names: what it passes over once this one is bent is its own, and does not stop this one.
    const isOfTwins = passedOverBy(crossingsWith, current.filter((other) => other !== arrow && other.from === arrow.from && other.to === arrow.to));
    const cleanAsBefore = (page) => {
      const wasPassedOver = passedOverBy(crossingsWith, page(current));
      return (bends) => crossingsWith(page(trial(bends))).every((after) => wasPassedOver(after) && (!lineOf(arrow)(after) || isOfTwins(after)));
    };
    const isClean = cleanAsBefore(nearOf(arrow));
    // The line of a bent arrow is the same whatever other arrows the page has (arrow-ends.mjs): one that alone passes over something is clean on no page.
    const isCleanAlone = (bends) => crossingsWith([{ ...arrow, label: undefined, bends }]).length === 0;
    const isCleanOnWhole = wholeOf === undefined ? () => true : cleanAsBefore(wholeOf(arrow));
    let judgedOnWhole = 0;
    const isTaken = (bends) => { judgedOnWhole += 1; return isCleanOnWhole(bends); };
    const found = detoursAround(boxes.get(arrow.from), boxes.get(arrow.to), bounds(over))
      .find((bends) => judgedOnWhole < JUDGED_ON_WHOLE && isCleanAlone(bends) && isClean(bends) && !isOnAnother(trial(bends), index, linesOf) && isTaken(bends));
    return found === undefined ? current : trial(found);
  };
  const turned = (current, index) => {
    const arrow = current[index];
    const thingsOver = crossingsWith(nearOf(arrow)(current)).filter((crossing) => isOverThing(crossing) && lineOf(arrow)(crossing)).map(({ over: { name } }) => boxes.get(name));
    const over = [...thingsOver, ...under(arrow)];
    return over.length === 0 ? current : around(current, index, over);
  };
  return arrows.reduce((current, arrow, index) => (turning.includes(arrow) ? turned(current, index) : current), arrows);
}

/**
 * The `arrows` of a holo text, each one not in `fixed` that passes over a thing it does not join, the label of another
 * arrow or the name of a fence given the bends of a detour that takes it around (see above), in their order, or as it
 * is when none does.
 * `boxes` (by name) are where the things stand; `crossingsWith(arrows)` is what `arrows` pass over on the page, as
 * `crossingsOf` (refusals.mjs) gives it, a label or the name of a fence passed over with where it stands;
 * `linesOf(arrows)` is the line the page draws for each.
 */
export function detoured(arrows, boxes, crossingsWith, linesOf, fixed = []) {
  const free = (all) => all.filter((arrow) => !fixed.includes(arrow));
  const crossingsButNames = (all) => crossingsWith(all).filter(({ over }) => over.kind !== 'fence name');
  const aroundThings = turnedAround(arrows, boxes, crossingsButNames, linesOf, { turning: free(arrows), nearOf: (arrow) => pageAround(arrow) });
  const crossings = crossingsWith(aroundThings);
  const owns = (other) => ({ from, to, label }) => other.from === from && other.to === to && other.label === label;
  // Not its own label: that moves with the arrow, so turning the arrow around it does not free it.
  const underOf = (arrow, kind) => crossings.filter(lineOf(arrow)).map(({ over }) => over).filter((over) => over.kind === kind);
  const labelsUnder = (arrow) => underOf(arrow, 'label').filter((label) => !owns(arrow)(label));
  const namesUnder = (arrow) => underOf(arrow, 'fence name');
  const writtenUnder = (arrow) => [...labelsUnder(arrow), ...namesUnder(arrow)].map(({ box }) => box);
  return turnedAround(aroundThings, boxes, crossingsWith, linesOf, {
    turning: free(aroundThings).filter((arrow) => writtenUnder(arrow).length > 0),
    nearOf: (arrow) => pageAround(arrow, (other) => labelsUnder(arrow).some(owns(other))),
    under: writtenUnder,
    wholeOf: () => (all) => all,
  });
}
