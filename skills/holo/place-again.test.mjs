import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveThing, placeAgain } from './place-again.mjs';
import { Refusal } from './refusals.mjs';
import { placeThings } from './layout.mjs';
import { cardHeight, cardWidth } from './holo.mjs';
import { apart, holds } from './drawings-for-tests.mjs';
import { crowded, drawnAgain, drawnBefore, placedBefore, rightOf, topDownFlowchartOf } from './placed-again-for-tests.mjs';

test('a card with narrower words stays where it was with its width, what is below comes down as much as it grew taller, and a thing gone from the text is gone from the drawing', () => {
  const before = placeThings(topDownFlowchartOf('A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A --> B', 'B --> C'));
  const { places, news, resized, moved } = drawnAgain(topDownFlowchartOf('A["MySQL<br>row"]', 'B["Mongo document"]', 'A --> B'),
    drawnBefore(topDownFlowchartOf('A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A --> B', 'B --> C')));
  const { x, y, width } = before.boxes.get('A');
  assert.deepEqual(places.boxes.get('A'), { x, y, width, height: cardHeight('MySQL\nrow') });
  const grew = cardHeight('MySQL\nrow') - before.boxes.get('A').height;
  assert.deepEqual(places.boxes.get('B'), { ...before.boxes.get('B'), y: before.boxes.get('B').y + grew });
  assert.equal(places.boxes.has('C'), false);
  assert.deepEqual([news, moved, resized], [[], [], ['A']]);
});

test('a card whose words no longer fit grows from its centre as much as they need, where it stood, and its fence grows to hold it', () => {
  const old = topDownFlowchartOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'B["Mongo document"]', 'F --> B');
  const before = placeThings(old);
  const words = 'MySQL row of every night shift';
  const { places, resized, moved } = drawnAgain(topDownFlowchartOf('subgraph F["the store keeps"]', `A["${words}"]`, 'end', 'B["Mongo document"]', 'F --> B'), drawnBefore(old));
  const [was, card] = [before.boxes.get('A'), places.boxes.get('A')];
  assert.deepEqual([resized, moved], [['A'], []]);
  assert.deepEqual([card.x + card.width / 2, card.y, card.width], [was.x + was.width / 2, was.y, cardWidth(words)]);
  assert.ok(holds(places.boxes.get('F'), card), JSON.stringify({ fence: places.boxes.get('F'), card }));
  assert.deepEqual(places.boxes.get('B'), before.boxes.get('B'));
});

test('what stands where the drawing before put it is said kept: a card that grew in place is, one placed again or new is not', () => {
  const old = topDownFlowchartOf(...crowded);
  const words = 'shop init for every till in the shop';
  const grown = topDownFlowchartOf(...crowded.map((line) => (line.startsWith('K[') ? `K["${words}"]` : line)), 'N["two prices"]');
  assert.deepEqual(placeAgain(grown, drawnBefore(old)).kept, ['T', 'B', 'R']);
  const narrower = topDownFlowchartOf(...crowded.map((line) => (line.startsWith('B[') ? 'B["MySQL<br>row"]' : line)));
  assert.deepEqual(placeAgain(narrower, drawnBefore(old)).kept, ['T', 'K', 'B', 'R']);
});

test('a card grown over another where it stood tries the places beside what ties it, as a new card does, and what is below comes down', () => {
  const old = topDownFlowchartOf(...crowded);
  const before = placeThings(old);
  const words = 'shop init for every till in the shop';
  const { places, resized, moved } = drawnAgain(topDownFlowchartOf(...crowded.map((line) => (line.startsWith('K[') ? `K["${words}"]` : line))), drawnBefore(old));
  const card = places.boxes.get('K');
  assert.deepEqual([resized, moved], [[], [{ name: 'K', where: 'beside T' }]]);
  assert.ok(['T', 'B', 'R'].every((name) => apart(card, places.boxes.get(name))), JSON.stringify(Object.fromEntries(places.boxes)));
  assert.deepEqual([places.boxes.get('T'), places.boxes.get('R').x], [before.boxes.get('T'), before.boxes.get('R').x]);
  assert.ok(places.boxes.get('R').y > before.boxes.get('R').y);
});

test('a card grown from its centre whose fence grows over what stands at its left stays where it stood, and that thing moves aside', () => {
  const old = topDownFlowchartOf('subgraph F["the store keeps"]', 'K["MySQL row"]', 'end', 'Q["Mongo document"]');
  const before = placedBefore(old, { F: { x: 300, y: 20, width: 250, height: 120 }, K: { x: 325, y: 64, width: 200 }, Q: { x: 20, y: 40, width: 200 } });
  const words = 'MySQL row of every night shift, kept';
  const { places, resized, moved } = drawnAgain(topDownFlowchartOf('subgraph F["the store keeps"]', `K["${words}"]`, 'end', 'Q["Mongo document"]'), before);
  const [fence, beside] = ['F', 'Q'].map((name) => places.boxes.get(name));
  assert.deepEqual([resized, places.boxes.get('K').width, moved], [['K'], cardWidth(words), []]);
  assert.deepEqual([beside.y, fence.x - rightOf(beside)], [40, 80]);
});

test('a thing moved with --move goes where it is told, with the width given, and nothing else moves; a fence takes what it holds along', () => {
  const text = topDownFlowchartOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'B["Mongo document"]', 'k["plum: the store"]:::legend', 'F --> B');
  const before = placeThings(text);
  const card = moveThing(before, text.things, { name: 'B', x: 400, y: 10, size: [340] }, text.arrows).places;
  assert.deepEqual(card.boxes.get('B'), { ...before.boxes.get('B'), x: 400, y: 10, width: 340 });
  assert.deepEqual([card.boxes.get('F'), card.boxes.get('A'), card.legends], [before.boxes.get('F'), before.boxes.get('A'), before.legends]);
  const fence = moveThing(before, text.things, { name: 'F', x: before.boxes.get('F').x + 5, y: before.boxes.get('F').y + 7, size: [500, 300] }, text.arrows).places;
  assert.deepEqual(fence.boxes.get('F'), { x: before.boxes.get('F').x + 5, y: before.boxes.get('F').y + 7, width: 500, height: 300 });
  assert.deepEqual([fence.boxes.get('A').x, fence.boxes.get('A').y], [before.boxes.get('A').x + 5, before.boxes.get('A').y + 7]);
  assert.deepEqual([fence.boxes.get('B'), fence.legends], [before.boxes.get('B'), before.legends]);
});

test('a segment is thin at the first drawing, takes the width and the height given, and keeps them when the text around it changes', () => {
  const old = topDownFlowchartOf('name["capire"]:::text', 'done[" "]', 'todo[" "]');
  const first = placeThings(old);
  const { width, height } = first.boxes.get('done');
  assert.ok(height < cardHeight('x') / 2 && width > height, `${width} by ${height}`);
  const widthOnly = moveThing(first, old.things, { name: 'done', x: 32, y: 200, size: [46.8] }, old.arrows).places;
  assert.deepEqual(widthOnly.boxes.get('done'), { x: 32, y: 200, width: 46.8, height });
  const sized = moveThing(widthOnly, old.things, { name: 'todo', x: 78.8, y: 200, size: [31.2, 10] }, old.arrows).places;
  const { places, news, moved } = placeAgain(topDownFlowchartOf('name["scrivere"]:::text', 'done[" "]:::full', 'todo[" "]', 'new["Mongo document"]', 'classDef full fill:#d8d8d8'), drawnBefore(old, sized));
  assert.deepEqual([places.boxes.get('done'), places.boxes.get('todo')], [{ x: 32, y: 200, width: 46.8, height }, { x: 78.8, y: 200, width: 31.2, height: 10 }]);
  assert.deepEqual([news.map(({ name }) => name), moved], [['new'], []]);
});

test('moving a name the text does not have, or giving a size to a thing whose words make it, is refused with the name', () => {
  const text = topDownFlowchartOf('A["MySQL row"]', 'you["the cashier"]:::persona', 'store[("the orders")]', 'you --> A', 'A --> store');
  const before = placeThings(text);
  assert.throws(() => moveThing(before, text.things, { name: 'C', x: 0, y: 0, size: [] }, text.arrows), (error) => error instanceof Refusal && /the text has no thing named "C"/.test(error.message));
  assert.throws(() => moveThing(before, text.things, { name: 'you', x: 0, y: 0, size: [90] }, text.arrows), (error) => error instanceof Refusal && /"you" is a person: it takes x and y/.test(error.message));
  assert.throws(() => moveThing(before, text.things, { name: 'store', x: 0, y: 0, size: [90] }, text.arrows), (error) => error instanceof Refusal && /"store" is a figure: it takes x and y/.test(error.message));
  assert.throws(() => moveThing(before, text.things, { name: 'A', x: 0, y: 0, size: [300, 90] }, text.arrows), (error) => error instanceof Refusal && /"A" is a card: it takes x, y and width/.test(error.message));
});

test('drawn again, a card that changes shape stays where it stood and grows to the size its new shape needs for its words', () => {
  const plain = topDownFlowchartOf('A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
  const before = drawnBefore(plain);
  for (const shape of ['diamond', 'document', 'cloud']) {
    const shaped = { ...plain, things: plain.things.map((thing) => (thing.name === 'A' ? { ...thing, shape } : thing)) };
    const { places, resized } = drawnAgain(shaped, before);
    const [was, now] = [before.boxes.get('A'), places.boxes.get('A')];
    assert.deepEqual([now.x + now.width / 2, now.y, now.width, now.height], [was.x + was.width / 2, was.y, Math.max(was.width, cardWidth('MySQL row', { shape })), cardHeight('MySQL row', { shape })], shape);
    assert.ok(resized.includes('A'), `${shape} stands where it stood, in another size`);
  }
});

test('a diamond drawn again keeps the proportion of its shape: with its words as they were it is as it was, with fewer it keeps its size, and one kept lower than its shape has it takes its height back', () => {
  const [long, short] = ['is the row in the store?', 'stored?'].map((words) => topDownFlowchartOf(`A{"${words}"}`, 'B["shop init"]', 'A --> B'));
  const first = placeThings(long);
  const { x, y, width, height } = first.boxes.get('A');
  for (const text of [long, short]) {
    const { places, resized } = drawnAgain(text, drawnBefore(text, first));
    assert.deepEqual([places.boxes, resized], [first.boxes, []]);
  }
  const lowered = { ...first, boxes: new Map([...first.boxes, ['A', { x, y, width, height: height - 40 }]]) };
  assert.deepEqual(placeAgain(short, drawnBefore(short, lowered)).places.boxes.get('A'), { x, y, width, height });
});

test('a diamond given a width by a --move is as tall as its shape asks at that width, wider or narrower than it was, and stays so when drawn again; a card of another shape keeps its height', () => {
  const text = topDownFlowchartOf('A{"stored?"}', 'B@{ shape: doc, label: "the report" }', 'C["shop init"]', 'A --> B', 'B --> C');
  const first = placeThings(text);
  const withWidth = (places, name, width) => moveThing(places, text.things, { name, x: 700, y: 20, size: [width] }, text.arrows).places;
  const wide = withWidth(first, 'A', 400);
  assert.deepEqual(wide.boxes.get('A'), { x: 700, y: 20, width: 400, height: 200 });
  assert.deepEqual(placeAgain(text, drawnBefore(text, wide)).places.boxes, wide.boxes);
  assert.deepEqual(withWidth(wide, 'A', 300).boxes.get('A'), { x: 700, y: 20, width: 300, height: 150 });
  const { width, height } = first.boxes.get('A');
  assert.deepEqual(withWidth(wide, 'A', width).boxes.get('A'), { x: 700, y: 20, width, height }, 'the width of the first drawing gives its size');
  for (const name of ['B', 'C']) assert.equal(withWidth(first, name, 400).boxes.get(name).height, first.boxes.get(name).height, name);
});
