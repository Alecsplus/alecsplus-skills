import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apart, drawn, holds } from './drawings-for-tests.mjs';
import { FIGURES } from './figures.mjs';
import { ARROW_LABEL_SIZE, cardHeight, cardWidth, measure } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { textOf } from './texts-for-tests.mjs';
import { footprint, outlineAt } from './thing-room.mjs';
import { THING_KINDS } from './thing-kinds.mjs';

const placedAlong = (header, ...block) => placeThings(readHoloText(['```mermaid', header, ...block, '```'].join('\n')).blocks[0].diagram);
const place = (...block) => placedAlong('flowchart TB', ...block).boxes;
const middle = ({ x, width }) => x + width / 2;
const level = ({ y, height }) => y + height / 2;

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

test('it is the row of its kind that stands a thing beside the column, and what goes to it on that side: a slot that says so does, a person that does not heads the column', () => {
  const block = (kind) => [`one["one"]:::${THING_KINDS[kind].className}`, 'A["MySQL row"]', 'B["Mongo document"]', 'asks["a question"]', 'one --> A', 'A --> B', 'asks --> one'];
  const placedWith = (kind, isBesideColumn) => {
    const row = THING_KINDS[kind];
    const said = row.isBesideColumn;
    row.isBesideColumn = isBesideColumn;
    try {
      return place(...block(kind));
    } finally {
      row.isBesideColumn = said;
    }
  };
  for (const [kind, isBesideColumn] of [['slot', true], ['person', false]]) {
    const [one, a, asks] = ['one', 'A', 'asks'].map((name) => placedWith(kind, isBesideColumn).get(name));
    const isOnTheLeft = (box) => box.x + box.width < a.x;
    assert.deepEqual([middle(one) === middle(a), isOnTheLeft(one), isOnTheLeft(asks)], [!isBesideColumn, isBesideColumn, isBesideColumn], kind);
  }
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

test('the same words in a card of one scene and in a choice or a figure of the other are two things, each of its own size', () => {
  const { places: { boxes } } = drawn(textOf(
    'subgraph one["today"]', 'A["the oven lights the lamp"]', 'end',
    'subgraph two["tomorrow"]', 'B{"the oven lights the lamp"}', 'end',
    'subgraph three["one day"]', 'C[("the oven lights the lamp")]', 'end',
  ));
  const sizeOf = (thing) => { const { width, height } = footprint({ kind: 'card', text: 'the oven lights the lamp', style: {}, ...thing }); return { width, height }; };
  const sizes = ['A', 'B', 'C'].map((name) => { const { width, height } = boxes.get(name); return { width, height }; });
  assert.deepEqual(sizes, [sizeOf({}), sizeOf({ shape: 'diamond' }), sizeOf({ kind: 'figure', figure: FIGURES.database.strokes })]);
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
  for (const shape of ['diamond']) {
    const thing = { ...plain, shape };
    assert.deepEqual([footprint(thing).width, footprint(thing).height], [cardWidth('MySQL row', { shape }), cardHeight('MySQL row', { shape })], shape);
    assert.deepEqual(outlineAt(thing, { x: 10, y: 20, width: 100, height: 50 })[0].map(Math.round).length, 2, shape);
  }
  assert.equal(outlineAt(plain, { x: 10, y: 20, width: 100, height: 50 }), undefined);
});

// A column of three, a person tied to its first thing, a card to its last, with labels on the arrows of the column.
const ROAD = [
  'A["MySQL row"]', 'B["two Mongo documents"]', 'C["two prices"]', 'you["the cashier"]:::persona', 'note["shop init"]',
  'A -->|becomes| B', 'B -->|is read by the night shift| C', 'you --> A', 'note -.-> C',
];

test('flowchart LR and RL lay the column out along the page, the first thing on the left or on the right; persons stand above it, the rest below', () => {
  for (const [word, order] of [['LR', ['A', 'B', 'C']], ['RL', ['C', 'B', 'A']]]) {
    const boxes = placedAlong(`flowchart ${word}`, ...ROAD).boxes;
    const [first, second, third] = order.map((name) => boxes.get(name));
    assert.deepEqual([level(second), level(third)], [level(first), level(first)], word);
    assert.ok(first.x + first.width < second.x && second.x + second.width < third.x, word);
    assert.ok(boxes.get('you').y + boxes.get('you').height < boxes.get('A').y, `${word}: the person above`);
    assert.ok(boxes.get('note').y > boxes.get('C').y + boxes.get('C').height, `${word}: the rest below`);
  }
});

test('flowchart BT lays the column out up the page; persons stand on its left, the rest on its right', () => {
  const boxes = placedAlong('flowchart BT', ...ROAD).boxes;
  const [a, b, c] = ['A', 'B', 'C'].map((name) => boxes.get(name));
  assert.deepEqual([middle(b), middle(c)], [middle(a), middle(a)]);
  assert.ok(c.y + c.height < b.y && b.y + b.height < a.y);
  assert.ok(boxes.get('you').x + boxes.get('you').width < a.x);
  assert.ok(boxes.get('note').x > c.x + c.width);
});

test('flowchart TB and TD lay out the same drawing', () => {
  assert.deepEqual(placedAlong('flowchart TD', ...ROAD), placedAlong('flowchart TB', ...ROAD));
});

test('in every direction the label of an arrow of the column has its room beside it, where the drawing writes it, clear of what stands beside', () => {
  const room = { LR: (one, two, note) => note.y - (one.y + one.height), RL: (one, two, note, you) => one.y - (you.y + you.height) };
  for (const word of ['LR', 'RL']) {
    const boxes = placedAlong(`flowchart ${word}`, ...ROAD).boxes;
    const [b, c, note, you] = ['B', 'C', 'note', 'you'].map((name) => boxes.get(name));
    assert.ok(Math.abs(c.x - b.x) - (word === 'LR' ? b.width : c.width) > 0.5 * 16 * 'is read by the night shift'.length, `${word}: the label fits between B and C`);
    assert.ok(room[word](b, c, note, you) > 30, `${word}: room for the label beside the column`);
  }
});

test('in every direction a fence keeps its name at its top left, above what it holds, and the column never passes over it', () => {
  const block = ['A["MySQL row"]', 'subgraph store["what the store keeps for the night"]', '  B["Mongo document"]', 'end', 'C["the receipt"]', 'A --> B', 'B --> C'];
  for (const word of ['TB', 'BT', 'LR', 'RL']) {
    const boxes = placedAlong(`flowchart ${word}`, ...block).boxes;
    const [store, b] = [boxes.get('store'), boxes.get('B')];
    assert.ok(holds(store, b) && b.y - store.y > 40, `${word}: the name above what the fence holds`);
    const columnUnderName = ['TB', 'BT'].includes(word) && store.x + 14 + 0.55 * 16 * 'what the store keeps for the night'.length >= middle(b);
    assert.equal(columnUnderName, false, `${word}: the column clear of the name`);
  }
});

test('a fence that says its direction is laid out whole in the column of the block, and what it holds along its own direction', () => {
  const boxes = place(
    'A["write"]', 'subgraph review["the review"]', '  direction LR', '  B["read it"]', '  subgraph two["a second look"]', '    C["read it again"]', '    D["say it"]', '  end', 'end', 'E["join"]',
    'A --> review', 'review --> E', 'B --> C', 'C --> D',
  );
  const [a, review, b, two, c, d, e] = ['A', 'review', 'B', 'two', 'C', 'D', 'E'].map((name) => boxes.get(name));
  assert.deepEqual([middle(review), middle(e)], [middle(a), middle(a)]);
  assert.ok(a.y + a.height < review.y && review.y + review.height < e.y);
  assert.ok(holds(review, b) && holds(review, two) && holds(two, c) && holds(two, d));
  assert.ok(b.x + b.width < two.x, 'what the fence holds goes left to right');
  assert.ok(c.x + c.width < d.x && level(c) === level(d), 'a fence inside it goes the same way, as it says none');
});

test('in every direction the titles and the legend stand above the drawing, in the order the block declares them', () => {
  for (const word of ['BT', 'LR', 'RL']) {
    const { boxes, legends } = placedAlong(`flowchart ${word}`, 'title["the Patatine"]:::text', 'key["plum: the store"]:::legend', ...ROAD);
    const drawing = ['A', 'B', 'C', 'you', 'note'].map((name) => boxes.get(name));
    assert.ok(boxes.get('title').y < legends[0].y, word);
    assert.ok(drawing.every(({ y }) => y > legends[0].y + 30), word);
  }
});

test('in every direction two scenes no arrow joins stand side by side across the column, the same things in the same place', () => {
  const block = [
    'subgraph one["1. by day"]', '  A1["MySQL row"]', '  B1["Mongo document"]', 'end',
    'subgraph two["2. at night"]', '  A2["MySQL row"]', '  B2["Mongo document"]', '  N["the backup"]', 'end',
    'A1 --> B1', 'A2 -.-> B2', 'A2 --> N',
  ];
  for (const word of ['BT', 'LR', 'RL']) {
    const boxes = placedAlong(`flowchart ${word}`, ...block).boxes;
    const [one, two] = [boxes.get('one'), boxes.get('two')];
    assert.ok(['TB', 'BT'].includes(word) ? one.x + one.width < two.x : one.y + one.height < two.y, word);
    for (const [first, second] of [['A1', 'A2'], ['B1', 'B2']]) {
      const [a, b] = [boxes.get(first), boxes.get(second)];
      assert.deepEqual([a.x - one.x, a.y - one.y], [b.x - two.x, b.y - two.y], `${word}: ${first}`);
    }
  }
});

test('scenes that say one direction lay out what they hold along it; two fences no arrow joins that say different ones are each laid out whole along its own', () => {
  const scenes = (second) => place(
    'subgraph one["1. by day"]', '  direction LR', '  A1["MySQL row"]', '  B1["Mongo document"]', 'end',
    'subgraph two["2. at night"]', `  direction ${second}`, '  A2["MySQL row"]', '  B2["Mongo document"]', 'end',
    'A1 --> B1', 'A2 --> B2',
  );
  const same = scenes('LR');
  const [one, two] = [same.get('one'), same.get('two')];
  assert.ok(one.x + one.width < two.x && one.y === two.y, 'side by side across a column going down');
  for (const [a, b] of [['A1', 'B1'], ['A2', 'B2']]) assert.ok(same.get(a).x + same.get(a).width < same.get(b).x, `${a} left of ${b}`);
  const different = scenes('BT');
  assert.ok(different.get('A1').x + different.get('A1').width < different.get('B1').x, 'the first left to right');
  assert.ok(different.get('B2').y + different.get('B2').height < different.get('A2').y, 'the second bottom to top');
});

test('in every direction two things of a lane stand as far apart as the label of the arrow between them asks, else 24 px', () => {
  const label = 'hands over the written order';
  const between = (direction, ...arrows) => {
    const { boxes } = placedAlong(`flowchart ${direction}`, 'A["MySQL row"]', 'B["Mongo document"]', 'one["one"]', 'two["two"]', 'A --> B', ...arrows);
    const [one, two] = ['one', 'two'].map((name) => boxes.get(name));
    const [start, size] = direction === 'LR' || direction === 'RL' ? ['x', 'width'] : ['y', 'height'];
    return Math.max(one[start], two[start]) - Math.min(one[start] + one[size], two[start] + two[size]);
  };
  const { width, height } = measure(label, ARROW_LABEL_SIZE);
  for (const [direction, extent] of [['TB', height], ['BT', height], ['LR', width], ['RL', width]]) {
    const apartBy = [[`one -->|${label}| two`], [`two -->|${label}| one`], ['one --> two'], []].map((arrows) => between(direction, ...arrows));
    assert.deepEqual(apartBy.map(Math.round), [extent + 48, extent + 48, 24, 24].map(Math.round), direction);
  }
});

test('three cards of a lane joined in a row by long labels have every label clear at the first drawing', () => {
  const { crossings } = drawn(textOf(
    'A["start"]', 'subgraph F["the kitchen"]', 'B["serve"]', 'x["the cashier takes the whole order"]', 'y["cook"]', 'z["the waiter brings every dish out"]', 'end',
    'C["pay"]', 'D["leave"]', 'E["home"]', 'A --> B', 'B --> C', 'C --> D', 'D --> E', 'x -->|hands the written order| y', 'y -->|rings for the waiter| z',
  ));
  assert.deepEqual(crossings, []);
});
