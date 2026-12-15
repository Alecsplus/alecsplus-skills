// How the first drawing (draw.mjs) turns an arrow that passes over a thing it does not join around it, as Claude would
// with --bend: of a few detours, each a bend beside what it passes over, on its right, left, below or above, a few
// distances out, the shortest way first, it takes the first that passes over nothing, a thing or the label of another
// arrow, and brings nothing new on the page (no other arrow over anything, no label over another); when none does, the
// arrow stays as it is and the command says what it passes over. What a detour passes over is what the page says
// (crossingsAmong, strokes.mjs). A bend so placed is written in the drawing as one of --bend is.
// The arrows go around the things first, each judged on the page of the arrows between the same two things alone, the
// only ones whose lines move with it since they stand side by side (arrow-ends.mjs), on a page that has no names of
// fences: a line over a thing hides the thing, over a name a word, so a detour around a thing that passes over a name
// is good, and the names wait for the next turn, which never costs a thing; then those that pass over the label of
// another arrow or over the name of a fence go around them, judged on the page of those arrows and of the arrows whose
// labels it passes over, and
// the detour so found is kept only when the whole page finds it clean too: a turned arrow takes its label with it, and
// every label keeps clear of every line, its own arrow's too (holo.mjs). The whole page costs as many arrows as the drawing has, so it judges
// one detour for each arrow at most; judging every detour on it leaves more arrows over things and takes twice the time.
import { pairOf } from './arrow-ends.mjs';
import { bounds } from './layout.mjs';
import { isOverThing, sameCrossing } from './refusals.mjs';

const DISTANCES = [30, 60, 90]; // between what an arrow goes around and the bend that takes it there

const centre = ({ x, y, width, height }) => [x + width / 2, y + height / 2];
const lengthOf = (points) => points.slice(1).reduce((length, point, index) => length + Math.hypot(point[0] - points[index][0], point[1] - points[index][1]), 0);

/** The bends of each detour of an arrow from the box `from` to the box `to` around the box `around`, the shortest first. */
function detoursAround(from, to, around) {
  const [x, y] = centre(around);
  const detours = DISTANCES.flatMap((distance) => [
    [around.x + around.width + distance, y], [around.x - distance, y], [x, around.y + around.height + distance], [x, around.y - distance],
  ]).map((bend) => [bend.map(Math.round)]);
  const length = (bends) => lengthOf([centre(from), ...bends, centre(to)]);
  return detours.sort((one, other) => length(one) - length(other));
}

// What the line of `arrow` passes over, of crossings as `crossingsOf` (refusals.mjs) gives them.
const lineOf = (arrow) => (crossing) => crossing.label === undefined && crossing.from === arrow.from && crossing.to === arrow.to;

/** The page of the arrows between the same two things as `arrow` and of those `alsoOn` picks: `(arrows) => arrows`. */
function pageAround(arrow, alsoOn = () => false) {
  const pair = pairOf(arrow);
  return (all) => all.filter((other) => pairOf(other) === pair || alsoOn(other));
}

/**
 * `arrows`, each of `turning` in their order that passes over a thing it does not join on the page `nearOf(arrow)`
 * gives, or over the boxes `under(arrow)`, given the bends of the first detour (see above) around them clean on that
 * page, when the page `wholeOf(arrow)` gives, if any, finds it clean too; else as it is.
 */
function turnedAround(arrows, boxes, crossingsWith, { turning, nearOf, under = () => [], wholeOf }) {
  const turned = (current, index) => {
    const arrow = current[index];
    const trial = (bends) => current.map((one, at) => (at === index ? { ...one, bends } : one));
    const cleanOn = (page, before = crossingsWith(page(current))) => (bends) => crossingsWith(page(trial(bends)))
      .every((after) => !lineOf(arrow)(after) && before.some(sameCrossing(after)));
    const near = nearOf(arrow);
    const crossings = crossingsWith(near(current));
    const over = [...crossings.filter((crossing) => isOverThing(crossing) && lineOf(arrow)(crossing)).map(({ over: name }) => boxes.get(name)), ...under(arrow)];
    const first = over.length === 0 ? undefined : detoursAround(boxes.get(arrow.from), boxes.get(arrow.to), bounds(over)).find(cleanOn(near, crossings));
    const found = first !== undefined && (wholeOf === undefined || cleanOn(wholeOf(arrow))(first)) ? first : undefined;
    return found === undefined ? current : trial(found);
  };
  return arrows.reduce((current, arrow, index) => (turning.includes(arrow) ? turned(current, index) : current), arrows);
}

/**
 * The `arrows` of a holo text, each one not in `fixed` that passes over a thing it does not join, the label of another
 * arrow or the name of a fence given the bends of a detour that takes it around (see above), in their order, or as it
 * is when none does.
 * `boxes` (by name) are where the things stand; `crossingsWith(arrows)` is what `arrows` pass over on the page, as
 * `crossingsOf` (refusals.mjs) gives it, a label or the name of a fence passed over with where it stands.
 */
export function detoured(arrows, boxes, crossingsWith, fixed = []) {
  const free = (all) => all.filter((arrow) => !fixed.includes(arrow));
  const crossingsButNames = (all) => crossingsWith(all).filter(({ overFenceName }) => overFenceName === undefined);
  const aroundThings = turnedAround(arrows, boxes, crossingsButNames, { turning: free(arrows), nearOf: (arrow) => pageAround(arrow) });
  const crossings = crossingsWith(aroundThings);
  const owns = (other) => ({ from, to, label }) => other.from === from && other.to === to && other.label === label;
  // Not its own label: that moves with the arrow, so turning the arrow around it does not free it.
  const labelsUnder = (arrow) => crossings.filter(lineOf(arrow)).map(({ overLabel }) => overLabel).filter((label) => label !== undefined && !owns(arrow)(label));
  const namesUnder = (arrow) => crossings.filter(lineOf(arrow)).map(({ overFenceName }) => overFenceName).filter((name) => name !== undefined);
  const writtenUnder = (arrow) => [...labelsUnder(arrow), ...namesUnder(arrow)].map(({ box }) => box);
  return turnedAround(aroundThings, boxes, crossingsWith, {
    turning: free(aroundThings).filter((arrow) => writtenUnder(arrow).length > 0),
    nearOf: (arrow) => pageAround(arrow, (other) => labelsUnder(arrow).some(owns(other))),
    under: writtenUnder,
    wholeOf: () => (all) => all,
  });
}
