import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeThings } from './layout.mjs';
import { SIDE_GAP } from './thing-room.mjs';
import { holds } from './drawings-for-tests.mjs';
import { drawnAgain, drawnBefore, drawnCrossings, flowchartOf, topDownFlowchartOf } from './placed-again-for-tests.mjs';

// A card that grows along its column makes room, to the right of its left edge, for what stands beyond it on the page
// (place-again.mjs, refit): in LR that is the next card of the column, in RL the one before it.
for (const [direction, pushed, still] of [['LR', 'C', 'A'], ['RL', 'A', 'C']]) {
  test(`drawn again in ${direction}, a card whose words need more width keeps its left edge and pushes aside as much as it grew what stands to its right in its column, and its fence grows`, () => {
    const block = (words) => ['subgraph F["the store keeps"]', 'A["MySQL row"]', `B["${words}"]`, 'C["shop init"]', 'end', 'A --> B', 'B --> C'];
    const [before, after] = [flowchartOf(direction, ...block('Mongo document')), flowchartOf(direction, ...block('Mongo document of every night shift'))];
    const first = placeThings(before);
    const again = drawnAgain(after, drawnBefore(before, first));
    const grew = again.places.boxes.get('B').width - first.boxes.get('B').width;
    assert.ok(grew > 0, 'B is wider');
    const shifted = (name) => again.places.boxes.get(name).x - first.boxes.get(name).x;
    assert.deepEqual(['B', still, pushed].map(shifted), [0, 0, grew]);
    assert.deepEqual(['A', 'B', 'C'].filter((name) => !holds(again.places.boxes.get('F'), again.places.boxes.get(name))), []);
    assert.deepEqual([again.news, again.moved, again.resized], [[], [], ['B']]);
  });
}

// Across its column, in LR and RL, a card grows from its top edge, the one under the name of its fence (place-again.mjs, refit).
const tiedInside = ['A --> B', 'B --> G', 'G --> C'];
for (const [direction, own, arrows] of [['LR', [], tiedInside], ['RL', [], tiedInside], ['TB', ['direction LR'], ['A --> F', 'F --> C']]]) {
  test(`drawn again in ${[direction, ...own].join(', ')}, a card in a fence whose words take more lines keeps its top edge under the name of its fence and stays`, () => {
    const block = (words) => ['A["MySQL row"]', 'subgraph F["the store keeps"]', ...own, `B["${words}"]`, 'G["cache"]', 'end', 'C["shop init"]', ...arrows];
    const before = flowchartOf(direction, ...block('Mongo document'));
    const first = placeThings(before);
    const again = drawnAgain(flowchartOf(direction, ...block('Mongo document<br>of every<br>night shift')), drawnBefore(before, first));
    const [{ x, y, height }, was] = [again.places.boxes.get('B'), first.boxes.get('B')];
    assert.ok(height > was.height, 'B is taller');
    assert.deepEqual({ x, y }, { x: was.x, y: was.y });
    assert.deepEqual([again.news, again.moved, again.resized], [[], [], ['B']]);
  });
}

// Along the column, what stands beyond the fence of a card that grew keeps the gap it had, as what is in the fence does
// (place-again.mjs, Sheet.grow): in LR that gap holds the label of the arrow that leaves the fence.
test('drawn again in LR, a card in a fence whose words need more width pushes what stands after the fence as much as the fence grew', () => {
  const block = (words) => ['A["MySQL row"]', 'subgraph F["the store keeps"]', `B["${words}"]`, 'G["cache"]', 'end', 'C["shop init"]', 'A --> B', 'B --> G', 'G -->|copied every night to the shop| C'];
  const before = flowchartOf('LR', ...block('Mongo document'));
  const first = placeThings(before);
  const again = drawnAgain(flowchartOf('LR', ...block('Mongo document of every night shift')), drawnBefore(before, first));
  const gap = ({ boxes }) => boxes.get('C').x - boxes.get('F').x - boxes.get('F').width;
  assert.ok(again.places.boxes.get('F').width > first.boxes.get('F').width, 'F is wider');
  assert.equal(gap(again.places), gap(first));
  assert.deepEqual([again.news, again.moved, again.resized], [[], [], ['B']]);
});

// A fence that grew pushes without bound along the column it stands in, whatever the column inside it goes
// (place-again.mjs, Sheet.growAround): a fence going down in LR or RL grows from its middle, to its left and to its
// right, and what stands on either side keeps the gap that holds the label of its arrow.
// The gap across the page between two boxes side by side, to a thousandth: the boxes stand at fractions of a point.
const gapAcross = (one, other) => Math.round(Math.max(other.x - one.x - one.width, one.x - other.x - other.width) * 1000) / 1000;
for (const direction of ['LR', 'RL']) {
  test(`drawn again in ${direction}, a card in a fence going down whose words need more width pushes what stands on either side of the fence as much as the fence grew that way`, () => {
    const block = (words) => ['A["MySQL row"]', 'subgraph F["the store keeps"]', 'direction TB', `B["${words}"]`, 'G["cache"]', 'end', 'C["shop init"]', 'A -->|copied every night from the old store| F', 'B --> G', 'F -->|copied every night to the shop| C'];
    const before = flowchartOf(direction, ...block('Mongo document'));
    const first = placeThings(before);
    const again = drawnAgain(flowchartOf(direction, ...block('Mongo document of every night shift')), drawnBefore(before, first));
    const gaps = ({ boxes }) => ['A', 'C'].map((name) => gapAcross(boxes.get(name), boxes.get('F')));
    assert.ok(again.places.boxes.get('F').width > first.boxes.get('F').width, 'F is wider');
    assert.deepEqual(gaps(again.places), gaps(first));
    assert.deepEqual([again.news, again.moved, again.resized], [[], [], ['B']]);
  });
}

// Growing from its left edge B would bring the fence under the label of the arrow to Q: it is placed as a new thing is,
// where nothing is crossed (place-again.mjs, refit).
test('drawn again in TB, a card in a fence going sideways whose words need more width, where the fence would grow under the label of an arrow, is placed where no arrow or label passes over anything, and what stands beside the fence stays', () => {
  const block = (words) => ['A["MySQL row"]', 'subgraph F["the store keeps"]', 'direction LR', `B["${words}"]`, 'G["cache"]', 'end', 'C["shop init"]', 'Q["q"]', 'A --> F', 'B --> G', 'F --> C', 'F -->|a very very very long label of words standing here| Q'];
  const before = topDownFlowchartOf(...block('Mongo document'));
  const first = placeThings(before);
  const after = topDownFlowchartOf(...block('Mongo document of every night shift, kept'));
  const again = drawnAgain(after, drawnBefore(before, first));
  const gap = ({ boxes }) => boxes.get('Q').x - boxes.get('F').x - boxes.get('F').width;
  assert.ok(again.places.boxes.get('F').width > first.boxes.get('F').width, 'F is wider');
  assert.ok(gap(again.places) > SIDE_GAP, 'Q still stands more than a side gap beside F');
  assert.equal(again.places.boxes.get('Q').x, first.boxes.get('Q').x);
  assert.deepEqual(drawnCrossings(after, again.places), []);
  assert.deepEqual([again.news, again.moved, again.resized], [[], [{ name: 'B', where: 'beside G' }], []]);
});

// Down the page what stands beyond a fence keeps its gap only up to the gap of a column (place-again.mjs, Sheet.grow):
// in TB a card below a fence, level with the end of a longer column beside it, stays level when the fence grows taller.
test('drawn again in TB, a card in a fence whose words take more lines does not bring down what stands far below the fence', () => {
  const block = (words) => ['A["MySQL row"]', 'subgraph F["the store keeps"]', `B["${words}"]`, 'end', 'X["x"]', 'Y["y"]', 'Z["z"]', 'C["shop init"]', 'A --> B', 'A --> X', 'X --> Y', 'Y --> Z', 'B --> C', 'Z --> C'];
  const before = topDownFlowchartOf(...block('Mongo document'));
  const first = placeThings(before);
  const again = drawnAgain(topDownFlowchartOf(...block('Mongo document<br>of every<br>night shift')), drawnBefore(before, first));
  assert.ok(again.places.boxes.get('F').height > first.boxes.get('F').height, 'F is taller');
  assert.equal(again.places.boxes.get('C').y, first.boxes.get('C').y);
  assert.deepEqual([again.news, again.moved, again.resized], [[], [], ['B']]);
});
