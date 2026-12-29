import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeAgain } from './place-again.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { COLUMN_GAP } from './thing-room.mjs';
import { cardHeight } from './holo.mjs';
import { holds } from './drawings-for-tests.mjs';
import { drawnAgain, drawnBefore, drawnCrossings, placedBefore, rightOf, topDownFlowchartOf } from './placed-again-for-tests.mjs';

test('a card that takes lines more over an arrow passing below it is placed as a new thing is, and said moved, not new', () => {
  const old = topDownFlowchartOf('X["shop init"]', 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z');
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const before = drawnBefore(old, { boxes: new Map([at('X', 200, 20), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] });
  const { news, resized, moved } = drawnAgain(topDownFlowchartOf('X["shop init<br>for<br>every<br>till"]', 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z'), before);
  assert.deepEqual([news, resized, moved], [[], [], [{ name: 'X', where: 'at the bottom' }]]);
});

test('a text that takes lines more over an arrow passing below it is placed as a new thing is, and said moved, not new', () => {
  const old = topDownFlowchartOf('X["shop init"]:::text', 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z');
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const before = drawnBefore(old, { boxes: new Map([at('X', 240, 50), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] });
  const { news, resized, moved } = drawnAgain(topDownFlowchartOf('X["shop init<br>for<br>every<br>till"]:::text', 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z'), before);
  assert.deepEqual([news, resized, moved], [[], [], [{ name: 'X', where: 'at the bottom' }]]);
});

test('a card grown where an arrow crosses it goes to the bottom of its fence, and what stands beside the fence moves aside', () => {
  const old = topDownFlowchartOf('subgraph F["the store keeps"]', 'K["MySQL row"]', 'C["shop init"]', 'end', 'P["Mongo document"]', 'B["two prices"]', 'C --> P');
  const before = placedBefore(old, {
    F: { x: 100, y: 20, width: 300, height: 240 }, K: { x: 150, y: 64, width: 200 }, C: { x: 150, y: 180, width: 200 },
    P: { x: -250, y: -100, width: 180 }, B: { x: 480, y: 64, width: 150 },
  });
  const words = 'MySQL row of every night shift, kept';
  const { places, resized, moved } = drawnAgain(topDownFlowchartOf('subgraph F["the store keeps"]', `K["${words}"]`, 'C["shop init"]', 'end', 'P["Mongo document"]', 'B["two prices"]', 'C --> P'), before);
  const [fence, card, beside] = ['F', 'K', 'B'].map((name) => places.boxes.get(name));
  assert.deepEqual([resized, moved], [[], [{ name: 'K', where: 'at the bottom of F' }]]);
  assert.ok(holds(fence, card), JSON.stringify({ fence, card }));
  assert.deepEqual([beside.y, beside.x - rightOf(fence)], [64, 80]);
});

test('a card grown over the arrows as they are drawn, side by side a label apart, is placed as a new thing is, though the line between the centres is clear', () => {
  const lines = (count) => ['shop init', ...Array(count - 1).fill('and')].join('<br>');
  const arrows = ['Y --> |reads| Z', 'Z --> Y'];
  const old = topDownFlowchartOf('X["shop init"]', 'Y["MySQL row"]', 'Z["Mongo document"]', ...arrows);
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const grownHeight = cardHeight(lines(4).replaceAll('<br>', '\n'));
  const before = drawnBefore(old, { boxes: new Map([at('X', 200, 120 - grownHeight), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] });
  const { resized, moved } = drawnAgain(topDownFlowchartOf(`X["${lines(4)}"]`, 'Y["MySQL row"]', 'Z["Mongo document"]', ...arrows), before);
  assert.deepEqual([resized, moved], [[], [{ name: 'X', where: 'at the bottom' }]]);
});

test('a card grown where an arrow with bends passes is placed as a new thing is, as the arrow is drawn through its bends; the same arrow straight leaves it where it stood', () => {
  const block = (words) => [`X["${words}"]`, 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z'];
  const old = topDownFlowchartOf(...block('shop init'));
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const before = drawnBefore(old, { boxes: new Map([at('X', 200, -300), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] });
  const grown = topDownFlowchartOf(...block('shop init<br>for<br>every<br>till'));
  assert.deepEqual([drawnAgain(grown, before).moved, drawnAgain(grown, before).resized], [[], ['X']]);
  const bent = { ...grown, arrows: grown.arrows.map((arrow) => ({ ...arrow, bends: [[290, -200]] })) };
  assert.deepEqual([drawnAgain(bent, before).moved, drawnAgain(bent, before).resized], [[{ name: 'X', where: 'at the bottom' }], []]);
});

test('a card grown where an arrow with bends passed over it already stays where it was: the arrow passes over it no more than before', () => {
  const block = (words) => [`X["${words}"]`, 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z'];
  const old = topDownFlowchartOf(...block('shop init'));
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const before = drawnBefore(old, { boxes: new Map([at('X', 200, -300), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] });
  const grown = topDownFlowchartOf(...block('shop init<br>for<br>every<br>till'));
  const bent = { ...grown, arrows: grown.arrows.map((arrow) => ({ ...arrow, bends: [[290, -280]] })) };
  const { places, resized, moved } = drawnAgain(bent, before);
  assert.deepEqual([moved, resized], [[], ['X']]);
  assert.deepEqual([places.boxes.get('X').x, places.boxes.get('X').y], [200, -300]);
});

test('a card that takes lines more where it would push what is below it onto an arrow is placed as a new thing is, where no arrow passes over anything', () => {
  const block = (words) => [`K["${words}"]`, 'B["MySQL row"]', 'X["Mongo document"]', 'Y["two prices"]', 'X --> Y'];
  const old = topDownFlowchartOf(...block('shop init'));
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const below = first.boxes.get('K').height + COLUMN_GAP;
  // The arrow from X to Y, over 720 px long, is drawn as an arc that bows 36 px below the straight line between its
  // ends, the most an arc bows: the line passes over B, the arc 10 px below it.
  const arrowAt = below + first.boxes.get('B').height + 10 - 36;
  const centred = (name) => arrowAt - first.boxes.get(name).height / 2;
  const before = drawnBefore(old, { boxes: new Map([at('K', 0, 0), at('B', 0, below), at('X', 600, centred('X')), at('Y', -600, centred('Y'))]), legends: [] });
  const { places, resized, moved } = drawnAgain(topDownFlowchartOf(...block('shop init<br>for every till')), before);
  assert.deepEqual([resized, moved], [[], [{ name: 'K', where: 'at the bottom' }]]);
  assert.equal(places.boxes.get('B').y, below);
});

// The things of a state diagram block with the lines `block`.
const stateOf = (...block) => {
  const read = readHoloText(`Says: one row\n\nSources:\n- db/schema.sql:42\n\n\`\`\`mermaid\nstateDiagram-v2\n${block.join('\n')}\n\`\`\`\n`);
  assert.deepEqual(read.problems, []);
  return read.blocks[0].diagram;
};

test('a new state is placed where no arrow passes over the start of the state diagram, as where none passes over a card', () => {
  const old = stateOf('[*] --> P', 'P --> Q');
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  // The start stands where the arrow from N to Q, drawn from below P, passes: N goes above P instead.
  const before = drawnBefore(old, { boxes: new Map([at('P', 0, 0), at('Q', 900, 0), at('root_start', 433, 52)]), legends: [] });
  const { places } = placeAgain(stateOf('[*] --> P', 'P --> Q', 'N --> P', 'N --> Q'), before);
  assert.ok(places.boxes.get('N').y < places.boxes.get('P').y, JSON.stringify(places.boxes.get('N')));
});

test('a card grown beside an arrow with a long label is placed where the label as drawn covers nothing, as a first drawing of the same text leaves none covered', () => {
  const lines = (name) => ['A["MySQL row"]', `B["${name}"]`, 'C["shop init"]', 'Q["q"]', 'A --> B', 'B --> C', 'B -->|a very very very long label of words standing here| Q'];
  const old = topDownFlowchartOf(...lines('Mongo document'));
  const grown = topDownFlowchartOf(...lines('Mongo document of every night shift and of every day too'));
  const { places } = placeAgain(grown, drawnBefore(old));
  assert.deepEqual(drawnCrossings(grown, places), drawnCrossings(grown, placeThings(grown)));
});
