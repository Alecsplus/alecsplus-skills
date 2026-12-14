import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowEnds, arrowStrokes } from './arrow-ends.mjs';

const card = (name) => ({ name, kind: 'card', text: name, parent: null, style: {} });
const arrow = (from, to, label) => ({ from, to, dotted: false, label });
const boxes = new Map([['A', { x: 0, y: 0, width: 200, height: 60 }], ['B', { x: 0, y: 160, width: 200, height: 60 }], ['C', { x: 400, y: 0, width: 100, height: 60 }]]);

test('an arrow goes straight from the border of one thing to the border of the other', () => {
  assert.deepEqual(arrowEnds([arrow('A', 'B'), arrow('A', 'C')], ['A', 'B', 'C'].map(card), boxes), [[[100, 60], [100, 160]], [[200, 30], [400, 30]]]);
});

test('two arrows between the same two things, also in opposite directions, run side by side, a label apart if they carry one', () => {
  assert.deepEqual(arrowEnds([arrow('A', 'B'), arrow('B', 'A')], ['A', 'B'].map(card), boxes), [[[107, 60], [107, 160]], [[93, 160], [93, 60]]]);
  const [[start], [end]] = arrowEnds([arrow('A', 'C', 'reads'), arrow('C', 'A')], ['A', 'C'].map(card), boxes);
  assert.equal(Math.abs(start[1] - end[1]), 14 + 17.5 + 0.5, 'apart by the spacing and the height of the label, in whole pixels');
});

test('an arrow from a person leaves from the part nearest where it goes: its caption, if the arrow goes that way', () => {
  const things = [{ name: 'you', kind: 'person', text: 'the cashier', parent: null, style: {} }, card('C')];
  const [[start]] = arrowEnds([arrow('you', 'C')], things, new Map([['you', { x: 0, y: 0, width: 150, height: 46 }], ['C', boxes.get('C')]]));
  assert.ok(start[0] > 100, `leaves from the caption on the right of the figure: ${start}`);
});

test('an arrow from a fence to a thing it holds leaves from the border of the fence nearest that thing', () => {
  const things = [{ name: 'F', kind: 'fence', text: 'the store', parent: null, style: {} }, card('A')];
  const [[start, end]] = arrowEnds([arrow('F', 'A')], things, new Map([['F', { x: -50, y: -80, width: 300, height: 400 }], ['A', boxes.get('A')]]));
  assert.deepEqual([start, end], [[100, -80], [100, 0]]);
});

test('the strokes of an arrow are the lines it is drawn as: today one, from its start to its end', () => {
  const things = ['A', 'B', 'C'].map(card);
  const arrows = [arrow('A', 'B'), arrow('B', 'A'), arrow('A', 'C')];
  assert.deepEqual(arrowStrokes(arrows, things, boxes), arrowEnds(arrows, things, boxes).map((ends) => [ends]));
});
