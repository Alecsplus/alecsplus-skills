// How the things and arrows of a flowchart block are drawn on a page, where they are placed: the one place that says
// how each kind of thing is drawn (DRAWN_AS), read by the drawer (flowchart.mjs) and by a drawing made again, which asks
// the page what its arrows pass over (place-again.mjs).

import { arrowPaths } from './arrow-ends.mjs';
import { CARD_COLOR } from './holo.mjs';
import { footprint } from './layout.mjs';

const FENCE_COLOR = '#1f4e8c';

const centreOf = (box) => [box.x + box.width / 2, box.y + box.height / 2];
const figureAt = (thing, box) => {
  const [dx, dy] = footprint(thing).at;
  return [box.x + dx, box.y + dy];
};

// What a thing tells the page of itself: its name, its fence in the text, and where its place is fixed (`placed`).
const named = ({ name, parent }, placed) => ({ name, fence: parent, placed });

// How each kind of thing is drawn on the page in its box, telling the page which thing of the text it is; the start and the
// end are things of a state diagram (state-text.mjs), drawn as Mermaid draws them. A card and a text take the size of their
// box, not of their words: a drawing made again measures what stood before in the box it had, its words already new.
const DRAWN_AS = {
  fence: (page, thing, box, placed) => page.fence(box.x, box.y, box.width, box.height, thing.text, { color: thing.style.fill ?? FENCE_COLOR, thing: named(thing, placed) }),
  card: (page, thing, box, placed) => page.card(box.x, box.y, box.width, thing.text, {
    color: thing.style.fill ?? CARD_COLOR, corner: thing.corner, shape: thing.shape, opacity: thing.style.opacity, height: box.height, thing: named(thing, placed),
  }),
  segment: (page, thing, box, placed) => page.segment(box.x, box.y, box.width, box.height, {
    color: thing.style.fill, opacity: thing.style.opacity, thing: named(thing, placed),
  }),
  slot: (page, thing, box, placed) => page.slot(box.x, box.y, box.width, box.height, thing.text, { thing: named(thing, placed) }),
  text: (page, thing, box, placed) => page.text(box.x, box.y, thing.text, {
    size: thing.style.fontSize, color: thing.style.color, opacity: thing.style.opacity, width: box.width, height: box.height, thing: named(thing, placed),
  }),
  person: (page, thing, box, placed) => page.person(...figureAt(thing, box), thing.text, { color: thing.style.fill, thing: named(thing, placed) }),
  claude: (page, thing, box, placed) => page.claude(...figureAt(thing, box), thing.text, { thing: named(thing, placed) }),
  start: (page, thing, box, placed) => page.dot(...centreOf(box), { name: thing.name, thing: named(thing, placed) }),
  end: (page, thing, box, placed) => page.bullseye(...centreOf(box), { name: thing.name, thing: named(thing, placed) }),
};

/**
 * The page of a flowchart block: its things and arrows, as `readFlowchart` gives them (the arrows with their `bends`, if
 * any), drawn on the blank page `newPage()` gives, where `placeThings` puts each thing; `placedIn` gives, by the name of a
 * thing, where its place is fixed when that is not the text (a --move, a position saved before), or undefined when the
 * text places it; `bentIn` gives the same for the bends of an arrow of the text (a --bend), when it has any.
 */
export function drawText({ things, arrows }, { boxes, legends }, newPage, placedIn = () => undefined, bentIn = () => undefined) {
  const page = newPage();
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  for (const thing of [...drawn.filter(({ kind }) => kind === 'fence'), ...drawn.filter(({ kind }) => kind !== 'fence')]) {
    DRAWN_AS[thing.kind](page, thing, boxes.get(thing.name), placedIn(thing.name));
  }
  for (const { x, y, items } of legends) page.legend(x, y, items.map(({ text, style: { fill } }) => ({ sample: 'card', color: fill ?? CARD_COLOR, text })));
  page.arrows(arrowPaths(arrows, things, boxes).map((path, index) => {
    const { from, to, stroke, start, end, label, color } = arrows[index];
    return { from: path[0], to: path.at(-1), stroke, start, end, color, label, bends: path.slice(1, -1), joins: { from, to, label, placed: bentIn(arrows[index], arrows) } };
  }));
  return page;
}
