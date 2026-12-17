import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowEnds, arrowPaths } from './arrow-ends.mjs';
import { CARD_SHAPES } from './card-shapes.mjs';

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

test('a straight arrow passes only its start and its end', () => {
  const things = ['A', 'B', 'C'].map(card);
  const arrows = [arrow('A', 'B'), arrow('B', 'A'), arrow('A', 'C')];
  assert.deepEqual(arrowPaths(arrows, things, boxes), arrowEnds(arrows, things, boxes));
});

const bent = (from, to, bends) => ({ ...arrow(from, to), bends });

test('an arrow with bends runs from the border of one thing, toward its first bend, through every bend, to the border of the other, seen from its last bend', () => {
  assert.deepEqual(arrowPaths([bent('A', 'B', [[300, 110]])], ['A', 'B'].map(card), boxes), [[[175, 60], [300, 110], [175, 160]]]);
  const [[start, , , end]] = arrowPaths([bent('A', 'B', [[300, 30], [300, 190]])], ['A', 'B'].map(card), boxes);
  assert.deepEqual([start, end], [[200, 30], [200, 190]]);
});


test('an arrow with bends does not take a place beside the straight arrows between the same two things, which stay as they would without it', () => {
  const things = ['A', 'B'].map(card);
  const [, straight] = arrowEnds([bent('A', 'B', [[300, 110]]), arrow('B', 'A')], things, boxes);
  assert.deepEqual(straight, arrowEnds([arrow('B', 'A')], things, boxes)[0]);
});

const distanceToOutline = (outline, [x, y]) => Math.min(...outline.slice(1).map(([toX, toY], index) => {
  const [fromX, fromY] = outline[index];
  const [dx, dy] = [toX - fromX, toY - fromY];
  const along = Math.max(0, Math.min(1, ((x - fromX) * dx + (y - fromY) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (fromX + along * dx), y - (fromY + along * dy));
}));

test('an arrow to a card with a shape ends on the outline of the shape, from whichever side it comes, and not on the box around it', () => {
  for (const shape of ['diamond', 'cylinder', 'document', 'cloud']) {
    const box = { x: 100, y: 100, width: 200, height: 100 };
    const things = [{ ...card('S'), shape }, card('A')];
    const outline = CARD_SHAPES[shape].outline(box.width, box.height).map(([x, y]) => [x + box.x, y + box.y]);
    for (const [name, at] of [['above', [150, -100]], ['right', [500, 100]], ['below', [150, 400]], ['left', [-200, 130]], ['corner', [400, 300]]]) {
      const around = new Map([['S', box], ['A', { x: at[0], y: at[1], width: 100, height: 60 }]]);
      const [[start], [, end]] = [arrowEnds([arrow('S', 'A')], things, around)[0], arrowEnds([arrow('A', 'S')], things, around)[0]];
      for (const point of [start, end]) assert.ok(distanceToOutline(outline, point) <= 1.5, `${shape}, from ${name}: ${point} is ${distanceToOutline(outline, point)} px from the outline`);
    }
  }
  const [[, end]] = arrowEnds([arrow('A', 'S')], [{ ...card('S'), shape: 'diamond' }, card('A')], new Map([['S', { x: 100, y: 100, width: 200, height: 100 }], ['A', { x: 500, y: 100, width: 100, height: 60 }]]));
  assert.ok(end[0] < 295, `a diamond is reached at its slanting side, not at the side of its box: ${end}`);
});
