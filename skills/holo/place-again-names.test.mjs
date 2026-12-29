import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeAgain } from './place-again.mjs';
import { placeThings } from './layout.mjs';
import { headerOf, labelRoom } from './thing-room.mjs';
import { holds } from './drawings-for-tests.mjs';
import { drawnAgain, drawnBefore, flowchartOf, placedBefore, topDownFlowchartOf } from './placed-again-for-tests.mjs';

// A fence follows its name when it no longer fits, as a card follows its words (fence-names.mjs, widenedForNames).
const renamedFence = 'the store keeps every night';
const nameRoomOf = (text, name) => labelRoom(text.things.find((thing) => thing.name === name));

test('a card that stood nearer the name of its fence than a first drawing puts it stays there when its words grow, as in a drawing made when names were written smaller; one that stood on the name is placed as a new thing', () => {
  const [old, grown] = ['MySQL row', 'MySQL row of every night shift'].map((words) => topDownFlowchartOf('subgraph F["the store keeps"]', `K["${words}"]`, 'end'));
  const nameEnd = headerOf(grown.things.find(({ name }) => name === 'F'), 0);
  const againFrom = (y) => drawnAgain(grown, placedBefore(old, { F: { x: 20, y: 20, width: 400, height: 160 }, K: { x: 60, y: 20 + y, width: 200 } }));
  assert.deepEqual([againFrom(nameEnd).resized, againFrom(nameEnd).moved], [['K'], []]);
  assert.deepEqual([againFrom(nameEnd - 1).resized, againFrom(nameEnd - 1).moved.map(({ name }) => name)], [[], ['K']]);
});

test('a fence whose name no longer fits in it is made from its middle as wide as its name needs: what it holds stays, what stands at its sides moves aside for its name', () => {
  const block = (name) => ['Q["q"]', `subgraph F["${name}"]`, 'K["row"]', 'end', 'R["r"]', 'B["two prices"]'];
  const was = { Q: { x: 0, y: 40, width: 80 }, F: { x: 100, y: 20, width: 150, height: 130 }, K: { x: 125, y: 70, width: 100 }, R: { x: 290, y: 40, width: 80 }, B: { x: 100, y: 200, width: 150 } };
  const text = topDownFlowchartOf(...block(renamedFence));
  const width = nameRoomOf(text, 'F');
  const { places, news, resized, moved, steps, widened, kept } = drawnAgain(text, placedBefore(topDownFlowchartOf(...block('shop')), was));
  const { boxes } = places;
  const grew = width - 150;
  assert.ok(grew > 0, 'the name asks for more');
  assert.deepEqual(boxes.get('F'), { x: 100 - grew / 2, y: 20, width, height: 130 });
  assert.deepEqual(['Q', 'K', 'R', 'B'].map((name) => boxes.get(name).x - was[name].x), [-grew / 2, 0, grew / 2, 0]);
  assert.deepEqual([news, moved, resized], [[], [], []]);
  assert.deepEqual(steps.map(({ fence, places: { boxes: then } }) => [fence, then.get('Q').x, then.get('R').x]), [[undefined, 0, 290], ['F', boxes.get('Q').x, boxes.get('R').x], [undefined, boxes.get('Q').x, boxes.get('R').x]]);
  assert.deepEqual(widened, ['F']);
  assert.deepEqual(kept, ['Q', 'F', 'K', 'R', 'B']);
});

test('drawn again in LR, a fence whose name no longer fits in it keeps its left edge, and what stands after it in the column keeps the gap it had', () => {
  const block = (name) => ['A["a"]', `subgraph F["${name}"]`, 'direction TB', 'K["row"]', 'end', 'C["shop init"]', 'A --> F', 'F -->|copied every night to the shop| C'];
  const [before, after] = ['shop', renamedFence].map((name) => flowchartOf('LR', ...block(name)));
  const first = placeThings(before);
  const { places: { boxes }, widened } = placeAgain(after, drawnBefore(before, first));
  const grew = nameRoomOf(after, 'F') - first.boxes.get('F').width;
  assert.ok(grew > 0, 'the name asks for more');
  assert.deepEqual(['A', 'F', 'K', 'C'].map((name) => boxes.get(name).x - first.boxes.get(name).x), [0, 0, 0, grew]);
  assert.deepEqual(widened, ['F']);
});

test('a fence made wider by its name widens the fence it stands in, whose own name fits then', () => {
  const block = (outer, inner) => [`subgraph O["${outer}"]`, `subgraph F["${inner}"]`, 'K["row"]', 'end', 'end'];
  const before = placedBefore(topDownFlowchartOf(...block('shop', 'shop')), { O: { x: 0, y: 0, width: 200, height: 240 }, F: { x: 25, y: 60, width: 150, height: 130 }, K: { x: 50, y: 110, width: 100 } });
  const text = topDownFlowchartOf(...block('the store keeps a night', renamedFence));
  const { places: { boxes }, widened } = placeAgain(text, before);
  assert.ok(holds(boxes.get('O'), boxes.get('F')));
  assert.ok(nameRoomOf(text, 'O') > 200 && boxes.get('O').width >= nameRoomOf(text, 'O'), 'the outer name needed more, and has it');
  assert.deepEqual(widened, ['F']);
});

test('a fence narrower than its name that the command places keeps its width, to grow from where it is put, and what stands beside it makes room as for any other', () => {
  const text = topDownFlowchartOf(`subgraph F["${renamedFence}"]`, 'K["row"]', 'end', 'R["r"]');
  const before = placedBefore(text, { F: { x: 0, y: 0, width: 150, height: 130 }, K: { x: 30, y: 50, width: 100 }, R: { x: 200, y: 0, width: 80 } });
  const [withMove, any] = [new Set(['F']), new Set()].map((names) => placeAgain(text, before, names));
  assert.deepEqual([withMove, any].map(({ places: { boxes } }) => boxes.get('F').width), [150, nameRoomOf(text, 'F')]);
  assert.ok(withMove.places.boxes.get('R').x > 200);
  assert.deepEqual([withMove.places.boxes.get('R'), withMove.widened], [any.places.boxes.get('R'), any.widened]);
});

test('a fence whose name reaches its border and no further does not change; one a hair narrower is made as wide as a first drawing makes it', () => {
  const text = topDownFlowchartOf(`subgraph F["${renamedFence}"]`, 'K["row"]', 'end', 'R["r"]');
  const nameEnd = nameRoomOf(text, 'F') - 14;
  const againFrom = (width) => {
    const before = placedBefore(text, { F: { x: 0, y: 0, width, height: 130 }, K: { x: 30, y: 50, width: 100 }, R: { x: 400, y: 0, width: 80 } });
    return { before: before.boxes, again: drawnAgain(text, before) };
  };
  const [fits, narrow] = [againFrom(nameEnd), againFrom(nameEnd - 1)];
  assert.deepEqual([fits.again.resized, fits.again.widened], [[], []]);
  assert.deepEqual([...fits.again.places.boxes].map(([name, { x, y, width, height }]) => [name, x, y, width, height]), [...fits.before].map(([name, { x, y, width, height }]) => [name, x, y, width, height]));
  assert.equal(narrow.again.places.boxes.get('F').width, nameRoomOf(text, 'F'));
});
