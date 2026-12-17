import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardHeight, cardWidth } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { footprint, outlineAt, placeThings } from './layout.mjs';

const place = (...block) => placeThings(readHoloText(['```mermaid', 'flowchart TB', ...block, '```'].join('\n')).blocks[0].diagram).boxes;
const middle = ({ x, width }) => x + width / 2;
const holds = (outer, inner) => inner.x >= outer.x && inner.y >= outer.y
  && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
const apart = (one, other) => one.x + one.width <= other.x || other.x + other.width <= one.x
  || one.y + one.height <= other.y || other.y + other.height <= one.y;

test('the chain of the arrows goes down one column, in the order the block writes it', () => {
  const boxes = place('A["MySQL row"]', 'B["two Mongo documents"]', 'C["two prices"]', 'A --> B', 'B --> C');
  const [a, b, c] = ['A', 'B', 'C'].map((name) => boxes.get(name));
  assert.equal(middle(a), middle(b));
  assert.equal(middle(b), middle(c));
  assert.ok(a.y + a.height < b.y && b.y + b.height < c.y, JSON.stringify([a, b, c]));
});

test('the column is the longest road of the chain, and a shortcut beside it does not enter it', () => {
  const boxes = place('A["ask"]', 'B["read"]', 'C["fix first"]', 'D["write"]', 'E["join"]', 'A --> B', 'B --> C', 'B --> D', 'C --> D', 'D --> E');
  assert.deepEqual(['A', 'B', 'D', 'E'].map((name) => middle(boxes.get(name))), Array(4).fill(middle(boxes.get('A'))));
  assert.notEqual(middle(boxes.get('C')), middle(boxes.get('A')));
});

test('a thing tied to the column stands beside it at its height: a person and what goes to a person on the left, the rest on the right', () => {
  const boxes = place(
    'A["MySQL row"]', 'B["Mongo document"]', 'you["the cashier"]:::persona', 'note["shop init"]', 'ask["a question"]',
    'A --> B', 'you --> A', 'note -.-> B', 'ask --> you', 'ask --> B',
  );
  const [a, b, you, note, ask] = ['A', 'B', 'you', 'note', 'ask'].map((name) => boxes.get(name));
  assert.equal(you.y, a.y);
  assert.ok(you.x + you.width < a.x);
  assert.equal(note.y, b.y);
  assert.ok(note.x > b.x + b.width);
  assert.equal(ask.y, b.y);
  assert.ok(ask.x + ask.width < b.x);
});

test('a thing tied to nothing stands beside the last column thing declared before it; one declared before the column stands above it', () => {
  const boxes = place('title["the Patatine"]:::text', 'A["MySQL row"]', 'loose["two prices"]', 'B["Mongo document"]', 'A --> B');
  const [title, a, loose] = ['title', 'A', 'loose'].map((name) => boxes.get(name));
  assert.ok(title.y + title.height < a.y);
  assert.equal(loose.y, a.y);
  assert.ok(loose.x > a.x + a.width);
});

test('a card is as wide as its words and its corner word', () => {
  const boxes = place('A["one row<br>in MySQL<br><small>every time, at night</small>"]', 'B["two"]');
  assert.equal(boxes.get('A').width, cardWidth('one row\nin MySQL', { corner: 'every time, at night' }));
  assert.equal(boxes.get('B').width, cardWidth('two'));
});

test('a fence wraps its things with a margin, nested too; what it does not hold stays outside it', () => {
  const boxes = place(
    'A["MySQL row"]', 'subgraph store["the store keeps"]', '  B["Mongo document"]', '  subgraph shelf["the shelf"]', '    C["two prices"]', '  end',
    '  D["kitchen"]', 'end', 'E["the receipt"]', 'cashier["the cashier"]:::persona',
    'A --> B', 'B --> C', 'C --> E', 'C --> D', 'C --> cashier', 'A --> F', 'F["a slip"]',
  );
  const store = boxes.get('store'), shelf = boxes.get('shelf');
  for (const name of ['B', 'shelf', 'C', 'D']) assert.ok(holds(store, boxes.get(name)), name);
  assert.ok(holds(shelf, boxes.get('C')));
  for (const name of ['A', 'E', 'cashier', 'F']) assert.ok(apart(store, boxes.get(name)), name);
  assert.ok(apart(shelf, boxes.get('D')));
  assert.ok(boxes.get('C').y - shelf.y > 40, 'the label has its room above what the fence holds');
});

test('the label of a fence the column comes down into stays left of the column', () => {
  const boxes = place('A["MySQL row"]', 'subgraph store["what the store keeps for the night"]', '  B["Mongo document"]', 'end', 'A --> B');
  const store = boxes.get('store');
  assert.ok(store.x + 14 + 0.55 * 16 * 'what the store keeps for the night'.length < middle(boxes.get('B')));
});

test('a fence an arrow names stands whole, as one thing of the column', () => {
  const boxes = place('A["write"]', 'subgraph review["the review"]', '  B["only the piece others lean on"]', 'end', 'C["join"]', 'A --> review', 'review --> C');
  assert.equal(middle(boxes.get('review')), middle(boxes.get('A')));
  assert.ok(holds(boxes.get('review'), boxes.get('B')));
});

test('the column stops before going back into a fence it has left, so a fence is one rectangle around its own things', () => {
  const boxes = place('subgraph store["the store"]', '  A["MySQL row"]', '  C["two prices"]', 'end', 'B["Mongo document"]', 'A --> B', 'B --> C');
  assert.ok(apart(boxes.get('store'), boxes.get('B')));
  assert.ok(holds(boxes.get('store'), boxes.get('C')));
});

test('two scenes no arrow joins stand side by side, the same things in the same place and of the same size', () => {
  const boxes = place(
    'subgraph one["1. by day"]', '  you1["you"]:::persona', '  A1["MySQL row"]', '  B1["Mongo document"]', 'end',
    'subgraph two["2. at night"]', '  you2["you"]:::persona', '  A2["MySQL row"]', '  B2["Mongo document"]', '  N["the backup"]', 'end',
    'you1 --> A1', 'A1 --> B1', 'you2 --> A2', 'A2 -.-> B2', 'A2 --> N',
  );
  const one = boxes.get('one'), two = boxes.get('two');
  assert.equal(one.y, two.y);
  assert.ok(one.x + one.width < two.x);
  assert.deepEqual([one.width, one.height], [two.width, two.height]);
  for (const [first, second] of [['you1', 'you2'], ['A1', 'A2'], ['B1', 'B2']]) {
    const [a, b] = [boxes.get(first), boxes.get(second)];
    assert.deepEqual([a.x - one.x, a.y - one.y], [b.x - two.x, b.y - two.y], first);
  }
  assert.ok(holds(two, boxes.get('N')));
});

test('scenes inside scenes keep each fence around its own things, also when an inner fence has the name of an outer one', () => {
  const boxes = place(
    'subgraph one["by day"]', '  subgraph cashier1["the cashier"]', '    A["two Mongo documents"]', '  end', 'end',
    'subgraph two["at night"]', '  B["MySQL row"]', '  subgraph shift["the night shift"]', '    subgraph cashier2["the cashier"]', '      C["the till"]', '    end',
    '    you["you"]:::persona', '  end', 'end',
  );
  for (const [fence, thing] of [['cashier1', 'A'], ['cashier2', 'C'], ['shift', 'cashier2'], ['shift', 'you'], ['two', 'B'], ['one', 'cashier1']]) {
    assert.ok(holds(boxes.get(fence), boxes.get(thing)), `${fence} holds ${thing}`);
  }
});

test('the legend stands above the drawing, where the block declares it among the titles', () => {
  const block = ['title["the Patatine"]:::text', 'key["plum: the store"]:::legend', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B'];
  const { boxes, legends } = placeThings(readHoloText(['```mermaid', 'flowchart TB', ...block, '```'].join('\n')).blocks[0].diagram);
  assert.equal(legends.length, 1);
  assert.deepEqual(legends[0].items.map(({ name }) => name), ['key']);
  assert.ok(boxes.get('title').y < legends[0].y && legends[0].y < boxes.get('A').y);
  assert.equal(boxes.has('key'), false);
});

test('a card with a shape takes the room its shape needs for its words, and an arrow lands on its outline', () => {
  const plain = { name: 'A', kind: 'card', text: 'MySQL row', parent: null, style: {} };
  for (const shape of ['diamond', 'cylinder', 'document', 'cloud']) {
    const thing = { ...plain, shape };
    assert.deepEqual([footprint(thing).width, footprint(thing).height], [cardWidth('MySQL row', { shape }), cardHeight('MySQL row', { shape })], shape);
    assert.deepEqual(outlineAt(thing, { x: 10, y: 20, width: 100, height: 50 })[0].map(Math.round).length, 2, shape);
  }
  assert.equal(outlineAt(plain, { x: 10, y: 20, width: 100, height: 50 }), undefined);
});
