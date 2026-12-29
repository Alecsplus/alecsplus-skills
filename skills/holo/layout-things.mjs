// The things of a flowchart block as a layout reads them (layout.mjs): what each fence and each row of fences (fence-rows.mjs) holds,
// under which names, and the direction what it holds goes along.
import { DIRECTIONS } from './directions.mjs';
import { FENCE_ROW } from './fence-rows.mjs';

/**
 * The page in which a layout works, for `things` with their rows of fences among them (`withFenceRows`): the things by name, the
 * children of each fence and of each row (null: the top), the arrows, the order, and `room`, how far each of some things, by name, stands from
 * the one before it, along its column or its lane, more than the layout leaves (widening.mjs).
 */
export function contextOf(things, arrows, room = new Map()) {
  const childrenOf = new Map([[null, []], ...things.map(({ name }) => [name, []])]);
  things.forEach((thing) => childrenOf.get(thing.parent).push(thing));
  return { byName: new Map(things.map((thing) => [thing.name, thing])), childrenOf, arrows, room, order: new Map(things.map(({ name }, index) => [name, index])) };
}

export const isRow = ({ kind }) => kind === FENCE_ROW;
/** What a fence holds as the text says it, with no row between it and its fences. */
export const heldIn = (name, context) => context.childrenOf.get(name).flatMap((child) => (isRow(child) ? context.childrenOf.get(child.name) : [child]));
/** The names the text gives to a thing and to what it holds; a row of fences has none of its own. */
export const namesUnder = (thing, context) => [...(isRow(thing) ? [] : [thing.name]), ...context.childrenOf.get(thing.name).flatMap((child) => namesUnder(child, context))];

/** Whether a thing holds a row of fences, at any depth. */
export const hasRow = (thing, context) => isRow(thing) || context.childrenOf.get(thing.name).some((child) => hasRow(child, context));

/** How much more room than the layout leaves the things `names`, which start at one place, have before them. */
export const roomBefore = (names, { room }) => names.reduce((sum, name) => sum + (room.get(name) ?? 0), 0);

/** The direction what a fence holds is laid out along: the one it says, else the one it stands in. */
export const directionIn = (fence, around) => DIRECTIONS[fence.direction] ?? around;

/**
 * The direction the things in `container` (the name of a fence, null for the drawing) go along: that of the nearest
 * fence around them that says its own, else `block`, the one of the drawing.
 */
export function directionInside(container, byName, block) {
  const fence = container === null ? undefined : byName.get(container);
  return fence === undefined ? block : directionIn(fence, directionInside(fence.parent, byName, block));
}
