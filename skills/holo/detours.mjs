// How the first drawing (draw.mjs) turns an arrow that passes over a thing it does not join around it, as Claude would
// with --bend: of a few detours, each a bend beside what it passes over, on its right, left, below or above, a few
// distances out, the shortest way first, it takes the first that passes over nothing and brings no other arrow over
// anything; when none does, the arrow stays as it is and the command says what it passes over. What a detour passes over
// is what the page says (crossingsAmong, strokes.mjs). A bend so placed is written in the drawing as one of --bend is.
import { pairOf } from './arrow-ends.mjs';
import { bounds } from './layout.mjs';
import { sameCrossing } from './refusals.mjs';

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


/**
 * The `arrows` of a holo text, each one not in `fixed` that passes over a thing it does not join given the bends of the
 * first detour that takes it around (see above), in their order, or as it is when none does. `boxes` (by name) are where
 * the things stand; `crossingsWith(arrows)` is what `arrows` pass over on the page, `[{ from, to, over }]`, as
 * `crossingsOf` (refusals.mjs) gives it. Only the arrows between the same two things as the one turned are judged with it:
 * they are the only ones whose line moves, since they stand side by side (arrow-ends.mjs).
 */
export function detoured(arrows, boxes, crossingsWith, fixed = []) {
  const ofArrow = (arrow) => (crossing) => crossing.from === arrow.from && crossing.to === arrow.to;
  const turned = (current, index) => {
    const arrow = current[index];
    const together = (all) => all.filter((other) => pairOf(other) === pairOf(arrow));
    const crossings = crossingsWith(together(current));
    const trial = (bends) => current.map((one, at) => (at === index ? { ...one, bends } : one));
    const clean = (bends) => crossingsWith(together(trial(bends))).every((after) => !ofArrow(arrow)(after) && crossings.some(sameCrossing(after)));
    const over = crossings.filter(ofArrow(arrow)).map(({ over: name }) => boxes.get(name));
    const found = over.length === 0 ? undefined : detoursAround(boxes.get(arrow.from), boxes.get(arrow.to), bounds(over)).find(clean);
    return found === undefined ? current : trial(found);
  };
  return arrows.reduce((current, arrow, index) => (fixed.includes(arrow) ? current : turned(current, index)), arrows);
}
