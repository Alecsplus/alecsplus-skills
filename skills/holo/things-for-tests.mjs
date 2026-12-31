// The things and the arrows of a diagram as the tests write them by hand.
import { FIGURES } from './figures.mjs';

/** Who a thing drawn by hand is, said as a holo text says it: its name in the text, the fence the text puts it in (null: none) and, when its place is not the text's, where that place is fixed. */
export const named = (name, fence = null, placed = undefined) => ({ name, fence, placed });

/** A thing of any kind called `name`, with all that the row of a kind (thing-kinds.mjs) draws of one. */
export const thingOfAnyKind = (name) => ({ name, text: name, figure: FIGURES.database.strokes, style: {} });

/** A card called `name` as `readFlowchart` gives it, that says its name, in no fence. */
export const card = (name) => ({ name, kind: 'card', text: name, parent: null, style: {} });

/** A solid arrow from the thing `from` to the thing `to` that says `label`. */
export const arrow = (from, to, label) => ({ from, to, stroke: 'solid', label });
