import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawingOf } from './flowchart.mjs';
import { drawn, newPageOf, savedAndReadBack } from './drawings-for-tests.mjs';
import { positionsOf } from './flowchart-positions.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { textAlong } from './texts-for-tests.mjs';
import { widened } from './widening.mjs';

const asIs = (text) => [...placeThings(text).boxes];
const boxesOf = ({ places }) => [...places.boxes];

// What the detours alone leave covered, in the direction it is covered in.
const COVERED = {
  'a line over a thing': ['TB', 'oven["the oven, by itself<br><small>every night</small>"]', 'ada["Ada"]:::persona', 'shelf["the shelf"]', 'bruno["Bruno"]:::persona',
    'bruno -.-> shelf', 'bruno --> oven', 'bruno --> shelf', 'bruno --> oven'],
  'a line over a label': ['BT', 'orders["orders"]', 'ada["Ada"]:::persona', 'oven["the oven"]', 'shelf["the shelf"]',
    'ada -.->|writes the orders of the night shift| orders', 'ada -->|fills it by herself| shelf', 'orders --> ada', 'orders -.-> ada'],
  'a line over the name of a fence': ['LR', 'subgraph shop["the bakery"]', 'ada["Ada"]:::persona', 'oven["the oven"]', 'end', 'shelf["the shelf"]',
    'ada --> shelf', 'shelf -->|the bread left| ada', 'ada --> oven', 'ada -->|the bread| shelf', 'oven --> shelf'],
};

test('a first drawing with something covered is made again with more room where it is, and covers nothing', () => {
  const covered = Object.entries(COVERED).filter(([, block]) => drawn(textAlong(...block)).crossings.length > 0);
  assert.deepEqual(covered.map(([what]) => what), []);
});

test('a first drawing given a --move or a --bend stands as laid out, and one saved stands where it was', () => {
  const read = readHoloText(textAlong(...COVERED['a line over a label']));
  const text = read.blocks[0].diagram;
  const drawnWith = (before, given) => drawingOf(text, before, given, 'topic.excalidraw', newPageOf(read));
  const oven = placeThings(text).boxes.get('oven');
  assert.notDeepEqual(boxesOf(drawnWith(undefined, {})), asIs(text));
  assert.deepEqual(boxesOf(drawnWith(undefined, { moves: [{ name: 'oven', x: oven.x, y: oven.y, size: [] }], bends: [] })), asIs(text));
  const covering = drawnWith(undefined, { moves: [], bends: [{ from: 'orders', to: 'ada', label: undefined, nth: 1, points: [] }] });
  assert.equal(covering.crossings.length, 1);
  const again = drawnWith(savedAndReadBack(positionsOf(covering.places, text.things, covering.text.arrows, covering.crossings)), {});
  assert.deepEqual([boxesOf(again), again.crossings], [asIs(text), covering.crossings]);
});

// A drawing of two things and a label on their arrow, as `layOut` gives them, `asked` keeping the room each was asked with: `lengthOf(room)` is how
// long the page is, 100 wide, and `coveredOn(room)` what is covered on it.
const drawings = (lengthOf, coveredOn) => {
  const asked = [];
  const layOut = (room) => {
    asked.push(Object.fromEntries(room));
    return {
      places: { boxes: new Map([['A', { x: 0, y: 0, width: 100, height: 10 }], ['B', { x: 0, y: lengthOf(room) - 10, width: 100, height: 10 }]]) },
      straight: () => coveredOn(room).length,
      drawn: () => ({ arrows: [], crossings: coveredOn(room) }),
    };
  };
  return { asked, layOut };
};
const text = { things: [{ name: 'A', parent: null }, { name: 'B', parent: null }], arrows: [{ from: 'A', to: 'B' }] };
const label = { from: 'A', to: 'B', over: { kind: 'label', from: 'A', to: 'B', label: 'reads' } };
const thing = { from: 'A', to: 'B', over: { kind: 'thing', name: 'A' } };
const roomOf = (name) => (room) => room.get(name) ?? 0;

test('a drawing with nothing covered is laid out once, with no more room', () => {
  const { asked, layOut } = drawings(() => 1000, () => []);
  widened(text, layOut);
  assert.deepEqual(asked, [{}]);
});

test('room is added for as long as it leaves less covered, before one thing at a time, and the drawing with the least covered is kept, the smallest of those', () => {
  const more = (room) => 1000 + roomOf('A')(room) + 2 * roomOf('B')(room);
  const byHalves = drawings(more, (room) => [label, label, label].slice(0, 3 - Math.round((roomOf('A')(room) + roomOf('B')(room)) / 60)));
  assert.deepEqual(Object.fromEntries(widened(text, byHalves.layOut).room), { A: 180 });
  const noHelp = drawings(more, () => [label]);
  assert.deepEqual(Object.fromEntries(widened(text, noHelp.layOut).room), {});
});

test('a drawing over twice the area of the one laid out is not kept, nor one that covers a thing to free two labels', () => {
  const tooLong = drawings((room) => 100 + roomOf('B')(room), (room) => (roomOf('B')(room) >= 180 ? [] : [label]));
  assert.deepEqual(widened(text, tooLong.layOut).crossings, [label]);
  const overThing = drawings((room) => 1000 + roomOf('B')(room), (room) => (room.size > 0 ? [thing] : [label, label]));
  assert.deepEqual(widened(text, overThing.layOut).crossings, [label, label]);
});

test('the more things and arrows a text has, the fewer times it is made wider, and not once when it has too many', () => {
  const labels = Array.from({ length: 9 }, () => label);
  const roomAdded = (arrowCount) => {
    const { layOut } = drawings((room) => 1000 + roomOf('B')(room), (room) => labels.slice([...room.values()].reduce((sum, more) => sum + more / 60, 0)));
    return [...widened({ ...text, arrows: Array(arrowCount).fill(text.arrows[0]) }, layOut).room.values()].reduce((sum, more) => sum + more, 0);
  };
  const added = [1, 500, 1000, 1100].map(roomAdded);
  assert.ok(added.slice(1).every((room, index) => room < added[index]), String(added));
  assert.equal(added.at(-1), 0);
});
