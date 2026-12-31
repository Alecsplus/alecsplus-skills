// How the things and arrows of a flowchart block are drawn on a page, where they are placed: each thing as its kind is
// drawn (thing-kinds.mjs), for the drawer (flowchart.mjs) and for a drawing made again, which asks the page what its arrows
// pass over (place-again.mjs).

import { pairOf, pathsAmong } from './arrow-ends.mjs';
import { drawnLine } from './drawn-line.mjs';
import { sameCrossing } from './crossings.mjs';
import { remembered } from './remembered.mjs';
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


/** The arrows of a text as the page draws them (`arrows`, holo.mjs), each along its path of `paths`; `bentIn` as `drawText` takes it. */
const drawnAlong = (arrows, paths, bentIn = () => undefined) => arrows.map((arrow, index) => {
  const { from, to, stroke, start, end, label, color } = arrow;
  const path = paths[index];
  return { from: path[0], to: path.at(-1), stroke, start, end, color, label, bends: path.slice(1, -1), joins: { from, to, label, placed: bentIn(arrow, arrows) } };
});

/**
 * The path of each of `arrows` among `things` drawn on `page` in `boxes`: as `aimed` gives it, its ends apart from those beside them
 * (`pathsAmong`, arrow-ends.mjs) when that brings nothing new under a line or a label, since a word covered costs more than two arrows near each other.
 * Arrows between the same two things move together or not at all: one moved alone could end on the other.
 * The one place where the page parts ends, at a first drawing and at one made again: what was free stays free.
 */
function pathsOnPage(page, arrows, things, boxes) {
  const paths = pathsAmong(things, boxes);
  const aimed = paths.aimed(arrows);
  const parted = paths.apart(aimed, arrows);
  const pairs = arrows.map(pairOf);
  const moved = [...new Set(pairs.filter((_, index) => String(parted[index]) !== String(aimed[index])))];
  const someMoved = () => {
    const crossingsWith = page.crossingsWithArrows();
    const crossingsAlong = (paths) => crossingsWith(drawnAlong(arrows, paths));
    return moved.reduce(({ paths, crossings }, pair) => {
      const together = paths.map((path, index) => (pairs[index] === pair ? parted[index] : path));
      const after = crossingsAlong(together);
      return after.every((crossing) => crossings.some(sameCrossing(crossing))) ? { paths: together, crossings: after } : { paths, crossings };
    }, { paths: aimed, crossings: crossingsAlong(aimed) }).paths;
  };
  return moved.length > 0 ? someMoved() : aimed;
}

/**
 * What judges arrows among `things` that stand in `places`, `{ crossingsWith, linesOf }`. `crossingsWith(arrows)` is what they pass over, as the page `drawText` draws
 * with them says it, before it parts their ends, which brings nothing new (`pathsOnPage`); `linesOf(arrows)` the lines the page draws for them, their
 * ends apart, as `drawnLine` (drawn-line.mjs) gives them. The things are drawn once, for however many arrows are asked about.
 */
export function arrowsJudgedOn(things, places, newPage) {
  const crossingsWithDrawn = thingsDrawn(things, places, newPage).crossingsWithArrows();
  const { aimed, apart } = pathsAmong(things, places.boxes);
  const lineOf = remembered(drawnLine, String);
  return {
    crossingsWith: (arrows) => crossingsWithDrawn(drawnAlong(arrows, aimed(arrows))),
    linesOf: (arrows) => apart(aimed(arrows), arrows).map(lineOf),
  };
}

/**
 * The page of a flowchart block: its things and arrows, as `readFlowchart` gives them (the arrows with their `bends`, if
 * any), drawn on the blank page `newPage()` gives, where `placeThings` puts each thing; `placedIn` gives, by the name of a
 * thing, or of an entry for its legend, where its place is fixed when that is not the text (a --move, a position saved before), or undefined when the
 * text places it; `bentIn` gives the same for the bends of an arrow of the text (a --bend), when it has any.
 */
export function drawText({ things, arrows }, places, newPage, placedIn = () => undefined, bentIn = () => undefined) {
  const page = thingsDrawn(things, places, newPage, placedIn);
  page.arrows(drawnAlong(arrows, pathsOnPage(page, arrows, things, places.boxes), bentIn));
  return page;
}

/** The page of `drawText` before its arrows are drawn. */
function thingsDrawn(things, { boxes, legends }, newPage, placedIn = () => undefined) {
  const page = newPage();
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  for (const thing of [...drawn.filter(({ kind }) => kind === 'fence'), ...drawn.filter(({ kind }) => kind !== 'fence')]) {
    drawThing(page, thing, boxes.get(thing.name), placedIn(thing.name));
  }
  for (const { x, y, items } of legends) {
    const [{ name: entry }] = items;
    page.legend(x, y, items.map(({ text, style: { fill } }) => ({ color: fill, text })), { entry, placed: placedIn(entry) });
  }
  return page;
}
