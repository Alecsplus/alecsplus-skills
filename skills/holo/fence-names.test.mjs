import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomForNames } from './fence-names.mjs';
import { fenceLabelBox } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { COLUMN_GAP, FENCE_MARGIN, SIDE_GAP, headerOf, labelRoom } from './thing-room.mjs';
import { textOf } from './texts-for-tests.mjs';

const flowchartOf = (...block) => {
  const { problems, blocks } = readHoloText(textOf(...block));
  assert.deepEqual(problems, []);
  return blocks[0].diagram;
};
const placesOf = (boxes, legends = []) => ({ boxes: new Map(Object.entries(boxes).map(([name, [x, y, width, height]]) => [name, { x, y, width, height }])), legends });
const thingIn = ({ things }, name) => things.find((thing) => thing.name === name);
const topsOf = ({ boxes }, ...names) => names.map((name) => boxes.get(name).y);


// A fence with a name of two lines, two cards side by side where one line would end, a third far below them, and what stands around it.
const TWO_LINES = ['subgraph F["the store keeps<br>every night"]', 'A["row"]', 'B["row"]', 'C["row"]', 'end', 'D["row"]', 'R["row"]'];
const COVERED = { F: [0, 0, 460, 300], A: [15, 44, 180, 54], B: [270, 44, 175, 54], C: [15, 200, 180, 54], D: [0, 330, 200, 54], R: [500, 44, 100, 54] };

test('what a fence holds comes down together below a name that covers some of it, as it stood; the fence grows as much as it needs to keep the margin below, and what stands below it keeps its gap', () => {
  const text = flowchartOf(...TWO_LINES);
  const { places, steps, widened } = roomForNames(placesOf(COVERED), text.things, []);
  const by = headerOf(thingIn(text, 'F')) - 44;
  assert.ok(by > 0 && 300 - (254 + by) < FENCE_MARGIN, `${by}`);
  assert.deepEqual(topsOf(places, 'A', 'B', 'C'), [44 + by, 44 + by, 200 + by]);
  const height = 254 + by + FENCE_MARGIN;
  assert.deepEqual(places.boxes.get('F'), { x: 0, y: 0, width: 460, height });
  assert.deepEqual(topsOf(places, 'D', 'R'), [330 + height - 300, 44]);
  assert.deepEqual({ steps, widened }, { steps: [{ fence: 'F', places }], widened: [] });
});

test('a thing under the name of its fence only by touching it, or beside it, is not covered: the places and the arrows are the ones given', () => {
  const text = flowchartOf(...TWO_LINES, 'A --> B');
  const { x, y, width, height } = fenceLabelBox(thingIn(text, 'F').text);
  const places = placesOf({ ...COVERED, A: [15, y + height, 180, 54], B: [x + width, 10, 175, 54] });
  const none = roomForNames(places, text.things, text.arrows);
  assert.ok(none.places === places && none.arrows === text.arrows);
  assert.deepEqual([none.steps, none.widened], [[], []]);
});

test('the margin left below what a fence holds is kept when it is less than that of a first drawing, and its sides stay', () => {
  const text = flowchartOf('subgraph F["the store keeps<br>every night"]', 'A["row"]', 'end');
  const { places } = roomForNames(placesOf({ F: [0, 0, 300, 110], A: [5, 44, 290, 54] }), text.things, []);
  const by = headerOf(thingIn(text, 'F')) - 44;
  assert.deepEqual(places.boxes.get('F'), { x: 0, y: 0, width: 300, height: 110 + by });
});

test('a thing the command places clear of the name stays where it was put, unless what comes down needs its room', () => {
  const text = flowchartOf(...TWO_LINES);
  const namesOfMoves = new Set(['C']);
  const by = headerOf(thingIn(text, 'F')) - 44;
  assert.deepEqual(topsOf(roomForNames(placesOf(COVERED), text.things, [], { namesOfMoves }).places, 'A', 'C'), [44 + by, 200]);
  const near = placesOf({ ...COVERED, C: [15, 108, 180, 54] });
  assert.deepEqual(topsOf(roomForNames(near, text.things, [], { namesOfMoves }).places, 'A', 'C'), [44 + by, 108 + by]);
});

test('a fence narrower than its name is made as wide as the name needs from its left edge; what stands at its right moves aside, the fence around both grows, and what stands at its left or below stays', () => {
  const text = flowchartOf('subgraph O["shop"]', 'L["row"]', 'subgraph F["the store keeps every night"]', 'A["row"]', 'end', 'R["row"]', 'B["row"]', 'end');
  const width = labelRoom(thingIn(text, 'F'));
  const { places, widened } = roomForNames(placesOf({ O: [0, 0, 460, 400], L: [20, 80, 80, 54], F: [120, 60, 200, 140], A: [140, 110, 100, 54], R: [340, 80, 100, 54], B: [120, 260, 100, 54] }), text.things, []);
  const grew = width - 200;
  assert.ok(grew > SIDE_GAP - 20, 'the name asks for more than the gap at its right');
  assert.deepEqual(places.boxes.get('F'), { x: 120, y: 60, width, height: 140 });
  assert.deepEqual(['L', 'A', 'R', 'B'].map((name) => places.boxes.get(name).x), [20, 140, 340 + grew, 120]);
  assert.deepEqual(places.boxes.get('O'), { x: 0, y: 0, width: 460 + grew, height: 400 });
  assert.deepEqual(widened, ['F']);
});

test('the room of an inner name reaches the fence around it, whose own name then takes its room: a step for each, the inner first', () => {
  const text = flowchartOf('subgraph O["the shop<br>at night"]', 'subgraph F["the store keeps<br>every night"]', 'A["row"]', 'end', 'subgraph G["shop"]', 'B["row"]', 'end', 'end');
  const { places, steps } = roomForNames(placesOf({ O: [0, 0, 460, 400], F: [15, 44, 400, 120], A: [30, 88, 180, 54], G: [15, 200, 400, 120], B: [30, 250, 180, 54] }), text.things, []);
  const [inner, outer] = ['F', 'O'].map((name) => headerOf(thingIn(text, name)) - 44);
  const taller = 88 + inner + 54 + 22 - 164;
  assert.deepEqual(topsOf(places, 'F', 'A', 'G', 'B'), [44 + outer, 88 + inner + outer, 200 + taller + outer, 250 + taller + outer]);
  assert.deepEqual(steps.map((step) => [step.fence, ...topsOf(step.places, 'F', 'A', 'G', 'B')]), [
    ['F', 44, 88 + inner, 200 + taller, 250 + taller], ['O', ...topsOf(places, 'F', 'A', 'G', 'B')],
  ]);
});

test('a legend below a fence comes down as a thing does', () => {
  const text = flowchartOf('k["plum: the store"]:::legend', 'j["blue: the till"]:::legend', 'subgraph F["the store keeps<br>every night"]', 'A["row"]', 'end');
  const items = text.things.filter(({ kind }) => kind === 'legend');
  const { places } = roomForNames(placesOf({ F: [0, 0, 300, 122], A: [15, 44, 100, 54] }, [{ x: 0, y: 122 + COLUMN_GAP, items }]), text.things, []);
  const by = headerOf(thingIn(text, 'F')) - 44;
  assert.deepEqual(places.legends, [{ x: 0, y: 122 + COLUMN_GAP + by, items }]);

});

test('a person across the border of a fence that grows goes with the border, or the fence would take it in', () => {
  const text = flowchartOf('subgraph F["the store keeps<br>every night"]', 'A["row"]', 'end', 'you["the cashier"]:::persona');
  const { places } = roomForNames(placesOf({ F: [0, 0, 300, 122], A: [15, 44, 100, 54], you: [150, 110, 120, 30] }), text.things, []);
  assert.equal(places.boxes.get('you').y - places.boxes.get('F').height, 110 - 122);
});

test('an arrow between two things that moved together keeps its bends along; one with an end that stood, or bent by the command, keeps them where they are', () => {
  const text = flowchartOf(...TWO_LINES, 'A --> B', 'A --> R', 'B --> A');
  const arrows = text.arrows.map((arrow) => ({ ...arrow, bends: [[230, 150]] }));
  const by = headerOf(thingIn(text, 'F')) - 44;
  const room = roomForNames(placesOf(COVERED), text.things, arrows, { bentNow: [arrows[2]] });
  assert.deepEqual(room.arrows.map(({ bends }) => bends), [[[230, 150 + by]], [[230, 150]], [[230, 150]]]);
  assert.ok(room.arrows[2] === arrows[2]);
});
