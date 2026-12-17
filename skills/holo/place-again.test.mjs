import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crossingsPlaced, moveThing, placeAgain } from './place-again.mjs';
import { Refusal } from './refusals.mjs';
import { positionLines, positionsOf, readPositionLines } from './flowchart-positions.mjs';
import { readHoloText } from './holo-text.mjs';
import { readZone, withZone } from './zone.mjs';
import { COLUMN_GAP, legendFootprint, placeThings } from './layout.mjs';
import { ARROW_LABEL_SIZE, cardHeight, cardWidth, holo, measure } from './holo.mjs';
import { drawText } from './flowchart.mjs';

const crowded = ['T["the title"]', 'K["shop init"]', 'B["MySQL row"]', 'R["Mongo document"]', 'T --> K', 'K --> B', 'K --> R'];

const flowchartOf = (direction, ...block) => {
  const read = readHoloText(`Says: one row\n\nSources:\n- db/schema.sql:42\n\n\`\`\`mermaid\nflowchart ${direction}\n${block.join('\n')}\n\`\`\`\n`);
  assert.deepEqual(read.problems, []);
  return read.blocks[0].diagram;
};
const textOf = (...block) => flowchartOf('TB', ...block);
// What the page drawn from `text` with its things in `places` says its arrows and their labels pass over.
const drawnCrossings = (text, places) => drawText(text, places, () => holo({ says: 'one row', sources: ['db/schema.sql:42'], writtenIn: 'topic.holo.md' })).crossings();
// The positions a drawing of `text` carries, as the flowchart reads them back from the zone of holo.
function drawnBefore(text, places = placeThings(text)) {
  const { positions, problems } = readPositionLines(readZone(withZone('', '<svg/>', positionLines(positionsOf(places, text.things))), 'topic.holo.md').zone.lines.map(({ line }) => line));
  assert.deepEqual(problems, []);
  return positions;
}
const bottom = ({ y, height }) => y + height;
const holds = (outer, inner) => inner.x >= outer.x && inner.y >= outer.y
  && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
const apart = (one, other) => one.x + one.width <= other.x || other.x + other.width <= one.x
  || one.y + one.height <= other.y || other.y + other.height <= one.y;

test('a card with narrower words stays where it was with its width, what is below comes down as much as it grew taller, and a thing gone from the text is gone from the drawing', () => {
  const before = placeThings(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A --> B', 'B --> C'));
  const { places, news, stayed, moved } = placeAgain(textOf('A["MySQL<br>row"]', 'B["Mongo document"]', 'A --> B'),
    drawnBefore(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A --> B', 'B --> C')));
  const { x, y, width } = before.boxes.get('A');
  assert.deepEqual(places.boxes.get('A'), { x, y, width, height: cardHeight('MySQL\nrow') });
  const grew = cardHeight('MySQL\nrow') - before.boxes.get('A').height;
  assert.deepEqual(places.boxes.get('B'), { ...before.boxes.get('B'), y: before.boxes.get('B').y + grew });
  assert.equal(places.boxes.has('C'), false);
  const [was, size] = [before.boxes.get('A'), { width, height: cardHeight('MySQL\nrow') }];
  assert.deepEqual([news, moved, stayed], [[], [], [{ name: 'A', was: { width: was.width, height: was.height }, size }]]);
});

test('a card whose words no longer fit grows from its centre as much as they need, where it stood, and its fence grows to hold it', () => {
  const old = textOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'B["Mongo document"]', 'F --> B');
  const before = placeThings(old);
  const words = 'MySQL row of every night shift';
  const { places, stayed, moved } = placeAgain(textOf('subgraph F["the store keeps"]', `A["${words}"]`, 'end', 'B["Mongo document"]', 'F --> B'), drawnBefore(old));
  const [was, card] = [before.boxes.get('A'), places.boxes.get('A')];
  assert.deepEqual([stayed.map(({ name, size }) => [name, size.width]), moved], [[['A', cardWidth(words)]], []]);
  assert.deepEqual([card.x + card.width / 2, card.y, card.width], [was.x + was.width / 2, was.y, cardWidth(words)]);
  assert.ok(holds(places.boxes.get('F'), card), JSON.stringify({ fence: places.boxes.get('F'), card }));
  assert.deepEqual(places.boxes.get('B'), before.boxes.get('B'));
});


test('what stands where the drawing before put it is said kept: a card that grew in place is, one placed again or new is not', () => {
  const old = textOf(...crowded);
  const words = 'shop init for every till in the shop';
  const grown = textOf(...crowded.map((line) => (line.startsWith('K[') ? `K["${words}"]` : line)), 'N["two prices"]');
  assert.deepEqual(placeAgain(grown, drawnBefore(old)).kept, ['T', 'B', 'R']);
  const narrower = textOf(...crowded.map((line) => (line.startsWith('B[') ? 'B["MySQL<br>row"]' : line)));
  assert.deepEqual(placeAgain(narrower, drawnBefore(old)).kept, ['T', 'K', 'B', 'R']);
});

test('a card grown over another where it stood tries the places beside what ties it, as a new card does, and what is below comes down', () => {
  const old = textOf(...crowded);
  const before = placeThings(old);
  const words = 'shop init for every till in the shop';
  const { places, stayed, moved } = placeAgain(textOf(...crowded.map((line) => (line.startsWith('K[') ? `K["${words}"]` : line))), drawnBefore(old));
  const card = places.boxes.get('K');
  assert.deepEqual([stayed, moved], [[], [{ name: 'K', where: 'beside T' }]]);
  assert.ok(['T', 'B', 'R'].every((name) => apart(card, places.boxes.get(name))), JSON.stringify(Object.fromEntries(places.boxes)));
  assert.deepEqual([places.boxes.get('T'), places.boxes.get('R').x], [before.boxes.get('T'), before.boxes.get('R').x]);
  assert.ok(places.boxes.get('R').y > before.boxes.get('R').y);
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

test('a new card taller than the column it brings down pushes each thing below once: one pushed past the old bottom of the next does not push it back', () => {
  const old = textOf('K["shop init"]', 'C["MySQL row"]', 'D["Mongo document"]', 'K --> C', 'C --> D');
  const before = placeThings(old);
  const { places, news } = placeAgain(textOf('K["shop init"]', 'N["two<br>prices<br>for<br>every<br>till"]', 'C["MySQL row"]', 'D["Mongo document"]',
    'K --> N', 'N --> C', 'C --> D'), drawnBefore(old));
  const [added, row, documents] = ['N', 'C', 'D'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'N', where: 'beside K' }]);
  assert.ok(row.y > bottom(before.boxes.get('D')), 'N brings C past the old bottom of D');
  assert.deepEqual([row.y, documents.y - row.y], [bottom(added) + COLUMN_GAP, before.boxes.get('D').y - before.boxes.get('C').y]);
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

// The positions of a drawing placed by hand: each card as high as its words, `boxes` by name.
const placedBefore = (text, boxes) => drawnBefore(text, {
  boxes: new Map(Object.entries(boxes).map(([name, box]) => [name, { height: cardHeight(text.things.find((thing) => thing.name === name).text), ...box }])),
  legends: [],
});
const rightOf = ({ x, width }) => x + width;

test('a new card at the bottom of a fence that grows sideways pushes what stands beside the fence aside, keeping its gap', () => {
  const old = textOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'B["Mongo document"]');
  const before = placedBefore(old, { F: { x: 20, y: 20, width: 250, height: 120 }, A: { x: 44, y: 64, width: 200 }, B: { x: 350, y: 40, width: 200 } });
  const { places, news } = placeAgain(textOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'N["a note of the engine, written out in full words"]', 'end', 'B["Mongo document"]'), before);
  const [fence, kept, added, beside] = ['F', 'A', 'N', 'B'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'N', where: 'at the bottom of F' }]);
  assert.ok(holds(fence, added), JSON.stringify({ fence, added }));
  assert.deepEqual([kept, beside.y, beside.x - rightOf(fence)], [{ x: 44, y: 64, width: 200, height: cardHeight('MySQL row') }, 40, 80]);
});

test('a card that takes lines more over an arrow passing below it is placed as a new thing is, and said moved, not new', () => {
  const old = textOf('X["shop init"]', 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z');
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const before = drawnBefore(old, { boxes: new Map([at('X', 200, 20), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] });
  const { news, stayed, moved } = placeAgain(textOf('X["shop init<br>for<br>every<br>till"]', 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z'), before);
  assert.deepEqual([news, stayed, moved], [[], [], [{ name: 'X', where: 'at the bottom' }]]);
});

test('a card grown where an arrow crosses it goes to the bottom of its fence, and what stands beside the fence moves aside', () => {
  const old = textOf('subgraph F["the store keeps"]', 'K["MySQL row"]', 'C["shop init"]', 'end', 'P["Mongo document"]', 'B["two prices"]', 'C --> P');
  const before = placedBefore(old, {
    F: { x: 100, y: 20, width: 300, height: 240 }, K: { x: 150, y: 64, width: 200 }, C: { x: 150, y: 180, width: 200 },
    P: { x: -250, y: -100, width: 180 }, B: { x: 480, y: 64, width: 150 },
  });
  const words = 'MySQL row of every night shift, kept';
  const { places, stayed, moved } = placeAgain(textOf('subgraph F["the store keeps"]', `K["${words}"]`, 'C["shop init"]', 'end', 'P["Mongo document"]', 'B["two prices"]', 'C --> P'), before);
  const [fence, card, beside] = ['F', 'K', 'B'].map((name) => places.boxes.get(name));
  assert.deepEqual([stayed, moved], [[], [{ name: 'K', where: 'at the bottom of F' }]]);
  assert.ok(holds(fence, card), JSON.stringify({ fence, card }));
  assert.deepEqual([beside.y, beside.x - rightOf(fence)], [64, 80]);
});

test('a card grown from its centre whose fence grows over what stands at its left stays where it stood, and that thing moves aside', () => {
  const old = textOf('subgraph F["the store keeps"]', 'K["MySQL row"]', 'end', 'Q["Mongo document"]');
  const before = placedBefore(old, { F: { x: 300, y: 20, width: 250, height: 120 }, K: { x: 325, y: 64, width: 200 }, Q: { x: 20, y: 40, width: 200 } });
  const words = 'MySQL row of every night shift, kept';
  const { places, stayed, moved } = placeAgain(textOf('subgraph F["the store keeps"]', `K["${words}"]`, 'end', 'Q["Mongo document"]'), before);
  const [fence, beside] = ['F', 'Q'].map((name) => places.boxes.get(name));
  assert.deepEqual([stayed.map(({ name, size }) => [name, size.width]), moved], [[['K', cardWidth(words)]], []]);
  assert.deepEqual([beside.y, fence.x - rightOf(beside)], [40, 80]);
});

test('a new card whose first place is taken tries the other places beside what ties it', () => {
  const old = textOf(...crowded);
  const { places, news } = placeAgain(textOf(...crowded, 'N["two prices"]', 'K -.-> N'), drawnBefore(old));
  const [shop, added] = ['K', 'N'].map((name) => places.boxes.get(name));
  assert.deepEqual(news, [{ name: 'N', where: 'beside K' }]);
  assert.ok(added.x + added.width <= shop.x && added.y === shop.y, JSON.stringify({ shop, added }));
});

test('a new card beside what ties it keeps room for the label of the arrow between them, at its right as at its left', () => {
  const label = 'puts it last in the queue of the day';
  const column = ['T["the title"]', 'K["shop init"]', 'B["MySQL row"]', 'T --> K', 'K --> B'];
  [['right', column], ['left', crowded]].forEach(([side, lines]) => {
    const { places, news } = placeAgain(textOf(...lines, 'N["two prices"]', `K -.->|${label}| N`), drawnBefore(textOf(...lines)));
    const [shop, added] = ['K', 'N'].map((name) => places.boxes.get(name));
    const [left, right] = side === 'right' ? [shop, added] : [added, shop];
    assert.deepEqual(news, [{ name: 'N', where: 'beside K' }]);
    assert.ok(right.x - (left.x + left.width) >= measure(label, ARROW_LABEL_SIZE).width && added.y === shop.y, JSON.stringify({ side, shop, added }));
  });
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

test('a thing moved by hand goes where it is told, with the width given, and nothing else moves; a fence takes what it holds along', () => {
  const text = textOf('subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'B["Mongo document"]', 'k["plum: the store"]:::legend', 'F --> B');
  const before = placeThings(text);
  const card = moveThing(before, text.things, { name: 'B', x: 400, y: 10, size: [340] }, text.arrows).places;
  assert.deepEqual(card.boxes.get('B'), { ...before.boxes.get('B'), x: 400, y: 10, width: 340 });
  assert.deepEqual([card.boxes.get('F'), card.boxes.get('A'), card.legends], [before.boxes.get('F'), before.boxes.get('A'), before.legends]);
  const fence = moveThing(before, text.things, { name: 'F', x: before.boxes.get('F').x + 5, y: before.boxes.get('F').y + 7, size: [500, 300] }, text.arrows).places;
  assert.deepEqual(fence.boxes.get('F'), { x: before.boxes.get('F').x + 5, y: before.boxes.get('F').y + 7, width: 500, height: 300 });
  assert.deepEqual([fence.boxes.get('A').x, fence.boxes.get('A').y], [before.boxes.get('A').x + 5, before.boxes.get('A').y + 7]);
  assert.deepEqual([fence.boxes.get('B'), fence.legends], [before.boxes.get('B'), before.legends]);
});

test('moving a name the text does not have, or giving a size to a thing whose words make it, is refused with the name', () => {
  const text = textOf('A["MySQL row"]', 'you["the cashier"]:::persona', 'you --> A');
  const before = placeThings(text);
  assert.throws(() => moveThing(before, text.things, { name: 'C', x: 0, y: 0, size: [] }, text.arrows), (error) => error instanceof Refusal && /the text has no thing named "C"/.test(error.message));
  assert.throws(() => moveThing(before, text.things, { name: 'you', x: 0, y: 0, size: [90] }, text.arrows), (error) => error instanceof Refusal && /"you" is a person: it takes x and y/.test(error.message));
  assert.throws(() => moveThing(before, text.things, { name: 'A', x: 0, y: 0, size: [300, 90] }, text.arrows), (error) => error instanceof Refusal && /"A" is a card: it takes x, y and width/.test(error.message));
});

test('a card grown over the arrows as they are drawn, side by side a label apart, is placed as a new thing is, though the line between the centres is clear', () => {
  const lines = (count) => ['shop init', ...Array(count - 1).fill('and')].join('<br>');
  const arrows = ['Y --> |reads| Z', 'Z --> Y'];
  const old = textOf('X["shop init"]', 'Y["MySQL row"]', 'Z["Mongo document"]', ...arrows);
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const grownHeight = cardHeight(lines(4).replaceAll('<br>', '\n'));
  const before = drawnBefore(old, { boxes: new Map([at('X', 200, 120 - grownHeight), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] });
  const { stayed, moved } = placeAgain(textOf(`X["${lines(4)}"]`, 'Y["MySQL row"]', 'Z["Mongo document"]', ...arrows), before);
  assert.deepEqual([stayed, moved], [[], [{ name: 'X', where: 'at the bottom' }]]);
});

test('a card grown where an arrow with bends passes is placed as a new thing is, as the arrow is drawn through its bends; the same arrow straight leaves it where it stood', () => {
  const block = (words) => [`X["${words}"]`, 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z'];
  const old = textOf(...block('shop init'));
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const before = drawnBefore(old, { boxes: new Map([at('X', 200, -300), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] });
  const grown = textOf(...block('shop init<br>for<br>every<br>till'));
  assert.deepEqual([placeAgain(grown, before).moved, placeAgain(grown, before).stayed.map(({ name }) => name)], [[], ['X']]);
  const bent = { ...grown, arrows: grown.arrows.map((arrow) => ({ ...arrow, bends: [[290, -200]] })) };
  assert.deepEqual([placeAgain(bent, before).moved, placeAgain(bent, before).stayed], [[{ name: 'X', where: 'at the bottom' }], []]);
});

test('a card grown where an arrow with bends passed over it already stays where it was: the arrow passes over it no more than before', () => {
  const block = (words) => [`X["${words}"]`, 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z'];
  const old = textOf(...block('shop init'));
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const before = drawnBefore(old, { boxes: new Map([at('X', 200, -300), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] });
  const grown = textOf(...block('shop init<br>for<br>every<br>till'));
  const bent = { ...grown, arrows: grown.arrows.map((arrow) => ({ ...arrow, bends: [[290, -280]] })) };
  const { places, stayed, moved } = placeAgain(bent, before);
  assert.deepEqual([moved, stayed.map(({ name }) => name)], [[], ['X']]);
  assert.deepEqual([places.boxes.get('X').x, places.boxes.get('X').y], [200, -300]);
});

test('a card that takes lines more where it would push what is below it onto an arrow is placed as a new thing is, where no arrow passes over anything', () => {
  const block = (words) => [`K["${words}"]`, 'B["MySQL row"]', 'X["Mongo document"]', 'Y["two prices"]', 'X --> Y'];
  const old = textOf(...block('shop init'));
  const first = placeThings(old);
  const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
  const below = first.boxes.get('K').height + COLUMN_GAP;
  // The arrow from X to Y, over 720 px long, is drawn as an arc that bows 36 px below the straight line between its
  // ends, the most an arc bows: the line passes over B, the arc 10 px below it.
  const arrowAt = below + first.boxes.get('B').height + 10 - 36;
  const centred = (name) => arrowAt - first.boxes.get(name).height / 2;
  const before = drawnBefore(old, { boxes: new Map([at('K', 0, 0), at('B', 0, below), at('X', 600, centred('X')), at('Y', -600, centred('Y'))]), legends: [] });
  const { places, stayed, moved } = placeAgain(textOf(...block('shop init<br>for every till')), before);
  assert.deepEqual([stayed, moved], [[], [{ name: 'K', where: 'at the bottom' }]]);
  assert.equal(places.boxes.get('B').y, below);
});

test('drawn again, a card that changes shape stays where it stood and grows to the size its new shape needs for its words, said by name', () => {
  const plain = textOf('A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
  const before = drawnBefore(plain);
  for (const shape of ['diamond', 'cylinder', 'document', 'cloud']) {
    const shaped = { ...plain, things: plain.things.map((thing) => (thing.name === 'A' ? { ...thing, shape } : thing)) };
    const { places, stayed } = placeAgain(shaped, before);
    const [was, now] = [before.boxes.get('A'), places.boxes.get('A')];
    assert.deepEqual([now.x + now.width / 2, now.y, now.width, now.height], [was.x + was.width / 2, was.y, Math.max(was.width, cardWidth('MySQL row', { shape })), cardHeight('MySQL row', { shape })], shape);
    assert.ok(stayed.some(({ name, size }) => name === 'A' && size.height === now.height), `${shape} is said to have stayed, taller`);
  }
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
  const before = drawnBefore(old, { boxes: new Map([at('P', 0, 0), at('Q', 900, 0), at('root_start', 433, 40)]), legends: [] });
  const { places } = placeAgain(stateOf('[*] --> P', 'P --> Q', 'N --> P', 'N --> Q'), before);
  assert.ok(places.boxes.get('N').y < places.boxes.get('P').y, JSON.stringify(places.boxes.get('N')));
});

test('a card grown beside an arrow with a long label is placed where the label as drawn covers nothing, as a first drawing of the same text leaves none covered', () => {
  const lines = (name) => ['A["MySQL row"]', `B["${name}"]`, 'C["shop init"]', 'Q["q"]', 'A --> B', 'B --> C', 'B -->|a very very very long label of words standing here| Q'];
  const old = textOf(...lines('Mongo document'));
  const grown = textOf(...lines('Mongo document of every night shift and of every day too'));
  const { places } = placeAgain(grown, drawnBefore(old));
  assert.deepEqual(drawnCrossings(grown, places), drawnCrossings(grown, placeThings(grown)));
});

test('a drawing made again puts a label where the page does, clear of the caption of a person, and says what it passes over as the page says it', () => {
  const text = flowchartOf('LR', 'A["MySQL row"]', 'you["the cashier who counts every coin"]:::persona', 'A -->|gives a long answer back here| you', 'B["b"]', 'A --> B', 'B -->|ok| you');
  const places = placeThings(text);
  assert.deepEqual(crossingsPlaced(text.things, places.boxes, text.arrows), drawnCrossings(text, places));
});

test('a drawing made again says the line of an arrow over the name of a fence as the page says it', () => {
  const text = textOf('you["you"]:::persona', 'C["the reading"]', 'S["tidied"]', 'subgraph F["the director follows every piece to the end"]', 'Q["the director lines up the pieces"]', 'T["tidy"]', 'end', 'C --> you', 'S --> you', 'C --> Q', 'S --> T');
  const places = placeThings(text);
  assert.deepEqual(crossingsPlaced(text.things, places.boxes, text.arrows), drawnCrossings(text, places));
});
