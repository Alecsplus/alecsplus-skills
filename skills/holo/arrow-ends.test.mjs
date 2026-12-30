import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowEnds, arrowPaths } from './arrow-ends.mjs';
import { CARD_SHAPES } from './card-shapes.mjs';
import { drawnLine } from './drawn-line.mjs';
import { FIGURES } from './figures.mjs';
import { distanceToOutline } from './outlines-for-tests.mjs';
import { footprint } from './thing-room.mjs';
import { arrow } from './things-for-tests.mjs';

const card = (name) => ({ name, kind: 'card', text: name, parent: null, style: {} });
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

const fenceHolding = (name) => ({ name, kind: 'fence', text: 'the store', parent: null, style: {} });
const store = { x: 0, y: 0, width: 600, height: 400 };

test('an arrow from a thing to the fence that holds it leaves by the side of the thing that faces the border it reaches, and so does not pass over the thing', () => {
  const cashier = { name: 'A', kind: 'person', text: 'the cashier', parent: 'F', style: {} };
  const orders = { name: 'A', kind: 'figure', figure: FIGURES.database.strokes, text: 'the orders', parent: 'F', style: {} };
  for (const thing of [card('A'), cashier, orders]) {
    const { width, height } = footprint(thing, 100);
    for (const [side, x, y, axis, way, border] of [['left', 30, 170, 0, -1, store.x], ['right', 570 - width, 170, 0, 1, store.width],
      ['top', 250, 30, 1, -1, store.y], ['bottom', 250, 370 - height, 1, 1, store.height]]) {
      const [[start, end]] = arrowEnds([arrow('A', 'F')], [fenceHolding('F'), thing], new Map([['F', store], ['A', { x, y, width, height }]]));
      const middle = [x + width / 2, y + height / 2];
      assert.equal(end[axis], border, `${thing.kind} near the ${side}: it reaches the ${side} border, at ${end}`);
      assert.ok((start[axis] - middle[axis]) * way > 0, `${thing.kind} near the ${side}: it leaves at ${start}, on the other side of ${middle}`);
    }
  }
});

test('the arrows there and back between a fence and a thing it holds run side by side, also when its border nearest the thing is not on the way to its middle', () => {
  // Right of the name of the store, which would bar the top.
  const near = new Map([['F', store], ['A', { x: 200, y: 20, width: 100, height: 60 }]]);
  const [there, back] = arrowEnds([arrow('A', 'F'), arrow('F', 'A')], [fenceHolding('F'), card('A')], near);
  assert.deepEqual([there, back], [[[243, 20], [243, 0]], [[257, 0], [257, 20]]]);
});


// The store with a thing high in it, so its sides are, the nearest first: top, left, right, bottom; `wall` stands across the way to one of them.
const sink = { x: 250, y: 60, width: 100, height: 60 };
const walls = {
  top: { x: 100, y: 10, width: 400, height: 30 },
  left: { x: 40, y: 40, width: 60, height: 100 },
  right: { x: 500, y: 40, width: 60, height: 100 },
  bottom: { x: 100, y: 300, width: 400, height: 30 },
};
const barred = (sides, arrowsAsked, shape) => {
  const names = sides.map((side) => `wall ${side}`);
  return arrowEnds(arrowsAsked, [fenceHolding('F'), card('A'), ...names.map((name) => ({ ...card(name), parent: 'F', shape }))],
    new Map([['F', store], ['A', sink], ...sides.map((side) => [`wall ${side}`, walls[side]])]));
};

test('between a thing and the fence that holds it the arrow takes the nearest side of the fence it reaches passing over nothing, in either direction; the nearest side when none is free', () => {
  for (const [sides, start, end] of [
    [[], [300, 60], [300, 0]],
    [['top'], [250, 90], [0, 90]],
    [['top', 'left'], [350, 90], [600, 90]],
    [['top', 'left', 'right'], [300, 120], [300, 400]],
    [['top', 'left', 'right', 'bottom'], [300, 60], [300, 0]],
  ]) {
    assert.deepEqual(barred(sides, [arrow('A', 'F')]), [[start, end]], `barred: ${sides}`);
    assert.deepEqual(barred(sides, [arrow('F', 'A')]), [[end, start]], `barred, from the fence: ${sides}`);
  }
});

test('the name of the fence bars a side as a thing does; the nearest side, over the name, when no other is free', () => {
  // Nearest the top, which the name of the store stands on; then nearest the left, which is clear.
  const underName = { x: 40, y: 50, width: 100, height: 40 };
  const around = (walled) => arrowEnds([arrow('A', 'F')], [fenceHolding('F'), card('A'), ...walled.map((name) => ({ ...card(name), parent: 'F' }))],
    new Map([['F', store], ['A', underName], ['left', { x: 0, y: 40, width: 30, height: 60 }], ['right', walls.right], ['bottom', walls.bottom]]));
  assert.deepEqual(around([]), [[[40, 70], [0, 70]]]);
  assert.deepEqual(around(['left', 'right', 'bottom']), [[[90, 50], [90, 0]]]);
});

test('a side of the fence is free when the arrow passes only over the empty corner of a diamond, as the measure judges it', () => {
  const corner = { x: 296, y: 40, width: 200, height: 160 };
  const [[, end]] = arrowEnds([arrow('A', 'F')], [fenceHolding('F'), card('A'), { ...card('D'), parent: 'F', shape: 'diamond' }],
    new Map([['F', store], ['A', sink], ['D', corner]]));
  assert.deepEqual(end, [300, 0]);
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

test('an arrow to a card with a shape ends on the outline of the shape, from whichever side it comes, and not on the box around it', () => {
  for (const shape of ['diamond']) {
    const box = { x: 100, y: 100, width: 200, height: 100 };
    const things = [{ ...card('S'), shape }, card('A')];
    const outline = CARD_SHAPES[shape].outline(box.width, box.height).map(([x, y]) => [x + box.x, y + box.y]);
    for (const [name, at] of [['above', [150, -100]], ['right', [500, 100]], ['below', [150, 400]], ['left', [-200, 130]], ['corner', [400, 300]]]) {
      const around = new Map([['S', box], ['A', { x: at[0], y: at[1], width: 100, height: 60 }]]);
      const [[start], [, end]] = [arrowEnds([arrow('S', 'A')], things, around)[0], arrowEnds([arrow('A', 'S')], things, around)[0]];
      for (const point of [start, end]) assert.ok(distanceToOutline(outline, point) <= 1.5, `${shape}, from ${name}: ${point} is ${distanceToOutline(outline, point)} px from the outline`);
    }
  }
  const [[, end]] = arrowEnds([arrow('A', 'S')], [{ ...card('S'), shape: 'diamond' }, card('A')], new Map([['S', { x: 100, y: 100, width: 200, height: 100 }], ['A', { x: 500, y: -100, width: 100, height: 60 }]]));
  assert.ok(end[0] < 260 && end[1] > 110, `a diamond is reached at its slanting side, not at the side of its box: ${end}`);
});

/**
 * That `there` and `back`, the ends of two opposite arrows that are alike turned round, are never nearer along the lines the page draws
 * than at their ends, nor do they change side: `axis` is the one of the page that goes from one line to the other.
 */
function assertOpenApart(there, back, axis, where) {
  const reversed = [...drawnLine(back)].reverse();
  const apart = drawnLine(there).map((point, index) => reversed[index][axis] - point[axis]);
  assert.ok(apart.every((value) => value / apart[0] > 0.99), `${where}: ${apart[0]} px apart at the start, then ${apart.map(Math.round)}`);
}

test('two opposite arrows between the same two things stand at the same points whichever is written first, and open away from each other, in every direction and at every distance', () => {
  const things = ['Forno', 'Banco'].map(card);
  // By the side the second card stands on: where it is, `gap` px from the first, and the axis the two arrows are apart along.
  const sides = { below: [(gap) => [0, 60 + gap], 0], above: [(gap) => [0, -60 - gap], 0], right: [(gap) => [200 + gap, 0], 1], left: [(gap) => [-200 - gap, 0], 1] };
  for (const [side, [at, axis]] of Object.entries(sides)) {
    for (const gap of [60, 298, 900]) {
      const [x, y] = at(gap);
      const around = new Map([['Forno', { x: 0, y: 0, width: 200, height: 60 }], ['Banco', { x, y, width: 200, height: 60 }]]);
      const [there, back] = arrowEnds([arrow('Forno', 'Banco'), arrow('Banco', 'Forno')], things, around);
      assert.deepEqual(arrowEnds([arrow('Banco', 'Forno'), arrow('Forno', 'Banco')], things, around), [back, there], `${side}, ${gap} px`);
      assertOpenApart(there, back, axis, `${side}, ${gap} px`);
    }
  }
});

test('the same between a fence and a thing it holds', () => {
  const things = [fenceHolding('F'), card('A')];
  const around = new Map([['F', store], ['A', sink]]);
  const [there, back] = arrowEnds([arrow('F', 'A'), arrow('A', 'F')], things, around);
  assert.deepEqual(arrowEnds([arrow('A', 'F'), arrow('F', 'A')], things, around), [back, there]);
  assertOpenApart(there, back, 0, 'the fence and the thing');
});

test('arrows that go the same way between two things stand side by side in the order of the text, wherever one that goes the other way is written among them', () => {
  const things = ['A', 'B'].map(card);
  const [first, second, opposite] = [arrow('A', 'B', 'one'), arrow('A', 'B', 'two'), arrow('B', 'A')];
  const ends = arrowEnds([first, second, opposite], things, boxes);
  assert.ok(ends[0][0][0] > ends[1][0][0] && ends[1][0][0] > ends[2][0][0], JSON.stringify(ends));
  assert.deepEqual(arrowEnds([opposite, first, second], things, boxes), [ends[2], ends[0], ends[1]]);
});
