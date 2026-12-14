import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeAgain } from './place-again.mjs';
import { positionsMarkup, readPositions } from './positions.mjs';
import { readHoloText } from './holo-text.mjs';
import { COLUMN_GAP, legendFootprint, placeThings } from './layout.mjs';
import { cardHeight } from './holo.mjs';

const textOf = (...block) => {
  const text = readHoloText(`Says: one row\n\nSources:\n- db/schema.sql:42\n\n\`\`\`mermaid\nflowchart TB\n${block.join('\n')}\n\`\`\`\n`);
  assert.deepEqual(text.problems, []);
  return text;
};
// The positions a drawing of `text` carries, as draw.mjs reads them back from its SVG.
const drawnBefore = (text, places = placeThings(text)) => readPositions(`<svg><metadata>${positionsMarkup(places, text.things)}</metadata></svg>`, 'topic.svg');
const bottom = ({ y, height }) => y + height;
const holds = (outer, inner) => inner.x >= outer.x && inner.y >= outer.y
  && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
const apart = (one, other) => one.x + one.width <= other.x || other.x + other.width <= one.x
  || one.y + one.height <= other.y || other.y + other.height <= one.y;

test('a card with other words stays where it was with its width, and a thing gone from the text is gone from the drawing', () => {
  const before = placeThings(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A --> B', 'B --> C'));
  const { places, news } = placeAgain(textOf('A["MySQL row<br>every night"]', 'B["Mongo document"]', 'A --> B'),
    drawnBefore(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A --> B', 'B --> C')));
  const { x, y, width } = before.boxes.get('A');
  assert.deepEqual(places.boxes.get('A'), { x, y, width, height: cardHeight('MySQL row\nevery night') });
  assert.deepEqual(places.boxes.get('B'), before.boxes.get('B'));
  assert.equal(places.boxes.has('C'), false);
  assert.deepEqual(news, []);
});

test('a new card an arrow brings down the column goes below what ties it, and what is below it in the column comes down as much as needed', () => {
  const old = textOf('K["shop init"]', 'C["MySQL row"]', 'D["Mongo document"]', 'S["the night shift"]', 'K --> C', 'C --> D', 'S --> C');
  const before = placeThings(old);
  const { places, news } = placeAgain(textOf('K["shop init"]', 'N["two prices"]', 'C["MySQL row"]', 'D["Mongo document"]', 'S["the night shift"]',
    'K --> N', 'N --> C', 'C --> D', 'S --> C'), drawnBefore(old));
  const [shop, added, row, documents] = ['K', 'N', 'C', 'D'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'N', where: 'beside K' }]);
  assert.equal(added.x + added.width / 2, shop.x + shop.width / 2);
  assert.equal(added.y, bottom(shop) + COLUMN_GAP);
  assert.deepEqual([row.y, documents.y - row.y], [bottom(added) + COLUMN_GAP, before.boxes.get('D').y - before.boxes.get('C').y]);
  assert.deepEqual([places.boxes.get('K'), places.boxes.get('S')], [before.boxes.get('K'), before.boxes.get('S')]);
});

test('a new card in a fence goes inside it, and the fence grows to hold it, pushing down what stands below', () => {
  const old = textOf('subgraph F["seen while working"]', 'X["does not work"]', 'end', 'Z["the report"]', 'F --> Z');
  const before = placeThings(old);
  const { places, news } = placeAgain(textOf('subgraph F["seen while working"]', 'X["does not work"]', 'Y["built badly"]', 'end', 'Z["the report"]', 'F --> Z'), drawnBefore(old));
  const [fence, kept, added, report] = ['F', 'X', 'Y', 'Z'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'Y', where: 'at the bottom of F' }]);
  assert.ok(holds(fence, added) && apart(kept, added), JSON.stringify({ fence, added }));
  assert.deepEqual([fence.x, fence.y, kept], [before.boxes.get('F').x, before.boxes.get('F').y, before.boxes.get('X')]);
  assert.equal(report.y - bottom(fence), before.boxes.get('Z').y - bottom(before.boxes.get('F')));
});

const crowded = ['T["the title"]', 'K["shop init"]', 'B["MySQL row"]', 'R["Mongo document"]', 'T --> K', 'K --> B', 'K --> R'];

test('a new card whose first place is taken tries the other places beside what ties it', () => {
  const old = textOf(...crowded);
  const { places, news } = placeAgain(textOf(...crowded, 'N["two prices"]', 'K -.-> N'), drawnBefore(old));
  const [shop, added] = ['K', 'N'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'N', where: 'beside K' }]);
  assert.ok(added.x + added.width <= shop.x && added.y === shop.y, JSON.stringify({ shop, added }));
});

test('a new card with no free place beside what ties it goes to the bottom, below everything, and says so', () => {
  const old = textOf(...crowded, 'you["the cashier"]:::persona', 'you --> K');
  const before = placeThings(old);
  const { places, news } = placeAgain(textOf(...crowded, 'you["the cashier"]:::persona', 'you --> K', 'N["two prices"]', 'K -.-> N'), drawnBefore(old));
  const lowest = Math.max(...[...before.boxes.values()].map(bottom));
  assert.deepEqual(news, [{ name: 'N', where: 'at the bottom: no place beside K had room' }]);
  assert.equal(places.boxes.get('N').y, lowest + COLUMN_GAP);
  assert.deepEqual(new Map([...places.boxes].filter(([name]) => name !== 'N')), before.boxes);
});

test('a new legend entry joins the legend of its fence, which grows and pushes down what is below it', () => {
  const old = textOf('k["plum: the store"]:::legend', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
  const before = placeThings(old);
  const { places, news } = placeAgain(textOf('k["plum: the store"]:::legend', 'j["blue: the till"]:::legend', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B'), drawnBefore(old));
  const [{ x, y, items }] = places.legends;
  assert.deepEqual([[x, y, items.map(({ name }) => name)], news], [[before.legends[0].x, before.legends[0].y, ['k', 'j']], [{ name: 'j', where: 'in the legend' }]]);
  const legendBottom = (legend) => legend.y + legendFootprint(legend.items).height;
  assert.equal(places.boxes.get('A').y - legendBottom(places.legends[0]), before.boxes.get('A').y - legendBottom(before.legends[0]));
});

test('a new fence around things already drawn wraps them where they stand', () => {
  const old = textOf('A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
  const before = placeThings(old);
  const { places, news } = placeAgain(textOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'B["Mongo document"]', 'end', 'A --> B'), drawnBefore(old));
  assert.deepEqual(news, [{ name: 'F', where: 'around its things' }]);
  assert.ok(['A', 'B'].every((name) => holds(places.boxes.get('F'), places.boxes.get(name))));
  assert.deepEqual([places.boxes.get('A'), places.boxes.get('B')], [before.boxes.get('A'), before.boxes.get('B')]);
});
