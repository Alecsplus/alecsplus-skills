// The rows of fences of a first drawing: which fences stand in one (fence-rows.mjs), and where the row and what they share stand (layout.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawn, holds, savedAndReadBack } from './drawings-for-tests.mjs';
import { FENCE_ROW, withFenceRows } from './fence-rows.mjs';
import { positionsOf } from './flowchart-positions.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { placeAgain } from './place-again.mjs';
import { textAlong } from './texts-for-tests.mjs';

const diagramOf = (direction, block) => {
  const { problems, blocks: [{ diagram }] } = readHoloText(textAlong(direction, ...block));
  assert.deepEqual(problems, []);
  return diagram;
};
const boxesAlong = (direction, ...block) => placeThings(diagramOf(direction, block)).boxes;
// The names of the fences of each row of a block.
const rowsOf = (...block) => {
  const { things, arrows } = diagramOf('TB', block);
  const placed = withFenceRows(things, arrows);
  return placed.filter(({ kind }) => kind === FENCE_ROW).map((row) => placed.filter(({ parent }) => parent === row.name).map(({ name }) => name));
};
const fence = (name, ...inside) => [`subgraph ${name}["the ${name}"]`, ...inside, 'end'];
const ONE = fence('one', 'a["flour"]'), TWO = fence('two', 'b["water"]'), THREE = fence('three', 'c["salt"]');

// Where a box starts and ends along a drawing that goes in `direction`, and across it.
const alongIn = (direction, { x, y, width, height }) => ({ TB: [y, y + height], BT: [-(y + height), -y], LR: [x, x + width], RL: [-(x + width), -x] })[direction];
const acrossIn = (direction, { x, y, width, height }) => (['TB', 'BT'].includes(direction) ? [x, x + width] : [y, y + height]);
const middleOf = ([start, end]) => (start + end) / 2;
const isNear = (one, other) => Math.abs(one - other) < 1e-6;
const DIRECTIONS = ['TB', 'BT', 'LR', 'RL'];

// Four ovens of a bakery, each its own length, whose trays all go to one counter, with a loose thing tied to the counter.
const OVENS = ['bread', 'cakes', 'pizza', 'rolls'];
const BAKERY = [
  ...fence('bread', 'flour["flour"]', 'loaf["a loaf"]'),
  ...fence('cakes', 'eggs["eggs"]', 'batter["batter"]', 'cake["a cake"]'),
  ...fence('pizza', 'dough["dough"]', 'slice["a slice"]'),
  ...fence('rolls', 'roll["a roll"]'),
  'prices["the prices"]', 'counter["the counter"]', 'bag["the bag"]',
  'flour --> loaf', 'eggs --> batter', 'batter --> cake', 'dough --> slice',
  'loaf --> counter', 'cake --> counter', 'slice --> counter', 'roll --> counter', 'prices -.-> counter', 'counter --> bag',
];

function assertInRow(direction, boxes, names) {
  const fences = names.map((name) => boxes.get(name));
  const [first, ...others] = fences.map((box) => alongIn(direction, box));
  others.forEach((along, index) => assert.ok(along.every((end, side) => isNear(end, first[side])), `${direction}: ${names[index + 1]} starts and ends with ${names[0]}`));
  fences.slice(1).forEach((box, index) => assert.ok(acrossIn(direction, fences[index])[1] < acrossIn(direction, box)[0], `${direction}: ${names[index + 1]} after ${names[index]}`));
  return { along: first, across: [acrossIn(direction, fences[0])[0], acrossIn(direction, fences.at(-1))[1]] };
}

test('in every direction the fences that end in one thing stand side by side, as long as the longest, in the order of the text; the thing comes after them, in the middle, and the chain goes on from it', () => {
  for (const direction of DIRECTIONS) {
    const boxes = boxesAlong(direction, ...BAKERY);
    const row = assertInRow(direction, boxes, OVENS);
    const [counter, bag, prices] = ['counter', 'bag', 'prices'].map((name) => boxes.get(name));
    assert.ok(row.along[1] < alongIn(direction, counter)[0] && alongIn(direction, counter)[1] < alongIn(direction, bag)[0], `${direction}: row, counter, bag`);
    for (const box of [counter, bag]) assert.ok(isNear(middleOf(acrossIn(direction, box)), middleOf(row.across)), `${direction}: in the middle of the row`);
    assert.ok(isNear(alongIn(direction, prices)[0], alongIn(direction, counter)[0]), `${direction}: what is tied to the counter stands beside it`);
    const starts = ['flour', 'eggs', 'dough', 'roll'].map((name) => alongIn(direction, boxes.get(name))[0]);
    assert.ok(starts.every((start) => isNear(start, starts[0])), `${direction}: what each fence holds starts where the others do`);
    assert.deepEqual(drawn(textAlong(direction, ...BAKERY)).crossings, [], `${direction}: no arrow passes over anything`);
  }
});

test('in every direction the fences one thing sends an arrow to stand side by side after it, a person too, and an arrow to the fence counts as one to a thing it holds, at any depth', () => {
  const block = [
    'baker["the baker"]:::persona', ...ONE, ...fence('two', ...fence('shelf', 'b["water"]')), ...fence('three', 'c["salt"]', 'd["yeast"]'),
    'c --> d', 'baker --> one', 'baker --> b', 'baker --> c',
  ];
  for (const direction of DIRECTIONS) {
    const boxes = boxesAlong(direction, ...block);
    const row = assertInRow(direction, boxes, ['one', 'two', 'three']);
    assert.ok(alongIn(direction, boxes.get('baker'))[1] < row.along[0], `${direction}: the row after the baker`);
    assert.ok(isNear(middleOf(acrossIn(direction, boxes.get('baker'))), middleOf(row.across)), `${direction}: the baker in the middle`);
  }
});

test('six fences stay in one row', () => {
  const names = ['one', 'two', 'three', 'four', 'five', 'six'];
  const boxes = boxesAlong('TB', ...names.flatMap((name) => fence(name, `${name}_in["${name}"]`)), 'counter["the counter"]', ...names.map((name) => `${name}_in --> counter`));
  assertInRow('TB', boxes, names);
});

test('a row stands between what sends to its fences and what they end in, whichever arrow the text writes first', () => {
  const arrows = ['a --> counter', 'b --> counter', 'baker --> a', 'baker --> b'];
  for (const written of [arrows, [...arrows].reverse(), ['prices --> counter', ...arrows]]) {
    const boxes = boxesAlong('TB', 'baker["the baker"]', ...ONE, ...TWO, 'counter["the counter"]', 'prices["the prices"]', 'prices -.-> counter', ...written);
    const row = assertInRow('TB', boxes, ['one', 'two']);
    const [baker, counter, prices] = ['baker', 'counter', 'prices'].map((name) => boxes.get(name));
    assert.ok(baker.y + baker.height < row.along[0] && row.along[1] < counter.y, written[0]);
    assert.equal(prices.y, counter.y, written[0]);
  }
});

test('a second thing the whole row ends in stands beside the first, after the row, not beside it', () => {
  const boxes = boxesAlong('TB', ...ONE, ...TWO, 'counter["the counter"]', 'book["the book"]', 'a --> counter', 'b --> counter', 'a --> book', 'b --> book');
  assert.equal(boxes.get('book').y, boxes.get('counter').y);
});

test('in every direction two rows no road of arrows joins stand side by side: the first has what it ends in in the middle, the second has it beside that, and no arrow passes over anything', () => {
  const block = [
    ...ONE, ...TWO, ...THREE, ...fence('four', 'd["yeast"]'), 'counter["the counter"]', 'book["the book"]',
    'a --> counter', 'b --> counter', 'c --> book', 'd --> book',
  ];
  for (const direction of DIRECTIONS) {
    const { places: { boxes }, crossings } = drawn(textAlong(direction, ...block));
    const [first, second] = [['one', 'two'], ['three', 'four']].map((names) => assertInRow(direction, boxes, names));
    const [counter, book] = ['counter', 'book'].map((name) => boxes.get(name));
    assert.ok(isNear(first.along[0], second.along[0]) && first.across[1] < second.across[0], `${direction}: the second row beside the first`);
    assert.ok(isNear(middleOf(acrossIn(direction, counter)), middleOf(first.across)), `${direction}: the counter in the middle of the first row`);
    assert.ok(second.along[1] < alongIn(direction, book)[0] && isNear(alongIn(direction, book)[0], alongIn(direction, counter)[0]), `${direction}: the book after its row, beside the counter`);
    assert.deepEqual(crossings, [], direction);
  }
});

test('in every direction what a second row of fences starts from stands before that row, and its arrows to four long fences pass over nothing', () => {
  const wells = [0, 1, 2, 3].flatMap((well) => fence(`well${well}`, ...[0, 1, 2].map((step) => `w${well}${step}["water ${well}${step}"]`)));
  const steps = [0, 1, 2, 3].flatMap((well) => [`w${well}0 --> w${well}1`, `w${well}1 --> w${well}2`, `book --> w${well}0`]);
  for (const direction of DIRECTIONS) {
    const { places: { boxes }, crossings } = drawn(textAlong(direction, ...ONE, ...TWO, ...wells, 'counter["the counter"]', 'book["the book"]', 'counter --> a', 'counter --> b', ...steps));
    assert.ok(alongIn(direction, boxes.get('book'))[1] < alongIn(direction, boxes.get('well0'))[0], `${direction}: the book before its row`);
    assert.deepEqual(crossings, [], direction);
  }
});

test('fences in a row inside another fence stay in it, and what they end in comes after it', () => {
  const boxes = boxesAlong('TB', ...fence('shop', ...ONE, ...TWO), 'counter["the counter"]', 'a --> counter', 'b --> counter');
  assertInRow('TB', boxes, ['one', 'two']);
  assert.ok(['one', 'two'].every((name) => holds(boxes.get('shop'), boxes.get(name))));
  assert.ok(boxes.get('shop').y + boxes.get('shop').height < boxes.get('counter').y);
});

test('two scenes that each hold a row of fences keep it, the same things in the same place', () => {
  const scene = (name, by) => fence(name, `subgraph ${by}one["the mill"]`, `${by}a["flour"]`, 'end', `subgraph ${by}two["the well"]`, `${by}b["water"]`, 'end', `${by}c["the counter"]`);
  const boxes = boxesAlong('TB', ...scene('day', 'd'), ...scene('night', 'n'), ...['d', 'n'].flatMap((by) => [`${by}a --> ${by}c`, `${by}b --> ${by}c`]));
  const [day, night] = [boxes.get('day'), boxes.get('night')];
  for (const by of ['d', 'n']) assertInRow('TB', boxes, [`${by}one`, `${by}two`]);
  assert.deepEqual([...boxes.keys()].sort(), ['day', 'night', ...['d', 'n'].flatMap((by) => ['a', 'b', 'c', 'one', 'two'].map((name) => by + name))].sort());
  assert.equal(boxes.get('dtwo').x - day.x, boxes.get('ntwo').x - night.x);
});

test('fences a drawing before put out of a row stay where it put them', () => {
  const text = diagramOf('TB', BAKERY);
  const first = placeThings(text);
  const movedNames = new Set(['cakes', 'eggs', 'batter', 'cake']);
  const boxes = new Map([...first.boxes].map(([name, box]) => [name, movedNames.has(name) ? { ...box, y: box.y + 2000 } : box]));
  const again = placeAgain(text, savedAndReadBack(positionsOf({ ...first, boxes }, text.things)));
  assert.deepEqual([again.places.boxes, again.news, again.moved], [boxes, [], []]);
});

test('fences stand in a row when they are siblings, no arrow joins them and they share one thing outside them all', () => {
  const ends = ['counter["the counter"]', 'book["the book"]'];
  assert.deepEqual(rowsOf(...ONE, ...TWO, ...ends, 'a --> counter', 'b --> counter'), [['one', 'two']]);
  assert.deepEqual(rowsOf(...ONE, ...TWO, ...ends, 'a --> counter', 'b --> book'), [], 'two things with the same part are two things');
  assert.deepEqual(rowsOf(...ONE, ...TWO, ...ends, 'a --> counter', 'counter --> b'), [], 'one ends in it, the other starts from it');
  assert.deepEqual(rowsOf(...ONE, ...TWO, ...ends, 'a --> counter', 'b --> counter', 'a --> b'), [], 'an arrow joins them');
  assert.deepEqual(rowsOf(...ONE, ...fence('shelf', ...TWO), ...ends, 'a --> counter', 'b --> counter'), [['one', 'shelf']], 'the siblings, not what one of them holds');
  assert.deepEqual(rowsOf(...ONE, ...TWO, ...ends, 'counter --> book'), [], 'scenes');
  assert.deepEqual(rowsOf(...ONE, ...ends, 'a --> counter'), [], 'one fence alone');
});

test('the fences an arrow joins leave the others in a row, and a fence stands in one row only, the longest', () => {
  assert.deepEqual(rowsOf(...ONE, ...TWO, ...THREE, 'x["the counter"]', 'a --> x', 'b --> x', 'c --> x', 'a --> b', 'a --> c'), [['two', 'three']]);
  assert.deepEqual(rowsOf(...ONE, ...TWO, ...THREE, 'x["the counter"]', 'y["the book"]', 'a --> y', 'b --> y', 'a --> x', 'b --> x', 'c --> x'), [['one', 'two', 'three']]);
});
