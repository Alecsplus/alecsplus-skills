import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrowOnPage, drawnLine } from './drawn-line.mjs';
import { fencesAround } from './fences.mjs';
import { covers, coversWritten, crosses, crossingsAmong, distanceToClear, overlaps, passingOver, strokesOf } from './strokes.mjs';

const box = { x: 100, y: 100, width: 100, height: 50 };

test('an arrow is one line for each stretch between its points', () => {
  assert.deepEqual(strokesOf([[0, 0], [10, 0], [10, 20]]), [[[0, 0], [10, 0]], [[10, 0], [10, 20]]]);
  assert.deepEqual(strokesOf([[0, 0], [5, 5]]), [[[0, 0], [5, 5]]]);
});

test('a line crosses a box only through its inside: along the border, short of it or past it is not crossing', () => {
  assert.equal(crosses(box, [[0, 125], [300, 125]]), true);
  assert.equal(crosses(box, [[150, 0], [150, 300]]), true);
  assert.equal(crosses(box, [[0, 100], [300, 100]]), false);
  assert.equal(crosses(box, [[0, 125], [90, 125]]), false);
  assert.equal(crosses(box, [[210, 125], [300, 125]]), false);
});

// A box judged by the outline drawn in it, here a diamond with sharp corners; the first point comes again at the end, as `CARD_SHAPES` gives it.
const diamondIn = ({ x, y, width, height }) => ({
  x, y, width, height, outline: [[x + width / 2, y], [x + width, y + height / 2], [x + width / 2, y + height], [x, y + height / 2], [x + width / 2, y]],
});

test('a box with an outline is crossed only by a line through the inside of the outline: over a corner the outline leaves empty, or along its side, is not crossing', () => {
  const diamond = diamondIn(box);
  assert.equal(crosses(diamond, [[0, 125], [300, 125]]), true);
  assert.equal(crosses(diamond, [[150, 120], [150, 121]]), true, 'a line wholly inside it');
  assert.equal(crosses(diamond, [[100, 110], [115, 100]]), false);
  assert.equal(crosses(box, [[100, 110], [115, 100]]), true, 'the same line crosses the plain box');
  assert.equal(crosses(diamond, [[100, 125], [150, 100]]), false);
  assert.equal(crosses(diamond, [[120, 125], [120, 125]]), true, 'a line of no length inside it');
});

test('a box with an outline overlaps another only where the outline does: a box in its empty corner, or two outlines whose boxes alone meet, do not overlap', () => {
  const diamond = diamondIn(box);
  const inCorner = { x: 100, y: 100, width: 20, height: 10 };
  assert.deepEqual([overlaps(diamond, inCorner), overlaps(inCorner, diamond), overlaps(box, inCorner)], [false, false, true]);
  assert.deepEqual([overlaps(diamond, { ...inCorner, width: 40 }), overlaps({ ...inCorner, width: 40 }, diamond)], [true, true]);
  assert.equal(overlaps(diamond, { x: 140, y: 120, width: 5, height: 5 }), true, 'a box wholly inside it');
  assert.equal(overlaps(diamond, diamondIn({ ...box, x: 160, y: 130 })), false);
  assert.equal(overlaps(diamond, diamondIn({ ...box, x: 130, y: 110 })), true);
});

test('a box moved along a way clears a line where the last of its straight lines leaves its inside, behind it when the line is behind; never, if none meets it', () => {
  const box = { x: 0, y: 0, width: 20, height: 10 };
  assert.equal(distanceToClear([[-50, 5], [50, 5]], box, [0, -1]), 5);
  assert.equal(distanceToClear([[-50, 5], [50, 5]], box, [0, 1]), 5);
  assert.equal(distanceToClear([[-50, 5], [10, 5], [10, -30]], box, [0, -1]), 40);
  assert.equal(distanceToClear([[-50, 5], [0, 5], [0, -30]], box, [0, -1]), -Infinity);
  assert.equal(distanceToClear([[25, 5], [40, 30]], box, [1, 0]), 28);
  assert.ok(Math.abs(distanceToClear([[0, 20], [20, 0]], box, [Math.SQRT1_2, Math.SQRT1_2]) - 10 * Math.SQRT2) < 1e-9);
  assert.equal(distanceToClear([[-50, -20], [50, -20]], box, [0, 1]), -20);
  assert.equal(distanceToClear([[-50, 20], [50, 20]], box, [1, 0]), -Infinity);
});

test('an arrow passes over the things it does not join; a fence, the two things it joins and what stands in a fence it joins are not passed over', () => {
  const at = (x) => ({ x, y: 0, width: 50, height: 50 });
  const things = [
    { name: 'A', kind: 'card', fence: null, box: at(0) },
    { name: 'K', kind: 'card', fence: null, box: at(100) },
    { name: 'F', kind: 'fence', fence: null, box: { x: 180, y: -20, width: 260, height: 90 } },
    { name: 'G', kind: 'fence', fence: 'F', box: { x: 190, y: -10, width: 120, height: 70 } },
    { name: 'P', kind: 'person', fence: 'G', box: at(200) },
    { name: 'B', kind: 'card', fence: 'F', box: at(350) },
  ];
  const across = { from: 'A', to: 'B', line: drawnLine([[25, 25], [375, 25]]) };
  const intoFence = { from: 'A', to: 'F', line: drawnLine([[25, 25], [375, 25]]) };
  const over = (crossings) => crossings.map(({ arrow, over: { name } }) => `${arrow.from}-${arrow.to} over ${name}`);
  assert.deepEqual(over(crossingsAmong(things, [across, intoFence])), ['A-B over K', 'A-B over P', 'A-F over K']);
  // Between a thing and a fence that holds it the line runs inside the fence, among what else stands there.
  const toItsFence = { from: 'B', to: 'F', line: drawnLine([[375, 25], [180, 25]]) };
  const fromItsFence = { from: 'F', to: 'B', line: drawnLine([[180, 25], [375, 25]]) };
  const fenceInFence = { from: 'G', to: 'F', line: drawnLine([[220, 25], [430, 25]]) };
  assert.deepEqual(over(crossingsAmong(things, [toItsFence, fromItsFence, fenceInFence])), ['B-F over P', 'F-B over P', 'G-F over B']);
});

test('an arrow with bends that comes back over one of the two things it joins passes over it; leaving the one and reaching the other it does not', () => {
  const things = [['A', 0], ['B', 300]].map(([name, x]) => ({ name, kind: 'card', fence: null, box: { x, y: 0, width: 100, height: 50 } }));
  const joining = (from, to, path) => ({ from, to, ...arrowOnPage(path) });
  const clean = joining('A', 'B', [[50, 50], [50, 100], [350, 100], [350, 50]]);
  // Out of the bottom of A, round its left, and across it to B; then the same way walked from B.
  const round = [[50, 50], [50, 100], [-60, 100], [-60, 25], [300, 25]];
  const said = crossingsAmong(things, [clean, joining('A', 'B', round), joining('B', 'A', [...round].reverse())])
    .map(({ arrow, over: { name } }) => `${arrow.from}-${arrow.to} over ${name}`);
  assert.deepEqual(said, ['A-B over A', 'B-A over A']);
});

test('an arrow with bends to a fence, or from it, passes over what stands in the fence wherever its line does, on its first stretch and its last too', () => {
  const things = [
    { name: 'A', kind: 'card', fence: null, box: { x: 0, y: 0, width: 50, height: 50 } },
    { name: 'F', kind: 'fence', fence: null, box: { x: 100, y: -50, width: 300, height: 150 } },
    { name: 'G', kind: 'fence', fence: 'F', box: { x: 110, y: -10, width: 100, height: 70 } },
    { name: 'B', kind: 'card', fence: 'G', box: { x: 130, y: 0, width: 50, height: 50 } },
    { name: 'C', kind: 'card', fence: 'F', box: { x: 250, y: 0, width: 50, height: 50 } },
  ];
  const joining = (from, to, path) => ({ from, to, ...arrowOnPage(path) });
  // From A across B to a bend, then across C to the far side of F; the last goes round F and lands on that side.
  const through = [[50, 25], [215, 25], [400, 25]];
  const around = [[25, 50], [25, 200], [500, 200], [500, 25], [400, 25]];
  const said = crossingsAmong(things, [joining('A', 'F', through), joining('F', 'A', [...through].reverse()), joining('A', 'F', around)])
    .map(({ arrow, over: { name } }) => `${arrow.from}-${arrow.to} over ${name}`);
  assert.deepEqual(said, ['A-F over B', 'A-F over C', 'F-A over B', 'F-A over C']);
});

test('an arrow passes over the start and the end of a text, the things the text calls start and end, when it does not join them', () => {
  const things = [
    { name: 'A', kind: 'card', fence: null, box: { x: 0, y: 0, width: 50, height: 50 } },
    { name: 'S', kind: 'start', fence: null, box: { x: 100, y: 0, width: 14, height: 50 } },
    { name: 'E', kind: 'end', fence: null, box: { x: 200, y: 0, width: 14, height: 50 } },
    { name: 'B', kind: 'card', fence: null, box: { x: 300, y: 0, width: 50, height: 50 } },
  ];
  const across = { from: 'A', to: 'B', line: drawnLine([[25, 25], [325, 25]]) };
  assert.deepEqual(crossingsAmong(things, [across]).map(({ over: { name } }) => name), ['S', 'E']);
});

test('what an arrow passes over is judged on the arc the page draws, not on the straight line between its ends', () => {
  const things = [
    { name: 'A', kind: 'card', fence: null, box: { x: -50, y: 75, width: 50, height: 50 } },
    { name: 'B', kind: 'card', fence: null, box: { x: 800, y: 75, width: 50, height: 50 } },
    { name: 'K', kind: 'card', fence: null, box: { x: 350, y: 40, width: 100, height: 50 } },
    { name: 'L', kind: 'card', fence: null, box: { x: 300, y: 92, width: 200, height: 60 } },
  ];
  const long = { from: 'A', to: 'B', line: drawnLine([[0, 100], [800, 100]]) };
  const over = crossingsAmong(things, [long]).map(({ over: { name } }) => name);
  assert.deepEqual(over, ['K']);
});

test('the line of an arrow passes over a label, its own too; a label over the label of an arrow before it is said', () => {
  const at = (x, y) => ({ x, y, width: 50, height: 50 });
  const things = [['A', at(0, 0)], ['B', at(350, 0)], ['C', at(175, -250)], ['D', at(175, 200)]]
    .map(([name, box]) => ({ name, kind: 'card', fence: null, box }));
  // Each through a bend on its straight line, so that it is drawn straight.
  const across = { from: 'A', to: 'B', line: drawnLine([[25, 25], [200, 25], [375, 25]]), labelBox: { x: 150, y: 15, width: 60, height: 20 } };
  const down = { from: 'C', to: 'D', line: drawnLine([[200, -200], [200, 0], [200, 200]]), labelBox: { x: 160, y: 20, width: 60, height: 20 } };
  const named = ({ from, to }) => `${from}-${to}`;
  const said = crossingsAmong(things, [across, down])
    .map(({ arrow, part, over }) => `${named(arrow)} ${part} over ${over.kind === 'label' ? `label ${named(over.arrow)}` : over.name}`);
  assert.deepEqual(said, ['A-B line over label A-B', 'A-B line over label C-D', 'C-D line over label A-B', 'C-D line over label C-D', 'C-D label over label A-B']);
});

test('a box is covered by what an arrow may not pass over, the boxes of labels and the lines drawn; not by a fence, nor by what only touches it', () => {
  const around = {
    things: [{ kind: 'card', box }, { kind: 'fence', box: { x: 0, y: 0, width: 600, height: 600 } }],
    labels: [{ x: 300, y: 300, width: 60, height: 20 }],
    passing: [passingOver([[500, 0], [500, 300], [500, 600]])],
  };
  assert.equal(covers({ x: 150, y: 140, width: 60, height: 20 }, around), true);
  assert.equal(covers({ x: 330, y: 310, width: 60, height: 20 }, around), true);
  assert.equal(covers({ x: 480, y: 100, width: 60, height: 20 }, around), true);
  assert.equal(covers({ x: 200, y: 200, width: 60, height: 20 }, around), false);
  assert.equal(covers({ x: 200, y: 100, width: 60, height: 20 }, around), false);
});

test('a box across the border of a fence is covered; one wholly inside it, or wholly outside touching it, is not', () => {
  const around = { things: [{ kind: 'fence', box: { x: 0, y: 0, width: 300, height: 200 } }], labels: [], passing: [] };
  assert.equal(covers({ x: 280, y: 100, width: 60, height: 20 }, around), true);
  assert.equal(covers({ x: 100, y: -10, width: 60, height: 20 }, around), true);
  assert.equal(covers({ x: 100, y: 100, width: 60, height: 20 }, around), false);
  assert.equal(covers({ x: 300, y: 100, width: 60, height: 20 }, around), false);
});

test('a box is covered by what is written when it overlaps a thing, a label or the name of a fence; not by a line over it, nor by the border of a fence across it', () => {
  const around = {
    things: [{ kind: 'card', box }, { kind: 'fence', box: { x: 400, y: 0, width: 300, height: 200 }, nameBox: { x: 410, y: 10, width: 80, height: 20 } }],
    labels: [{ x: 300, y: 300, width: 60, height: 20 }],
  };
  assert.equal(coversWritten({ x: 150, y: 140, width: 60, height: 20 }, around), true);
  assert.equal(coversWritten({ x: 330, y: 310, width: 60, height: 20 }, around), true);
  assert.equal(coversWritten({ x: 450, y: 20, width: 60, height: 20 }, around), true);
  assert.equal(coversWritten({ x: 380, y: 100, width: 60, height: 20 }, around), false);
});

test('the label of an arrow across the border of a fence, or over a thing, one of the two its arrow joins too, is said; a label wholly inside a fence is not', () => {
  const at = (x, y) => ({ x, y, width: 50, height: 50 });
  const things = [
    { name: 'F', kind: 'fence', fence: null, box: { x: 0, y: 0, width: 300, height: 200 } },
    { name: 'A', kind: 'card', fence: 'F', box: at(20, 20) },
    { name: 'B', kind: 'card', fence: 'F', box: at(220, 20) },
    { name: 'C', kind: 'card', fence: null, box: at(400, 20) },
  ];
  const inside = { from: 'A', to: 'B', line: [[45, 45], [245, 45]], labelBox: { x: 100, y: 100, width: 60, height: 20 } };
  const acrossBorder = { from: 'B', to: 'C', line: [[245, 45], [425, 45]], labelBox: { x: 280, y: 100, width: 60, height: 20 } };
  const overItsEnd = { from: 'A', to: 'C', line: [[45, 70], [45, 250], [425, 250], [425, 70]], labelBox: { x: 30, y: 60, width: 60, height: 20 } };
  const said = crossingsAmong(things, [inside, acrossBorder, overItsEnd]).filter(({ part }) => part === 'label')
    .map(({ arrow, over }) => `${arrow.from}-${arrow.to} over ${over.kind === 'fence' ? `the border of ${over.name}` : over.name}`);
  assert.deepEqual(said, ['B-C over the border of F', 'A-C over A']);
});

test('the line of an arrow over the name of a fence is said, also when it joins the fence, and a label over it; a line over the fence far from its name is not', () => {
  const things = [
    { name: 'F', kind: 'fence', fence: null, box: { x: 0, y: 0, width: 300, height: 200 }, nameBox: { x: 14, y: 10, width: 80, height: 20 } },
    { name: 'A', kind: 'card', fence: 'F', box: { x: 200, y: 60, width: 50, height: 50 } },
    { name: 'B', kind: 'card', fence: null, box: { x: 400, y: 60, width: 50, height: 50 } },
    { name: 'C', kind: 'card', fence: null, box: { x: -200, y: 60, width: 50, height: 50 } },
  ];
  const joiningF = { from: 'F', to: 'B', line: [[30, -100], [30, 300]] };
  const farFromName = { from: 'C', to: 'B', line: [[-175, 180], [425, 180]], labelBox: { x: 60, y: 12, width: 30, height: 15 } };
  const said = crossingsAmong(things, [joiningF, farFromName])
    .map(({ arrow, part, over }) => `${arrow.from}-${arrow.to} ${part} over ${over.kind === 'fence name' ? `the name of ${over.name}` : over.name}`);
  assert.deepEqual(said, ['F-B line over the name of F', 'C-B label over the name of F']);
});

// `crossingsAmong` as it was before it set aside the things apart from the line's rectangle: every stroke of every arrow
// is measured against every thing.
function crossingsAmongEachStroke(things, arrows) {
  const fenceOf = new Map(things.map(({ name, fence }) => [name, fence]));
  const obstacles = things.filter(({ kind }) => ['card', 'slot', 'person', 'claude', 'text'].includes(kind));
  return arrows.flatMap((arrow) => {
    const around = (name) => fencesAround(name, (held) => fenceOf.get(held));
    const joined = (name) => [name, ...around(name)].some((holder) => (holder === arrow.from && !around(arrow.to).includes(holder))
      || (holder === arrow.to && !around(arrow.from).includes(holder)));
    const strokes = strokesOf(arrow.line);
    return obstacles.filter(({ name, box }) => !joined(name) && strokes.some((stroke) => crosses(box, stroke)))
      .map((over) => ({ arrow, part: 'line', over }));
  });
}

// A small whole-number generator, so that a failing text can be played again from its seed.
const randomFrom = (seed) => {
  let state = seed;
  return (below) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state % below;
  };
};

test('setting aside what lies apart from the line gives the same crossings as measuring every stroke against every thing, on 200 random texts', () => {
  const kinds = ['card', 'slot', 'person', 'claude', 'text', 'fence'];
  for (let seed = 1; seed <= 200; seed += 1) {
    const next = randomFrom(seed);
    // Sizes and places on a coarse step, so that boxes often touch the line's rectangle and each other.
    const things = Array.from({ length: 2 + next(14) }, (_, index) => ({
      name: `T${index}`, kind: kinds[next(kinds.length)], fence: index > 3 && next(3) === 0 ? `T${next(index)}` : null,
      box: { x: next(40) * 20, y: next(30) * 20, width: 20 + next(6) * 20, height: 20 + next(4) * 20 },
    }));
    const arrows = Array.from({ length: 1 + next(8) }, () => ({
      from: `T${next(things.length)}`, to: `T${next(things.length)}`,
      line: drawnLine(Array.from({ length: 2 + next(3) }, () => [next(40) * 20, next(30) * 20])),
    }));
    assert.deepEqual(crossingsAmong(things, arrows), crossingsAmongEachStroke(things, arrows), `seed ${seed}`);
  }
});
