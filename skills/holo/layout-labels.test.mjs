// The room a first drawing (layout.mjs) gives the labels of the arrows: along a lane, at the head of a unit, across the border of a fence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawn, holds } from './drawings-for-tests.mjs';
import { ARROW_LABEL_SIZE } from './holo.mjs';
import { SIDE_GAP } from './thing-room.mjs';
import { textAlong } from './texts-for-tests.mjs';

const LONG = 'hands over the whole written order of the evening';
/** The first drawing of a block along `direction`: the boxes of its things, what its arrows pass over and where the label `words` stands. */
function labelled(direction, words, ...block) {
  const { places: { boxes }, crossings, elements } = drawn(textAlong(direction, ...block));
  const label = elements.find(({ type, text, fontSize }) => type === 'text' && fontSize === ARROW_LABEL_SIZE && text === words);
  return { boxes, crossings, label };
}

test('a long label between two things of a lane takes no room between the lane and the column', () => {
  const { boxes, crossings } = labelled('TB', LONG, 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B', 'one["the cashier at the desk"]', 'two["the cook in the kitchen"]', 'one --> A', `one -->|${LONG}| two`);
  const [a, one] = ['A', 'one'].map((name) => boxes.get(name));
  assert.equal(one.x - (a.x + a.width), SIDE_GAP);
  assert.deepEqual(crossings, []);
});

test('a label between two things of a lane of persons, on the side of the column, stays clear of the column', () => {
  const { boxes, crossings, label } = labelled('TB', LONG, 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B', 'one["Ada"]:::persona', 'two["Bea"]:::persona', 'one --> A', `one -->|${LONG}| two`);
  assert.ok(label.x + label.width < boxes.get('A').x, JSON.stringify([label.x + label.width, boxes.get('A').x]));
  assert.deepEqual(crossings, []);
});

test('in every direction a fence holds the label of the arrow between two things it holds beside the column, or with no column at all', () => {
  const beside = ['A["MySQL row"]', 'subgraph shop["the shop"]', 'B["desk"]', 'one["one"]', 'two["two"]', 'end', 'A --> B', 'B --> one', `one -->|${LONG}| two`];
  const alone = ['subgraph shop["the shop"]', 'one["the cashier"]:::persona', 'two["the cook"]:::persona', 'end', `one -->|${LONG}| two`];
  for (const direction of ['TB', 'BT', 'LR', 'RL']) {
    for (const block of [beside, alone]) {
      const { boxes, crossings, label } = labelled(direction, LONG, ...block);
      assert.ok(holds(boxes.get('shop'), label), `${direction}: ${JSON.stringify([boxes.get('shop'), label])}`);
      assert.deepEqual(crossings, [], direction);
    }
  }
});

test('in a drawing that goes sideways the label between a thing and a fence, or a fence and a thing, stands clear of the border', () => {
  const block = ['desk["the desk"]', 'subgraph list["the list"]', 'line["one line per order"]', 'end', 'subgraph hall["the hall"]', 'subgraph stove["the stove"]', 'oven["the oven"]', 'end', 'end', 'desk -->|adds| line', 'line -->|reads| oven'];
  const apartFrom = (label, { x, width }) => Math.max(x - (label.x + label.width), label.x - (x + width));
  for (const direction of ['LR', 'RL']) {
    for (const [words, ends] of [['adds', ['desk', 'list']], ['reads', ['list', 'hall']]]) {
      const { boxes, label } = labelled(direction, words, ...block);
      ends.forEach((name) => assert.ok(apartFrom(label, boxes.get(name)) >= 20, `${direction}: "${words}" ${apartFrom(label, boxes.get(name))} px from ${name}`));
    }
  }
});
