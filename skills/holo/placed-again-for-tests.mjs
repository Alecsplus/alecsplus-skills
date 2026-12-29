// What the tests that draw a flowchart again ask of it: the flowchart read from its lines, the positions the drawing before carries, the drawing made again from them.
import assert from 'node:assert/strict';
import { placeAgain } from './place-again.mjs';
import { positionLines, positionsOf, readPositionLines } from './flowchart-positions.mjs';
import { readHoloText } from './holo-text.mjs';
import { readZone, withZone } from './zone.mjs';
import { placeThings } from './layout.mjs';
import { cardHeight, holo } from './holo.mjs';
import { drawText } from './flowchart-page.mjs';
import { kindNamed } from './thing-kinds.mjs';

export const crowded = ['T["the title"]', 'K["shop init"]', 'B["MySQL row"]', 'R["Mongo document"]', 'T --> K', 'K --> B', 'K --> R'];

export const flowchartOf = (direction, ...block) => {
  const read = readHoloText(`Says: one row\n\nSources:\n- db/schema.sql:42\n\n\`\`\`mermaid\nflowchart ${direction}\n${block.join('\n')}\n\`\`\`\n`);
  assert.deepEqual(read.problems, []);
  return read.blocks[0].diagram;
};
export const topDownFlowchartOf = (...block) => flowchartOf('TB', ...block);
// What the page drawn from `text` with its things in `places` says its arrows and their labels pass over.
export const drawnCrossings = (text, places) => drawText(text, places, () => holo({ says: 'one row', sources: ['db/schema.sql:42'], writtenIn: 'topic.holo.md' })).crossings();
// The positions a drawing of `text` carries, as the flowchart reads them back from the zone of holo.
export function drawnBefore(text, places = placeThings(text)) {
  const { positions, problems } = readPositionLines(readZone(withZone('', '<svg/>', positionLines(positionsOf(places, text.things))), 'topic.holo.md').zone.lines.map(({ line }) => line));
  assert.deepEqual(problems, []);
  return positions;
}
// `placeAgain`, with `resized`: the names of the things sized by their words that stand where the drawing before put them, in another size.
export function drawnAgain(text, before) {
  const again = placeAgain(text, before);
  const isResized = (name) => kindNamed(text.things.find((thing) => thing.name === name).kind).isSizedByWords
    && ['width', 'height'].some((side) => again.places.boxes.get(name)[side] !== again.stood.boxes.get(name)[side]);
  return { ...again, resized: again.kept.filter(isResized) };
}

// The positions of a drawing as a test places it: each card as high as its words, `boxes` by name.
export const placedBefore = (text, boxes) => drawnBefore(text, {
  boxes: new Map(Object.entries(boxes).map(([name, box]) => [name, { height: cardHeight(text.things.find((thing) => thing.name === name).text), ...box }])),
  legends: [],
});
export const rightOf = ({ x, width }) => x + width;
