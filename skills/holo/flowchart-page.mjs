// How the things and arrows of a flowchart block are drawn on a page, where they are placed: each thing as its kind is
// drawn (thing-kinds.mjs), for the drawer (flowchart.mjs) and for a drawing made again, which asks the page what its arrows
// pass over (place-again.mjs).

import { arrowPaths } from './arrow-ends.mjs';
import { drawnLine } from './drawn-line.mjs';
import { footprint } from './thing-room.mjs';
import { kindNamed } from './thing-kinds.mjs';

// The box `box` of a figure with its corner where the page draws the figure from.
const figureAt = (thing, box) => {
  const [dx, dy] = footprint(thing).at;
  return { ...box, x: box.x + dx, y: box.y + dy };
};

// Draws `thing` in `box`, telling the page whose mark it is: its name, its fence in the text, and where its place is fixed (`placed`).
function drawThing(page, thing, box, placed) {
  const kind = kindNamed(thing.kind);
  kind.draw(page, thing, kind.isFigure ? figureAt(thing, box) : box, { name: thing.name, fence: thing.parent, placed });
}

/**
 * Whether the line the page of `drawText` draws for a bent arrow passes over a thing it does not join, `(arrow) => boolean`,
 * the things standing in `places`. The things are drawn once, for however many arrows are asked about: the line of a bent
 * arrow is the same whatever other arrows its page has (arrow-ends.mjs).
 */
export function bentOverThingOn(things, places, newPage) {
  const page = drawText({ things, arrows: [] }, places, newPage);
  return (arrow) => page.passesOverThing({ from: arrow.from, to: arrow.to }, drawnLine(arrowPaths([arrow], things, places.boxes)[0]));
}

/**
 * The page of a flowchart block: its things and arrows, as `readFlowchart` gives them (the arrows with their `bends`, if
 * any), drawn on the blank page `newPage()` gives, where `placeThings` puts each thing; `placedIn` gives, by the name of a
 * thing, or of an entry for its legend, where its place is fixed when that is not the text (a --move, a position saved before), or undefined when the
 * text places it; `bentIn` gives the same for the bends of an arrow of the text (a --bend), when it has any.
 */
export function drawText({ things, arrows }, { boxes, legends }, newPage, placedIn = () => undefined, bentIn = () => undefined) {
  const page = newPage();
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  for (const thing of [...drawn.filter(({ kind }) => kind === 'fence'), ...drawn.filter(({ kind }) => kind !== 'fence')]) {
    drawThing(page, thing, boxes.get(thing.name), placedIn(thing.name));
  }
  for (const { x, y, items } of legends) {
    const [{ name: entry }] = items;
    page.legend(x, y, items.map(({ text, style: { fill } }) => ({ color: fill, text })), { entry, placed: placedIn(entry) });
  }
  page.arrows(arrowPaths(arrows, things, boxes).map((path, index) => {
    const { from, to, stroke, start, end, label, color } = arrows[index];
    return { from: path[0], to: path.at(-1), stroke, start, end, color, label, bends: path.slice(1, -1), joins: { from, to, label, placed: bentIn(arrows[index], arrows) } };
  }));
  return page;
}
