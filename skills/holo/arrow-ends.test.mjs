import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowEnds, arrowPaths, arrowStrokes } from './arrow-ends.mjs';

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

test('the strokes of a straight arrow are the one line from its start to its end', () => {
  const things = ['A', 'B', 'C'].map(card);
  const arrows = [arrow('A', 'B'), arrow('B', 'A'), arrow('A', 'C')];
  assert.deepEqual(arrowStrokes(arrows, things, boxes), arrowEnds(arrows, things, boxes).map((ends) => [ends]));
});

const bent = (from, to, bends) => ({ ...arrow(from, to), bends });

test('an arrow with bends runs from the border of one thing, toward its first bend, through every bend, to the border of the other, seen from its last bend', () => {
  assert.deepEqual(arrowPaths([bent('A', 'B', [[300, 110]])], ['A', 'B'].map(card), boxes), [[[175, 60], [300, 110], [175, 160]]]);
  const [[start, , , end]] = arrowPaths([bent('A', 'B', [[300, 30], [300, 190]])], ['A', 'B'].map(card), boxes);
  assert.deepEqual([start, end], [[200, 30], [200, 190]]);
});

test('an arrow with bends is drawn as one line for each stretch between its points, in the order of its path', () => {
  assert.deepEqual(arrowStrokes([bent('A', 'B', [[300, 110]])], ['A', 'B'].map(card), boxes), [[[[175, 60], [300, 110]], [[300, 110], [175, 160]]]]);
});

test('an arrow with bends does not take a place beside the straight arrows between the same two things, which stay as they would without it', () => {
  const things = ['A', 'B'].map(card);
  const [, straight] = arrowEnds([bent('A', 'B', [[300, 110]]), arrow('B', 'A')], things, boxes);
  assert.deepEqual(straight, arrowEnds([arrow('B', 'A')], things, boxes)[0]);
});
