// The tests of a timeline where a section grows wider, and of what stands beside it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawn, moving, placeOf, wordNamed } from './pages-for-tests.mjs';
import { WIDE_NAME, centre, drawnWithMove, fences, fencesApart, timelinePageText as textOf } from './timelines-for-tests.mjs';

test('a timeline saved when the name of a section took less room is drawn again: the section is as wide as its name, its moments stay, the sections after it move away as far as a first drawing puts them, the drawing says the section is wider, and drawn again nothing moves', () => {
  const text = textOf(['timeline', `section ${WIDE_NAME}`, 'a : b', 'section next', 'c : d', 'section last', 'e : f']);
  // As draw.mjs saved them when the names of the sections were written at 16 px.
  const saved = [['a', 38], ['c', 603.6], ['e', 734.6]].map(([name, x]) => ({ name, kind: 'moment', x, y: 62, width: 41, height: 112 }));
  const { drawing, positions, saying } = drawn(text, saved);
  const width = fences(drawing)[0].width;
  assert.ok(width >= wordNamed(drawing, WIDE_NAME).width + 28);
  assert.deepEqual(saying, [`wider: ${WIDE_NAME}, ${width} px so its words fit`]);
  assert.equal(placeOf({ positions }, 'a').x, 38);
  fencesApart(drawing).forEach((apart) => assert.ok(Math.abs(apart - 36) < 1e-9, `${apart}`));
  const again = drawn(text, positions);
  assert.deepEqual([again.saying, again.drawing.elements], [[], drawing.elements]);
});

test('the name of a section written longer widens the section, the last one too, which has nothing after it to move away, and what is after it keeps the distance it had, at most the usual one; while the moments leave the name room, nothing is said and nothing moves', () => {
  const block = (first, last) => ['timeline', `section ${first}`, 'a : one', 'b : two', 'section next', 'c : three', `section ${last}`, 'd : four'];
  const start = drawn(textOf(block('first', 'last')));
  const next = placeOf(start, 'c');
  const near = drawn(textOf(block('first', 'last')), start.positions, moving(['c', next.x - 20, next.y]));
  const fitting = drawn(textOf(block('first one', 'last')), near.positions);
  assert.deepEqual([fitting.saying, fitting.positions.map(({ x }) => x)], [[], near.positions.map(({ x }) => x)]);
  const grown = drawn(textOf(block(WIDE_NAME, WIDE_NAME.replace('a section', 'the last'))), near.positions);
  const [first, , last] = fences(grown.drawing);
  assert.deepEqual(grown.saying, [`wider: ${WIDE_NAME}, ${first.width} px so its words fit`, `wider: ${WIDE_NAME.replace('a section', 'the last')}, ${last.width} px so its words fit`]);
  assert.deepEqual(['a', 'b'].map((name) => placeOf(grown, name).x), ['a', 'b'].map((name) => placeOf(start, name).x));
  fencesApart(grown.drawing).forEach((apart, index) => assert.ok(Math.abs(apart - [16, 36][index]) < 1e-9, `${apart}`));
});

test('a section whose moments grew wider than its name, itself written longer, is not said wider, and what is after it keeps the distance its fence had, nearer than the usual one too', () => {
  const block = (name, event) => textOf(['timeline', `section ${name}`, `a : ${event}`, 'section next', 'c : d']);
  const near = drawnWithMove(block('a name of some words', 'b'), 'c', -20);
  const grown = drawn(block('a name of some more words', 'an event said now in many more words, so many that the moment is far wider than the name'), near.positions);
  assert.deepEqual(grown.saying, [`wider: a, ${placeOf(grown, 'a').width} px so its words fit`]);
  assert.ok(Math.abs(fencesApart(grown.drawing)[0] - 16) < 1e-9, `${fencesApart(grown.drawing)}`);
});

test('a moment taken away from a section as wide as its name: the ones left stay, what is after the section keeps the distance its fence had, nearer than the usual one too, and is said moved, nothing wider', () => {
  const block = (...held) => textOf(['timeline', 'section la prima versione', ...held, 'section novembre', '3 nov : esce']);
  const [first, last] = ['8 ott : prima bozza', '19 ott : x'];
  for (const [by, distance] of [[0, 36], [-20, 16]]) {
    const start = drawnWithMove(block(first, last), '3 nov', by);
    const without = drawn(block(last), start.positions);
    assert.deepEqual([without.saying, placeOf(without, '19 ott').x], [['moved: 3 nov, in a provisional place beside 19 ott'], placeOf(start, '19 ott').x]);
    assert.ok(Math.abs(fencesApart(without.drawing)[0] - distance) < 1e-9, `${fencesApart(without.drawing)}`);
  }
});

test('the moments that move because a fence reaches further with no name grown are said moved, also when another moment is said wider: not those that only the wider one moves, nor those that stay', () => {
  const block = (held, event) => textOf(['timeline', 'section la prima versione', ...held, 'section novembre', '3 nov : esce', '5 nov : x', 'section dicembre', `1 dic : ${event}`, '2 dic : x']);
  const [first, last] = ['8 ott : prima bozza', '19 ott : x'];
  const LONGER = 'an event said now in many more words';
  const { positions } = drawn(block([first, last], 'x'));
  const saidOf = (held, event) => drawn(block(held, event), positions).saying.map((line) => line.split(',')[0]);
  const moved = ['moved: 3 nov', 'moved: 5 nov', 'moved: 1 dic', 'moved: 2 dic'];
  assert.deepEqual(saidOf([last], 'x'), moved);
  assert.deepEqual(saidOf([last], LONGER), ['wider: 1 dic', ...moved]);
  assert.deepEqual(saidOf([first, last], LONGER), ['wider: 1 dic']);
  assert.deepEqual(saidOf([first], 'x'), []);
});

test('the moments a --move set apart come nearer when the section after theirs grows, while their fence stays wider than its name; where the name would then be wider they move away together, so the fence does not reach it', () => {
  const block = (name, event) => textOf(['timeline', `section ${name}`, 'a : one', 'b : two', 'section next', `c : ${event}`]);
  // How far past the place where the fence ended `b` goes: the fence is then as wide as its moments, but only a little wider than the long name.
  for (const [name, past, together] of [['first', 200, false], [WIDE_NAME, 10, true]]) {
    const start = drawn(block(name, 'x'));
    const [a, b, c] = ['a', 'b', 'c'].map((moment) => placeOf(start, moment));
    const [fence] = fences(start.drawing);
    const apart = drawn(block(name, 'x'), start.positions, moving(['b', fence.x + fence.width + past - b.width, b.y], ['c', c.x + past + 18, c.y]));
    const grown = drawn(block(name, 'an event said now in many more words, so many'), apart.positions);
    assert.ok(Math.abs(fencesApart(grown.drawing)[0] - 36) < 1e-9, `${name}: ${fencesApart(grown.drawing)}`);
    assert.equal(placeOf(grown, 'a').x < a.x, together, name);
  }
});

test('a section after one as wide as its name grows from the middle of its moment, that stays, wherever a --move had put the two: the error of the sums is no growth of the one before', () => {
  const block = (event) => textOf(['timeline', `section ${WIDE_NAME}`, 'a : an event of some words', 'b : x', 'section next', `c : ${event}`]);
  const first = drawn(block('x'));
  const [a, b, c] = ['a', 'b', 'c'].map((name) => placeOf(first, name));
  for (let step = 1; step <= 20; step += 1) {
    const carried = drawn(block('x'), first.positions, moving(['a', a.x + step / 7, a.y], ['b', b.x + step / 7, b.y], ['c', c.x - step / 10, c.y]));
    const grown = drawn(block('an event said now in many more words, so many'), carried.positions);
    assert.ok(Math.abs(centre(placeOf(grown, 'c')) - centre(placeOf(carried, 'c'))) < 1e-9, `step ${step}`);
  }
});

test('a section that grows after one whose moments a --move set apart, itself carried farther than usual, keeps the usual distance from its fence and no more', () => {
  const block = (event) => textOf(['timeline', `section ${WIDE_NAME}`, 'a : one', 'b : two', 'section next', `c : ${event}`]);
  const start = drawn(block('x'));
  const [b, c] = ['b', 'c'].map((name) => placeOf(start, name));
  const apart = drawn(block('x'), start.positions, moving(['b', b.x + 100, b.y], ['c', c.x + 20, c.y]));
  const grown = drawn(block('an event said now in many more words, so many'), apart.positions);
  assert.ok(Math.abs(fencesApart(grown.drawing)[0] - 36) < 1e-9, `${fencesApart(grown.drawing)}`);
});

test('the moments of a section as wide as its name move away together when the section after it grows, so the fence does not reach it: none comes nearer the one before it, though its words are shorter now', () => {
  const block = (first, next) => ['timeline', `section ${WIDE_NAME}`, `a : ${first}`, 'b : x', 'section next', `c : ${next}`];
  const start = drawn(textOf(block('an event of some words', 'x')));
  const grown = drawn(textOf(block('x', 'an event said now in many more words, so many')), start.positions);
  assert.deepEqual(grown.saying, [`wider: c, ${placeOf(grown, 'c').width} px so its words fit`, 'moved: c, in a provisional place beside b']);
  assert.ok(Math.abs(fencesApart(grown.drawing)[0] - 36) < 1e-9, `${fencesApart(grown.drawing)}`);
});
