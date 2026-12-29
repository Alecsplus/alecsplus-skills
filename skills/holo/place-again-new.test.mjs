import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeAgain } from './place-again.mjs';
import { placeThings } from './layout.mjs';
import { COLUMN_GAP } from './thing-room.mjs';
import { ARROW_LABEL_SIZE, cardHeight, legendSize, measure } from './holo.mjs';
import { apart, holds } from './drawings-for-tests.mjs';
import { crowded, drawnBefore, placedBefore, rightOf, topDownFlowchartOf } from './placed-again-for-tests.mjs';
import { bottom } from './blocks-for-tests.mjs';


test('a new card an arrow brings down the column goes below what ties it, and what is below it in the column comes down as much as needed', () => {
  const old = topDownFlowchartOf('K["shop init"]', 'C["MySQL row"]', 'D["Mongo document"]', 'S["the night shift"]', 'K --> C', 'C --> D', 'S --> C');
  const before = placeThings(old);
  const { places, news } = placeAgain(topDownFlowchartOf('K["shop init"]', 'N["two prices"]', 'C["MySQL row"]', 'D["Mongo document"]', 'S["the night shift"]',
    'K --> N', 'N --> C', 'C --> D', 'S --> C'), drawnBefore(old));
  const [shop, added, row, documents] = ['K', 'N', 'C', 'D'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'N', where: 'beside K' }]);
  assert.equal(added.x + added.width / 2, shop.x + shop.width / 2);
  assert.equal(added.y, bottom(shop) + COLUMN_GAP);
  assert.deepEqual([row.y, documents.y - row.y], [bottom(added) + COLUMN_GAP, before.boxes.get('D').y - before.boxes.get('C').y]);
  assert.deepEqual([places.boxes.get('K'), places.boxes.get('S')], [before.boxes.get('K'), before.boxes.get('S')]);
});

test('a new card taller than the column it brings down pushes each thing below once: one pushed past the old bottom of the next does not push it back', () => {
  const old = topDownFlowchartOf('K["shop init"]', 'C["MySQL row"]', 'D["Mongo document"]', 'K --> C', 'C --> D');
  const before = placeThings(old);
  const { places, news } = placeAgain(topDownFlowchartOf('K["shop init"]', 'N["two<br>prices<br>for<br>every<br>till"]', 'C["MySQL row"]', 'D["Mongo document"]',
    'K --> N', 'N --> C', 'C --> D'), drawnBefore(old));
  const [added, row, documents] = ['N', 'C', 'D'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'N', where: 'beside K' }]);
  assert.ok(row.y > bottom(before.boxes.get('D')), 'N brings C past the old bottom of D');
  assert.deepEqual([row.y, documents.y - row.y], [bottom(added) + COLUMN_GAP, before.boxes.get('D').y - before.boxes.get('C').y]);
});

test('a new card in a fence goes inside it, and the fence grows to hold it, pushing down what stands below', () => {
  const old = topDownFlowchartOf('subgraph F["seen while working"]', 'X["does not work"]', 'end', 'Z["the report"]', 'F --> Z');
  const before = placeThings(old);
  const { places, news } = placeAgain(topDownFlowchartOf('subgraph F["seen while working"]', 'X["does not work"]', 'Y["built badly"]', 'end', 'Z["the report"]', 'F --> Z'), drawnBefore(old));
  const [fence, kept, added, report] = ['F', 'X', 'Y', 'Z'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'Y', where: 'at the bottom of F' }]);
  assert.ok(holds(fence, added) && apart(kept, added), JSON.stringify({ fence, added }));
  assert.deepEqual([fence.x, fence.y, kept], [before.boxes.get('F').x, before.boxes.get('F').y, before.boxes.get('X')]);
  assert.equal(report.y - bottom(fence), before.boxes.get('Z').y - bottom(before.boxes.get('F')));
});

test('a new card at the bottom of a fence that grows sideways pushes what stands beside the fence aside, keeping its gap', () => {
  const old = topDownFlowchartOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'B["Mongo document"]');
  const before = placedBefore(old, { F: { x: 20, y: 20, width: 250, height: 120 }, A: { x: 44, y: 64, width: 200 }, B: { x: 350, y: 40, width: 200 } });
  const { places, news } = placeAgain(topDownFlowchartOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'N["a note of the engine, written out in full words"]', 'end', 'B["Mongo document"]'), before);
  const [fence, kept, added, beside] = ['F', 'A', 'N', 'B'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'N', where: 'at the bottom of F' }]);
  assert.ok(holds(fence, added), JSON.stringify({ fence, added }));
  assert.deepEqual([kept, beside.y, beside.x - rightOf(fence)], [{ x: 44, y: 64, width: 200, height: cardHeight('MySQL row') }, 40, 80]);
});

test('a new card whose first place is taken tries the other places beside what ties it', () => {
  const old = topDownFlowchartOf(...crowded);
  const { places, news } = placeAgain(topDownFlowchartOf(...crowded, 'N["two prices"]', 'K -.-> N'), drawnBefore(old));
  const [shop, added] = ['K', 'N'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'N', where: 'beside K' }]);
  assert.ok(added.x + added.width <= shop.x && added.y === shop.y, JSON.stringify({ shop, added }));
});

test('a new card beside what ties it keeps room for the label of the arrow between them, at its right as at its left', () => {
  const label = 'puts it last in the queue of the day';
  const column = ['T["the title"]', 'K["shop init"]', 'B["MySQL row"]', 'T --> K', 'K --> B'];
  [['right', column], ['left', crowded]].forEach(([side, lines]) => {
    const { places, news } = placeAgain(topDownFlowchartOf(...lines, 'N["two prices"]', `K -.->|${label}| N`), drawnBefore(topDownFlowchartOf(...lines)));
    const [shop, added] = ['K', 'N'].map((name) => places.boxes.get(name));
    const [left, right] = side === 'right' ? [shop, added] : [added, shop];
    assert.deepEqual(news, [{ name: 'N', where: 'beside K' }]);
    assert.ok(right.x - (left.x + left.width) >= measure(label, ARROW_LABEL_SIZE).width && added.y === shop.y, JSON.stringify({ side, shop, added }));
  });
});

test('a new card with no free place beside what ties it goes to the bottom, below everything, and says so', () => {
  const old = topDownFlowchartOf(...crowded, 'you["the cashier"]:::persona', 'you --> K');
  const before = placeThings(old);
  const { places, news } = placeAgain(topDownFlowchartOf(...crowded, 'you["the cashier"]:::persona', 'you --> K', 'N["two prices"]', 'K -.-> N'), drawnBefore(old));
  const lowest = Math.max(...[...before.boxes.values()].map(bottom));
  assert.deepEqual(news, [{ name: 'N', where: 'at the bottom: no place beside K had room' }]);
  assert.equal(places.boxes.get('N').y, lowest + COLUMN_GAP);
  assert.deepEqual(new Map([...places.boxes].filter(([name]) => name !== 'N')), before.boxes);
});

test('a new legend entry joins the legend of its fence, which grows and pushes down what is below it', () => {
  const old = topDownFlowchartOf('k["plum: the store"]:::legend', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
  const before = placeThings(old);
  const { places, news } = placeAgain(topDownFlowchartOf('k["plum: the store"]:::legend', 'j["blue: the till"]:::legend', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B'), drawnBefore(old));
  const [{ x, y, items }] = places.legends;
  assert.deepEqual([[x, y, items.map(({ name }) => name)], news], [[before.legends[0].x, before.legends[0].y, ['k', 'j']], [{ name: 'j', where: 'in the legend' }]]);
  const legendBottom = (legend) => legend.y + legendSize(legend.items).height;
  assert.equal(places.boxes.get('A').y - legendBottom(places.legends[0]), before.boxes.get('A').y - legendBottom(before.legends[0]));
});

test('a new fence around things already drawn wraps them where they stand', () => {
  const old = topDownFlowchartOf('A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
  const before = placeThings(old);
  const { places, news } = placeAgain(topDownFlowchartOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'B["Mongo document"]', 'end', 'A --> B'), drawnBefore(old));
  assert.deepEqual(news, [{ name: 'F', where: 'around its things' }]);
  assert.ok(['A', 'B'].every((name) => holds(places.boxes.get('F'), places.boxes.get(name))));
  assert.deepEqual([places.boxes.get('A'), places.boxes.get('B')], [before.boxes.get('A'), before.boxes.get('B')]);
});
