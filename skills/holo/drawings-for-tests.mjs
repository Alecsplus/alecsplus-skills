// What the tests that draw a flowchart ask of its drawing: used by flowchart.test.mjs and generated-for-tests.mjs.
import assert from 'node:assert/strict';
import { drawingOf } from './flowchart.mjs';
import { holo } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { positionLines, readPositionLines } from './flowchart-positions.mjs';
import { readZone, withZone } from './zone.mjs';

// The blank pages of a holo text read by `readHoloText`, as draw.mjs gives them to the drawer of its block.
export const newPageOf = ({ says, sources }, writtenIn = 'the text topic.holo.md') => () => holo({ says, sources, writtenIn });

/** How many pages `draw(newPage)` draws the arrows on, when it takes its blank pages from the `newPage` it is given, those of the holo text `read`. */
export function pagesDrawnBy(read, draw) {
  const blank = newPageOf(read);
  const drawn = [];
  draw(() => {
    const page = blank();
    return { ...page, arrows: (list) => { drawn.push(page); page.arrows(list); } };
  });
  return drawn.length;
}

export function drawn(markdown) {
  const read = readHoloText(markdown);
  assert.deepEqual(read.problems, []);
  const { text, places, crossings, drawing } = drawingOf(read.blocks[0].diagram, undefined, {}, 'topic.excalidraw', newPageOf(read));
  return { text, places, crossings, elements: drawing.elements };
}

export const apart = (one, other) => one.x + one.width <= other.x || other.x + other.width <= one.x
  || one.y + one.height <= other.y || other.y + other.height <= one.y;
export const holds = (outer, inner) => inner.x >= outer.x && inner.y >= outer.y
  && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;

// The positions `positions`, as the flowchart reads them back after draw.mjs wrote their lines in the zone of holo.
export function savedAndReadBack(saved) {
  const { positions, problems } = readPositionLines(readZone(withZone('', '<svg/>', positionLines(saved))).zone.lines.map(({ line }) => line));
  assert.deepEqual(problems, []);
  return positions;
}
