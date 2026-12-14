import { drawnLine } from './drawn-line.mjs';
import { fencesAround } from './fences.mjs';

// What an arrow passes over on the page, judged on the line the page draws for it (drawn-line.mjs): one judgment of
// what an arrow of a text may not pass over for the place chosen for a thing (place-again.mjs) and the drawing refused
// (refusals.mjs).

/** The straight lines between the points of `path`, `[[from, to], ...]`, one for each stretch. */
export const strokesOf = (path) => path.slice(1).map((point, index) => [path[index], point]);

/** Whether the segment from `from` to `to` passes through the inside of `box`, not only along its border. */
export function crosses(box, [from, to]) {
  const spans = [[box.x, box.width], [box.y, box.height]].map(([low, size], axis) => {
    const step = to[axis] - from[axis];
    const still = from[axis] > low && from[axis] < low + size ? [-Infinity, Infinity] : [Infinity, -Infinity];
    return step === 0 ? still : [(low - from[axis]) / step, (low + size - from[axis]) / step].sort((one, other) => one - other);
  });
  return Math.max(0, ...spans.map(([enter]) => enter)) < Math.min(1, ...spans.map(([, leave]) => leave));
}

// The kinds of thing an arrow of a holo text must not pass over: what is drawn filled or written. A fence holds things,
// so it is none.
const OBSTACLE_KINDS = new Set(['card', 'slot', 'person', 'claude', 'text']);

/**
 * Each arrow of a holo text that passes over a thing it does not join, `[{ arrow, over }]`, an item of `arrows` with an
 * item of `things`, arrow by arrow in their order: `arrows` are `{ from, to, path }`, the names of the two things an
 * arrow joins and the points it is drawn along, `[start, ...bends, end]`, judged on the line the page draws along them
 * (`drawnLine`); `things` are `{ name, kind, fence, box }`, with the name of the fence the text
 * puts a thing in (null: none) and the box it is drawn in. An arrow joins its two things and what stands inside a
 * fence it joins, at any depth: it passes over none of them.
 */
export function crossingsAmong(things, arrows) {
  const fenceOf = new Map(things.map(({ name, fence }) => [name, fence]));
  const fenceNamed = (name) => fenceOf.get(name);
  const obstacles = things.filter(({ kind }) => OBSTACLE_KINDS.has(kind));
  return arrows.flatMap((arrow) => {
    const joined = (name) => [name, ...fencesAround(name, fenceNamed)].some((holder) => holder === arrow.from || holder === arrow.to);
    const strokes = strokesOf(drawnLine(arrow.path));
    return obstacles.filter(({ name, box }) => !joined(name) && strokes.some((stroke) => crosses(box, stroke)))
      .map((over) => ({ arrow, over }));
  });
}
