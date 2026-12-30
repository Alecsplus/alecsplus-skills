// Which arrows of a drawing run one along the other, so that they are read as one: the detours of the first drawing (detours.mjs, detours-apart.mjs)
// bring no arrow on another, and part those that run along one. Two that join a thing to different things, one of them at least arriving, are to be told
// apart at that thing, where they are near for a short way already; two between the same two things, or that leave one thing together, are near
// from their start (arrow-ends.mjs), and are read as one when the bends of either bring them one on the other most of the way.
import { areToldApart } from './ends-apart.mjs';
import { distance, lengthOf, rectangleAround } from './strokes.mjs';

const NEAR = 16;     // between two lines, each with its head, that are read as one
const ALONG = 40;    // how long two lines that run one along the other are that near: two that cross are for less
const ON_TOP = 8;    // between two lines drawn one on the other
const MOST = 0.5;    // of the shorter of two such lines, that far from the other at most

const thingsOf = ({ from, to }) => [from, to];
/** Whether two arrows join a same thing: the only ones whose lines can move each other, and run one along the other. */
export const joinOneThing = (one, other) => thingsOf(one).some((name) => thingsOf(other).includes(name));
const isBent = ({ bends }) => bends.length > 0;

/** The points of `line` nearer than `near` to the line `other`, when `line` is that near for `along` px or more; none otherwise. */
function stretchAlong(line, other, near, along) {
  // Most of the points stand clear of the whole other line, and need no more judging.
  const { left, right, top, bottom } = rectangleAround(other);
  const isAbout = (x, y) => x > left - near && x < right + near && y > top - near && y < bottom + near;
  const isNear = line.map(([x, y]) => isAbout(x, y)
    && other.some(([otherX, otherY]) => Math.abs(otherX - x) < near && Math.abs(otherY - y) < near && distance([x, y], [otherX, otherY]) < near));
  const length = line.slice(1).reduce((sum, point, index) => sum + (isNear[index] && isNear[index + 1] ? distance(line[index], point) : 0), 0);
  return length < along ? [] : line.filter((_, index) => isNear[index]);
}

/** The points where the arrow `index` of `arrows` runs along another that joins one of its two things and `isRead` picks, `(one, other) => boolean`, each on the line of the other. */
function alongThose(arrows, index, linesOf, isRead) {
  const arrow = arrows[index];
  const around = arrows.filter((other) => joinOneThing(arrow, other));
  const isAsked = (other) => other !== arrow && isRead(arrow, other);
  const lines = around.some(isAsked) ? linesOf(around) : [];
  const own = lines[around.indexOf(arrow)];
  return lines.flatMap((line, at) => {
    const other = around[at];
    const [near, along] = areToldApart(arrow, other) ? [NEAR, ALONG] : [ON_TOP, MOST * Math.min(lengthOf(line), lengthOf(own))];
    return isAsked(other) ? stretchAlong(line, own, near, along) : [];
  });
}
const areBroughtTogether = (one, other) => !areToldApart(one, other) && (isBent(one) || isBent(other));

/** The points where the arrow `index` of `arrows` runs along another, each on the line of the other; none when it runs along none. `linesOf(arrows)` is the line the page draws for each. */
export const alongOthers = (arrows, index, linesOf) => alongThose(arrows, index, linesOf, (one, other) => areToldApart(one, other) || areBroughtTogether(one, other));

/** Whether a bend brings the arrow `index` of `arrows` on another between the same two things, or that leaves one thing with it: most of the way only one of the two is seen. */
export const isOnAnother = (arrows, index, linesOf) => alongThose(arrows, index, linesOf, areBroughtTogether).length > 0;
