// A thing saved as a card that is a figure now, as every database drawn before holo had its figure, or a figure that is a card now: it keeps its place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apart, holds } from './drawings-for-tests.mjs';
import { drawnAgain, drawnBefore, drawnCrossings, flowchartOf, placedBefore, topDownFlowchartOf } from './placed-again-for-tests.mjs';
import { footprint } from './thing-room.mjs';
import { drawingOf } from './flowchart.mjs';
import { holo } from './holo.mjs';

const blankPage = () => holo({ says: 'one row', sources: ['db/schema.sql:42'], writtenIn: 'topic.holo.md' });

const thingNamed = (text, name) => text.things.find((thing) => thing.name === name);
const middleOf = ({ x, width }) => x + width / 2;

// That `name` stands in `places` as large as it is now, its middle and its top where `before` has them.
function assertStays(text, name, places, before, where) {
  const [was, now] = [before.boxes.get(name), places.boxes.get(name)];
  const { width, height } = footprint(thingNamed(text, name), was.width);
  assert.deepEqual([middleOf(now), now.y, now.width, now.height], [middleOf(was), was.y, width, height], where);
}

test('a card that becomes a database, or a database that becomes a card, stays with its middle where it was, whichever way its column goes, and is never new', () => {
  const [card, database] = ['D["the orders of the shop"]', 'D[("the orders of the shop")]'];
  for (const direction of ['TB', 'BT', 'LR', 'RL']) {
    for (const [was, now] of [[card, database], [database, card]]) {
      const [old, text] = [was, now].map((written) => flowchartOf(direction, 'A["the shop"]', written, 'B["the report"]', 'A --> D', 'D --> B'));
      const before = drawnBefore(old);
      const { places, news, moved } = drawnAgain(text, before);
      assert.deepEqual([news, moved], [[], []], `${direction}, ${now}`);
      assertStays(text, 'D', places, before, `${direction}, ${now}`);
    }
  }
});

test('what stands below a card that becomes a database comes down as much as it is taller, and its fence grows to hold it', () => {
  const block = (written) => topDownFlowchartOf('subgraph F["what stays"]', written, 'end', 'B["the report"]', 'F --> B');
  const [old, text] = [block('D["the orders of the shop"]'), block('D[("the orders of the shop")]')];
  const before = drawnBefore(old);
  const { places: { boxes } } = drawnAgain(text, before);
  const taller = boxes.get('D').height - before.boxes.get('D').height;
  assert.ok(taller > 0);
  assert.equal(boxes.get('B').y, before.boxes.get('B').y + taller);
  assert.ok(holds(boxes.get('F'), boxes.get('D')));
});

test('a document or a cloud saved as a card, before they were figures, stays with its middle where it was, and says it is taller for its figure, not for its words', () => {
  for (const shape of ['doc', 'cloud']) {
    const [old, text] = ['D["the orders"]', `D@{ shape: ${shape}, label: "the orders" }`].map((written) => topDownFlowchartOf('A["the shop"]', written, 'A --> D'));
    const before = drawnBefore(old);
    const { places, changes: { sizes, moved, news } } = drawingOf(text, before, {}, 'topic.svg', blankPage);
    assert.deepEqual([news, moved], [[], []], shape);
    assertStays(text, 'D', places, before, shape);
    assert.deepEqual(sizes, [{ name: 'D', larger: 'taller', size: places.boxes.get('D').height, fits: 'its figure and name fit' }], shape);
  }
});

test('a card that becomes a wider database stays, and what stood close beside it moves aside, in a column that goes down too', () => {
  const [old, text] = ['D["db"]', 'D[("db")]'].map((written) => topDownFlowchartOf('L["one row"]', written, 'R["one row"]'));
  const before = placedBefore(old, { L: { x: 0, y: 100, width: 112 }, D: { x: 116, y: 100, width: 52 }, R: { x: 172, y: 100, width: 112 } });
  const { places, news, moved } = drawnAgain(text, before);
  assert.deepEqual([news, moved], [[], []]);
  assertStays(text, 'D', places, before);
  for (const name of ['L', 'R']) assert.ok(apart(places.boxes.get(name), places.boxes.get('D')), name);
});

test('a card that becomes a database stays also when an arrow that passed below it now passes over it: a place somebody approved is not lost for that', () => {
  const [old, text] = ['D["the orders"]', 'D[("the orders")]'].map((written) => topDownFlowchartOf('X["one row"]', written, 'Y["one row"]', 'X --> Y', 'D --> X'));
  const before = placedBefore(old, { X: { x: 0, y: 200, width: 112 }, D: { x: 300, y: 100, width: 151 }, Y: { x: 700, y: 200, width: 112 } });
  const { places, news, moved } = drawnAgain(text, before);
  assert.deepEqual([news, moved], [[], []]);
  assertStays(text, 'D', places, before);
  assert.ok(drawnCrossings(text, places).some(({ from, to, over }) => from === 'X' && to === 'Y' && over.name === 'D'));
});
