// The room a first drawing (layout.mjs) gives the labels of the arrows: in the column, along a lane, at the head of a unit, across the border of a fence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawn, holds } from './drawings-for-tests.mjs';
import { ARROW_LABEL_SIZE } from './holo.mjs';
import { SIDE_GAP } from './thing-room.mjs';
import { textAlong } from './texts-for-tests.mjs';

const LONG = 'hands over the whole written order of the evening';
/** The first drawing of a block along `direction`: the boxes of its things, its arrows with their bends, what they pass over and where the label `words` stands. */
function labelled(direction, words, ...block) {
  const { text: { arrows }, places: { boxes }, crossings, elements } = drawn(textAlong(direction, ...block));
  const label = elements.find(({ type, text, fontSize }) => type === 'text' && fontSize === ARROW_LABEL_SIZE && text === words);
  return { boxes, arrows, crossings, label };
}

const ASKS = 'one -->|chiede| two';
const ANSWERS = 'two -->|risponde| one';
// Two labels between the same two things: the two ways in both orders, and both the same way.
const PAIRS = [[ASKS, ANSWERS], [ANSWERS, ASKS], [ASKS, 'one -->|risponde| two']];
const shop = (...things) => ['subgraph shop["the shop"]', ...things, 'end'];
const inStreet = (block) => ['subgraph street["the street"]', ...block, 'end'];
const OVEN_AND_COUNTER = ['one["Forno"]', 'two["Banco"]'];
/** How far apart along the page the drawing `direction` of `block` puts the things `one` and `two`. */
const apartAlong = ({ boxes }) => {
  const [one, two] = ['one', 'two'].map((name) => boxes.get(name));
  return Math.max(two.y - (one.y + one.height), one.y - (two.y + two.height));
};
const assertNothingInTheWay = ({ crossings, arrows }, where) => {
  assert.deepEqual(crossings, [], where);
  assert.deepEqual(arrows.filter(({ bends }) => bends?.length), [], where);
};

test('going down or up, two labels between two things of the column have room each on its side of the arrows, in any order and way, and the things stand no further apart', () => {
  const columns = [
    ...PAIRS.flatMap((arrows) => [[...shop(...OVEN_AND_COUNTER), ...arrows], [...inStreet(shop(...OVEN_AND_COUNTER)), ...arrows]]),
    [...shop(...OVEN_AND_COUNTER, 'three["Cassa"]'), ASKS, ANSWERS, 'two -->|porta| three', 'three -->|paga| two'],
  ];
  for (const direction of ['TB', 'BT']) {
    for (const block of columns) {
      const where = `${direction}: ${block.join('; ')}`;
      const drawing = labelled(direction, 'chiede', ...block);
      const [fence, one] = ['shop', 'one'].map((name) => drawing.boxes.get(name));
      assertNothingInTheWay(drawing, where);
      assert.equal(apartAlong(drawing), apartAlong(labelled(direction, 'chiede', ...shop(...OVEN_AND_COUNTER), ASKS)), where);
      assert.equal(fence.x + fence.width / 2, one.x + one.width / 2, `${where}: the fence has the same room on both sides of the column`);
    }
  }
});

const withoutLabels = (block) => block.map((line) => line.replace(/\|[^|]*\|/, ''));

test('going down or up, one label between two things keeps its room on one side only, also when another arrow joins the same group elsewhere', () => {
  const kitchen = ['subgraph kitchen["Cucina"]', 'oven["Forno"]', 'counter["Banco"]', 'end'];
  const toKitchen = shop('one["Ordine"]', ...kitchen);
  const columns = [
    [...shop(...OVEN_AND_COUNTER), ASKS],
    [...toKitchen, 'one -->|chiede il pane| kitchen', 'counter -->|risponde| one'],
    [...toKitchen, 'one --> kitchen', 'one -->|chiede il pane| oven', 'one -->|paga il conto| counter'],
  ];
  for (const direction of ['TB', 'BT']) {
    for (const block of columns) {
      const [bare, asked] = [withoutLabels(block), block].map((lines) => {
        const { boxes } = labelled(direction, 'chiede', ...lines);
        return boxes.get('one').x - boxes.get('shop').x;
      });
      assert.equal(asked, bare, `${direction}: ${block.join('; ')}`);
    }
  }
});

test('going down or up, a label for each of two things of a group of a lane takes no room between the lane and the column', () => {
  const beside = ['A["MySQL row"]', 'B["Mongo"]', 'A --> B', 'one["Ordine"]', 'subgraph kitchen["Cucina"]', 'oven["Forno"]', 'counter["Banco"]', 'end', 'one --> A'];
  const block = [...beside, 'one -->|chiede tutto il conto della sera| oven', 'counter -->|risponde a tutti quelli della sera| one'];
  for (const direction of ['TB', 'BT']) {
    const [bare, asked] = [withoutLabels(block), block].map((lines) => labelled(direction, 'chiede', ...lines).boxes.get('kitchen').x);
    assert.equal(asked, bare, direction);
  }
});

test('going down or up, two labels between two things of a lane have room on both sides of the arrows too', () => {
  const beside = [...shop('A["MySQL row"]', 'B["Mongo document"]', 'one["Forno"]:::persona', 'two["Banco"]:::persona'), 'A --> B', 'one --> A'];
  for (const direction of ['TB', 'BT']) {
    for (const arrows of PAIRS) {
      const where = `${direction}: ${arrows.join('; ')}`;
      const drawing = labelled(direction, 'chiede', ...beside, ...arrows);
      assertNothingInTheWay(drawing, where);
      assert.equal(apartAlong(drawing), apartAlong(labelled(direction, 'chiede', ...beside, ASKS)), where);
    }
  }
});

test('going down or up, the one of two long labels that a lane writes toward the column has its room there, and no arrow bends around it', () => {
  const beside = ['A["MySQL row"]', 'B["Mongo document"]', ...OVEN_AND_COUNTER, 'A --> B', 'one --> A'];
  const asksAtLength = 'one -->|chiede tutto il conto della sera| two';
  for (const direction of ['TB', 'BT']) {
    for (const arrows of [[asksAtLength, ANSWERS], [ANSWERS, asksAtLength]]) {
      assertNothingInTheWay(labelled(direction, 'risponde', ...beside, ...arrows), `${direction}: ${arrows.join('; ')}`);
    }
  }
});

test('two labels between two titles that stand alone in a fence have room on both sides of the arrows too', () => {
  const titles = shop('one["Forno"]:::text', 'two["Banco"]:::text');
  for (const arrows of PAIRS) {
    assert.deepEqual(labelled('TB', 'chiede', ...titles, ...arrows).crossings, [], arrows.join('; '));
  }
});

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
