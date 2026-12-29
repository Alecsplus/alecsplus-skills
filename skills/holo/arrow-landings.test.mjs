import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holo } from './holo.mjs';
import { named } from './things-for-tests.mjs';
import { says, sources, assertRefused, assertNotRefused, joins } from './drawn-by-hand-for-tests.mjs';

test('an arrow whose end lands on no element is refused, naming the arrow and the end', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 300, 'MySQL row', { thing: named('A') });
  page.arrows([{ from: [300, 30], to: [600, 30], label: 'becomes', joins: { ...joins, label: 'becomes' } }]);
  assertRefused(page, /arrow from "A" to "B" labelled "becomes": its end \(600, 30\) lands on no element/);
});

test('an arrow that ends on a legend sample is refused', () => {
  const page = holo({ says, sources });
  page.card(300, 0, 200, 'MySQL row', { thing: named('A') });
  page.legend(0, 0, [{ color: '#5e2a4b', text: 'plum: the store' }]);
  page.arrows([{ from: [300, 20], to: [30, 10], joins }]);
  assertRefused(page, /its end \(30, 10\) lands on no element/);
});

test('an arrow end 12 px from an element lands on it; 13 px does not', () => {
  const near = holo({ says, sources });
  near.card(0, 0, 300, 'MySQL row', { thing: named('A') });
  near.arrows([{ from: [150, 30], to: [312, 30], joins }]);
  assertNotRefused(near);
  const far = holo({ says, sources });
  far.card(0, 0, 300, 'MySQL row', { thing: named('A') });
  far.arrows([{ from: [150, 30], to: [313, 30], joins }]);
  assertRefused(far, /its end \(313, 30\) lands on no element/);
});

test('an arrow end 12 px from the burst of Claude lands on it, from any side; 13 px does not', () => {
  const near = holo({ says, sources });
  near.claude(200, 300, 'Claude', { thing: named('B') });
  near.card(400, 100, 100, 'tu', { thing: named('A') });
  near.arrows([{ from: [450, 140], to: [238, 300], joins }]);
  near.arrows([{ from: [450, 140], to: [200, 262], joins }]);
  assertNotRefused(near);
  const far = holo({ says, sources });
  far.claude(200, 300, 'Claude', { thing: named('B') });
  far.card(400, 100, 100, 'tu', { thing: named('A') });
  far.arrows([{ from: [450, 140], to: [239, 300], joins }]);
  assertRefused(far, /its end \(239, 300\) lands on no element/);
});

test('inside a fence an arrow lands on its border, not on its empty interior', () => {
  const border = holo({ says, sources });
  border.fence(0, 0, 800, 600, 'the store keeps', { thing: named('B') });
  border.card(100, 100, 200, 'MySQL row', { thing: named('A', 'B') });
  border.arrows([{ from: [200, 154], to: [200, 600], joins }]);
  assertNotRefused(border);
  const interior = holo({ says, sources });
  interior.fence(0, 0, 800, 600, 'the store keeps', { thing: named('B') });
  interior.arrows([{ from: [120, 60], to: [500, 400], joins }]);
  assertRefused(interior, /its start \(120, 60\) lands on no element[\s\S]*its end \(500, 400\) lands on no element/);
});

test('an arrow end on the end of a line or of another arrow lands on no element', () => {
  const onLine = holo({ says, sources });
  onLine.card(0, 0, 200, 'MySQL row', { thing: named('A') });
  onLine.line([200, 20], [260, 20]);
  onLine.card(400, 0, 200, 'shop document', { thing: named('B') });
  onLine.arrows([{ from: [260, 20], to: [400, 20], joins }]);
  assertRefused(onLine, /its start \(260, 20\) lands on no element/);
  const onArrow = holo({ says, sources });
  onArrow.card(0, 0, 200, 'MySQL row', { thing: named('A') });
  onArrow.card(400, 180, 200, 'shop document', { thing: named('B') });
  onArrow.arrows([{ from: [100, 54], to: [260, 200], joins }, { from: [260, 200], to: [400, 200], joins }]);
  assertRefused(onArrow, /its end \(260, 200\) lands on no element[\s\S]*its start \(260, 200\) lands on no element/);
});

test('an arrow landing on nothing is refused as before on a page that has bars and traces, which no arrow lands on', () => {
  const page = holo({ says, sources });
  page.bar(0, 0, 70, 100, { name: 'oct' });
  page.trace([[0, 100], [100, 40]], { name: 'line' });
  page.arrows([{ from: [10, 50], to: [300, 300], joins }]);
  assertRefused(page, /arrow from "A" to "B": its start \(10, 50\) lands on no element/);
});

test('an arrow lands on a lifeline anywhere along it, and on nothing beside it or below its end', () => {
  const page = (to) => {
    const sheet = holo({ says, sources });
    sheet.lifeline(100, 50, 400, { name: 'A' });
    sheet.lifeline(300, 50, 400, { name: 'B' });
    sheet.arrows([{ from: [100, 200], to, end: 'triangle', joins }]);
    return sheet;
  };
  assertNotRefused(page([300, 200]));
  assertNotRefused(page([300, 380]));
  assertRefused(page([340, 200]), /its end \(340, 200\) lands on no element/);
  assertRefused(page([300, 430]), /its end \(300, 430\) lands on no element/);
});

test('an arrow does not land on a text or a dot no thing owns', () => {
  const page = holo({ says, sources });
  page.text(100, 0, 'a title');
  page.dot(400, 10, { name: 'a moment' });
  page.arrows([{ from: [110, 10], to: [400, 10], joins }]);
  assertRefused(page, /its start \(110, 10\) lands on no element[\s\S]*its end \(400, 10\) lands on no element/);
});

test('a dot is drawn filled and centred where it is put, and an arrow lands on it and on nothing beside it', () => {
  const page = (to) => {
    const sheet = holo({ says, sources });
    sheet.dot(100, 80, { name: 'start', thing: named('A') });
    sheet.dot(300, 80, { name: 'end', thing: named('B') });
    sheet.arrows([{ from: [100, 80], to, end: 'triangle', joins }]);
    return sheet;
  };
  const alone = holo({ says, sources });
  alone.dot(100, 80, { name: 'start' });
  const [dot] = alone.drawingFor('topic.excalidraw').elements.filter(({ type }) => type === 'ellipse');
  assert.deepEqual([dot.x + dot.width / 2, dot.y + dot.height / 2, dot.backgroundColor === dot.strokeColor, dot.backgroundColor !== 'transparent'], [100, 80, true, true]);
  assertNotRefused(page([300, 86]));
  assertRefused(page([300, 200]), /its end \(300, 200\) lands on no element/);
});

test('a bullseye is a filled dot inside a ring, both centred where it is put, and an arrow lands on its ring and on nothing beside it', () => {
  const page = (to) => {
    const sheet = holo({ says, sources });
    sheet.dot(100, 80, { name: 'start', thing: named('A') });
    sheet.bullseye(300, 80, { name: 'end', thing: named('B') });
    sheet.arrows([{ from: [100, 80], to, joins }]);
    return sheet;
  };
  const alone = holo({ says, sources });
  alone.bullseye(100, 80, { name: 'end', thing: named('B') });
  const [ring, dot] = alone.drawingFor('topic.excalidraw').elements.filter(({ type }) => type === 'ellipse');
  const centreOf = ({ x, y, width, height }) => [x + width / 2, y + height / 2];
  assert.deepEqual([...centreOf(ring), ...centreOf(dot)], [100, 80, 100, 80]);
  assert.deepEqual([ring.backgroundColor, ring.width > dot.width, dot.backgroundColor === dot.strokeColor], ['transparent', true, true]);
  assertNotRefused(page([290, 80]));
  assertRefused(page([300, 200]), /its end \(300, 200\) lands on no element/);
});
