import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGURES } from './figures.mjs';
import { holo } from './holo.mjs';
import { named } from './things-for-tests.mjs';
import { says, sources, assertRefused, assertNotRefused, arrowBetweenAAndB, labelOn } from './drawn-by-hand-for-tests.mjs';

test('an arrow that passes over a thing that is neither its start nor its end is refused, naming the arrow and the thing', () => {
  const things = {
    card: (page, x, y) => page.card(x, y, 100, 'in the way', { thing: named('C') }),
    slot: (page, x, y) => page.slot(x, y, 100, 40, 'in the way', { thing: named('C') }),
    segment: (page, x, y) => page.segment(x, y, 100, 14, { thing: named('C') }),
    person: (page, x, y) => page.person(x + 40, y, 'in the way', { thing: named('C') }),
    claude: (page, x, y) => page.claude(x + 60, y + 60, 'in the way', { thing: named('C') }),
    text: (page, x, y) => page.text(x, y, 'in the way', { thing: named('C') }),
  };
  Object.entries(things).forEach(([kind, put]) => {
    const page = holo({ says, sources });
    arrowBetweenAAndB(page, { label: 'becomes' });
    put(page, 60, 140);
    assertRefused(page, new RegExp(`- arrow from "A" to "B" labelled "becomes" passes over ${kind} "C"`));
  });
});

test('an arrow that passes beside the things, or over its own start and end, or over what stands inside a fence it joins, is not refused', () => {
  const beside = holo({ says, sources });
  arrowBetweenAAndB(beside);
  beside.card(260, 140, 100, 'beside', { thing: named('C') });
  assertNotRefused(beside);
  const inside = holo({ says, sources });
  inside.fence(0, 0, 300, 200, 'the store', { thing: named('store') });
  inside.card(40, 60, 200, 'in the store', { thing: named('X', 'store') });
  inside.card(0, 300, 200, 'one document', { thing: named('B') });
  inside.arrows([{ from: [150, 0], to: [100, 300], joins: { from: 'store', to: 'B' } }]);
  assertNotRefused(inside);
});

test('an arrow with bends is refused for a thing any of its stretches passes over', () => {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, { bends: [[400, 70], [400, 250]] });
  page.card(300, 140, 200, 'in the way', { thing: named('C') });
  assertRefused(page, /- arrow from "A" to "B" passes over card "C"/);
  const clear = holo({ says, sources });
  arrowBetweenAAndB(clear, { bends: [[400, 70], [400, 250]] });
  clear.card(0, 140, 200, 'between', { thing: named('C') });
  assertNotRefused(clear);
});

test('the page gives what its arrows pass over, once for two arrows between the same things, and a drawing that has seen it is not refused for it', () => {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, { label: 'becomes' });
  page.arrows([{ from: [110, 54], to: [110, 300], joins: { from: 'A', to: 'B', label: 'is copied to' } }]);
  page.card(40, 140, 140, 'in the way', { thing: named('C') });
  assert.deepEqual(page.crossings(), [{ from: 'A', to: 'B', over: { kind: 'thing', name: 'C' } }, { from: 'A', to: 'B', label: 'becomes', over: { kind: 'thing', name: 'C' } }]);
  assert.ok(page.drawingFor('topic.excalidraw', page.crossings()).elements.length > 0);
});

test('the page gives arrow by arrow what those between the same things pass over, once for each whatever boxes the thing has, and refuses the one whoever draws has not been told of', () => {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page);
  page.arrows([{ from: [110, 54], to: [110, 300], joins: { from: 'A', to: 'B' } }]);
  // A figure has its name under its strokes: an arrow going down passes over both of its boxes.
  page.figure(80, 120, FIGURES.database.strokes, 'in the way of both', { thing: named('C') });
  const over = { kind: 'thing', name: 'C' };
  const [first, second] = [1, 2].map((nth) => ({ from: 'A', to: 'B', which: { label: undefined, nth }, over }));
  assert.deepEqual(page.crossingsByArrow(), [first, second]);
  assert.throws(() => page.drawingFor('topic.excalidraw', [first]), (error) => error.message.endsWith('not the check:\n- arrow from "A" to "B" nth=2 passes over figure "C"'));
  assert.doesNotThrow(() => page.drawingFor('topic.excalidraw', [first, second]));
  assert.doesNotThrow(() => page.drawingFor('topic.excalidraw', [{ from: 'A', to: 'B', over }]));
});

test('the label of an arrow across the border of a fence is given by the page, by its words and its arrow, and is not refused', () => {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, { label: 'becomes' });
  const { x } = labelOn(page, 'becomes');
  page.fence(x + 10, 100, 400, 160, 'the store keeps', { thing: named('F') });
  assert.deepEqual(page.crossings(), [{ from: 'A', to: 'B', label: 'becomes', over: { kind: 'border', fence: 'F' } }]);
  assertNotRefused(page);
});

test('an arrow of a text that passes over the name of a fence is given by the page, with where that name is written, and is not refused', () => {
  const page = holo({ says, sources });
  page.fence(0, 100, 400, 160, 'the store keeps', { thing: named('F') });
  page.card(500, 100, 100, 'cache', { thing: named('C') });
  page.card(-200, 100, 100, 'log', { thing: named('D') });
  // Through a bend on its straight line, so that it is drawn straight, across the name of the fence.
  page.arrows([{ from: [500, 120], to: [-100, 120], bends: [[200, 120]], joins: { from: 'C', to: 'D' } }]);
  const { x, y, width, height } = labelOn(page, 'the store keeps');
  assert.deepEqual(page.crossings(), [{ from: 'C', to: 'D', over: { kind: 'fence name', fence: 'F', box: { x, y, width, height } } }]);
  assertNotRefused(page);
});

test('an arrow of a text that passes over the label of another is given by the page, by the arrow that label belongs to, and is not refused', () => {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, { label: 'becomes' });
  page.card(400, 160, 100, 'cache', { thing: named('C') });
  page.card(-150, 160, 100, 'log', { thing: named('D') });
  // Through a bend on its straight line, so that it is drawn straight, across the label beside the arrow from A to B.
  page.arrows([{ from: [400, 177], to: [-50, 177], bends: [[175, 177]], joins: { from: 'C', to: 'D' } }]);
  const { x, y, width, height } = labelOn(page, 'becomes');
  assert.deepEqual(page.crossings(), [{ from: 'C', to: 'D', over: { kind: 'label', from: 'A', to: 'B', label: 'becomes', box: { x, y, width, height } } }]);
  assertNotRefused(page);
});

test('an arrow of a text that passes over the start or the end of the text, drawn as a dot or a bullseye, and does not join it is refused, naming it as the text does; one it joins is not', () => {
  const over = (mark) => {
    const sheet = holo({ says, sources });
    arrowBetweenAAndB(sheet);
    // Where the line drawn by hand from A to B passes: it bows out from the straight one.
    sheet[mark](112, 177, { name: 'S', thing: named('S') });
    return sheet;
  };
  assertRefused(over('dot'), /- arrow from "A" to "B" passes over start "S"/);
  assertRefused(over('bullseye'), /- arrow from "A" to "B" passes over end "S"/);
  const joined = holo({ says, sources });
  joined.dot(100, 20, { name: 'S', thing: named('S') });
  joined.card(0, 300, 200, 'one document', { thing: named('B') });
  joined.arrows([{ from: [100, 20], to: [100, 300], joins: { from: 'S', to: 'B' } }]);
  assertNotRefused(joined);
});
