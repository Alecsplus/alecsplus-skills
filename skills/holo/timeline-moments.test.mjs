// The tests of a timeline where a moment is new, grown or moved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxOf, drawn, moving, placeOf, wordNamed } from './pages-for-tests.mjs';
import { VERSIONS, centre, dots, holding, timelinePageText as textOf } from './timelines-for-tests.mjs';

test('a --move of a moment puts its words, its dot and its events where said, and drawn again it stays there', () => {
  const text = textOf(VERSIONS);
  const first = drawn(text);
  const before = placeOf(first, '3 nov');
  const moved = drawn(text, first.positions, moving(['3 nov', before.x, before.y + 40]));
  const after = placeOf(moved, '3 nov');
  assert.deepEqual([after.x, after.y, after.kind, after.width, after.height], [before.x, before.y + 40, 'moment', before.width, before.height]);
  const word = wordNamed(moved.drawing, '3 nov');
  assert.deepEqual([word.y, Math.abs(centre(word) - (before.x + before.width / 2)) < 1], [before.y + 40, true]);
  const dot = dots(moved.drawing).find((mark) => Math.abs(centre(mark) - (before.x + before.width / 2)) < 1);
  assert.equal(dot.y + dot.height / 2, before.y + 40 + wordNamed(first.drawing, '3 nov').height + 16);
  assert.equal(holding(moved.drawing, '1.2.0').y - holding(first.drawing, '1.2.0').y, 40);
  assert.deepEqual(placeOf(moved, '19 ott'), placeOf(first, '19 ott'));
  const again = drawn(text, moved.positions);
  assert.deepEqual(again.drawing.elements, moved.drawing.elements);
  assert.deepEqual(again.positions, moved.positions);
});

test('a moment that is new stands beside the one before it in the text, the first of the text beside the one after it, and the drawing says it is in a provisional place', () => {
  const first = drawn(textOf(['timeline', 'a : one', 'b : two']));
  const later = drawn(textOf(['timeline', 'a : one', 'b : two', 'c : three']), first.positions);
  assert.deepEqual(later.saying, ['new: c, in a provisional place beside b']);
  assert.deepEqual([placeOf(later, 'a'), placeOf(later, 'b')], [placeOf(first, 'a'), placeOf(first, 'b')]);
  const [b, c] = [placeOf(later, 'b'), placeOf(later, 'c')];
  assert.deepEqual([c.x - (b.x + b.width), c.y], [24, b.y]);
  const ahead = drawn(textOf(['timeline', 'z : zero', 'a : one', 'b : two']), first.positions);
  assert.deepEqual(ahead.saying, ['new: z, in a provisional place beside a']);
  const [z, a] = [placeOf(ahead, 'z'), placeOf(ahead, 'a')];
  assert.deepEqual([a.x - (z.x + z.width), z.y], [24, a.y]);
});

test('a moment new stands on the row of the moment before it in the text, one a --move lowered too, and the one new after a new one on its row, so the line makes no point; the first of the text stands on the top row', () => {
  const first = drawn(textOf(VERSIONS));
  const lowered = ['3 nov', '5 nov', '17 nov'].map((name) => [name, placeOf(first, name).x, 160]);
  const low = drawn(textOf(VERSIONS), first.positions, moving(...lowered));
  const text = textOf(VERSIONS.flatMap((line) => (line === '5 nov : 1.3.0' ? ['4 nov : 1.2.5', '4 nov sera : 1.2.6', line] : [line])));
  const later = drawn(text, low.positions);
  assert.deepEqual(['4 nov', '4 nov sera'].map((name) => placeOf(later, name).y), [160, 160]);
  assert.deepEqual(['8 ott 2026', '19 ott'].map((name) => placeOf(later, name).y), ['8 ott 2026', '19 ott'].map((name) => placeOf(first, name).y));
  const ahead = drawn(textOf(['timeline', 'section settembre', 'z : zero', ...VERSIONS.slice(1)]), low.positions);
  assert.equal(placeOf(ahead, 'z').y, placeOf(low, '8 ott 2026').y);
});

test('a moment new stands on the row of the saved moment nearest in its own section, the one before it, else the one after it; with none in its section, on the row of the one before it in the text', () => {
  const first = drawn(textOf(VERSIONS));
  const lowered = ['3 nov', '5 nov', '17 nov'].map((name) => [name, placeOf(first, name).x, 160]);
  const low = drawn(textOf(VERSIONS), first.positions, moving(...lowered));
  const rowOf = (lines, name) => placeOf(drawn(textOf(lines), low.positions), name).y;
  const top = placeOf(first, '19 ott').y;
  assert.equal(rowOf(VERSIONS.flatMap((line) => (line === 'section novembre' ? [line, '1 nov : 1.1.9'] : [line])), '1 nov'), 160);
  assert.equal(rowOf(VERSIONS.flatMap((line) => (line === 'section novembre' ? ['20 ott : 1.0.5', line] : [line])), '20 ott'), top);
  assert.equal(rowOf([...VERSIONS, 'section dicembre', '2 dic : 1.5.0'], '2 dic'), 160);
});

test('a moment new between two saved stands as far from the one before it as a first drawing puts them, and the ones after it move away as far as a first drawing puts them', () => {
  const first = drawn(textOf(VERSIONS));
  const text = textOf(VERSIONS.flatMap((line) => (line === '5 nov : 1.3.0' ? ['4 nov : 1.2.5', line] : [line])));
  const later = drawn(text, first.positions);
  const fresh = drawn(text);
  assert.deepEqual(later.saying, ['new: 4 nov, in a provisional place beside 3 nov']);
  assert.deepEqual(boxOf(placeOf(later, '3 nov')), boxOf(placeOf(first, '3 nov')));
  const gap = (drawing, one, other) => placeOf(drawing, other).x - (placeOf(drawing, one).x + placeOf(drawing, one).width);
  [['3 nov', '4 nov'], ['4 nov', '5 nov'], ['5 nov', '17 nov']].forEach(([one, other]) => assert.ok(Math.abs(gap(later, one, other) - gap(fresh, one, other)) < 1e-9, `${one} and ${other}`));
});

test('a moment that is new in a section of its own stands as far from the one before it as a first drawing puts them, so its fence keeps clear of the one before', () => {
  const first = drawn(textOf(['timeline', 'section ottobre', 'a : one']));
  const text = textOf(['timeline', 'section ottobre', 'a : one', 'section novembre', 'b : two']);
  const later = drawn(text, first.positions);
  const fresh = drawn(text);
  const gap = (drawing) => placeOf(drawing, 'b').x - placeOf(drawing, 'a').x;
  assert.deepEqual(later.saying, ['new: b, in a provisional place beside a']);
  assert.ok(Math.abs(gap(later) - gap(fresh)) < 1e-9, `${gap(later)} ${gap(fresh)}`);
});

test('an event grown longer widens its moment from the middle: its dot stays, the moments on both sides move away keeping the distance they had, at most the usual one, the drawing says the moment is wider, and drawn again nothing moves', () => {
  const first = drawn(textOf(VERSIONS));
  const long = '1.2.0, an event said now in many more words';
  const text = textOf(VERSIONS.map((line) => (line === '3 nov : 1.2.0' ? `3 nov : ${long}` : line)));
  const grown = drawn(text, first.positions);
  const [was, now] = [placeOf(first, '3 nov'), placeOf(grown, '3 nov')];
  assert.deepEqual(grown.saying, [`wider: 3 nov, ${now.width} px so its words fit`]);
  assert.ok(Math.abs(centre(now) - centre(was)) < 1e-9);
  const gap = (drawing, one, other) => placeOf(drawing, other).x - (placeOf(drawing, one).x + placeOf(drawing, one).width);
  const pairs = [['8 ott 2026', '19 ott'], ['19 ott', '3 nov'], ['3 nov', '5 nov'], ['5 nov', '17 nov']];
  pairs.forEach(([one, other]) => assert.ok(Math.abs(gap(grown, one, other) - gap(first, one, other)) < 1e-9, `${one} and ${other}`));
  assert.ok(placeOf(grown, '19 ott').x < placeOf(first, '19 ott').x && placeOf(grown, '5 nov').x > placeOf(first, '5 nov').x);
  const again = drawn(text, grown.positions);
  assert.deepEqual(again.saying, []);
  assert.deepEqual(again.drawing.elements, grown.drawing.elements);
  const [far, farther] = [placeOf(first, '5 nov'), placeOf(first, '17 nov')];
  const apart = drawn(textOf(VERSIONS), first.positions, moving(['5 nov', far.x + 400, far.y], ['17 nov', farther.x + 400, farther.y]));
  const away = drawn(text, apart.positions);
  assert.deepEqual(boxOf(placeOf(away, '5 nov')), boxOf(placeOf(apart, '5 nov')), 'a moment far away does not move');
  assert.ok(Math.abs(gap(away, '19 ott', '3 nov') - gap(first, '19 ott', '3 nov')) < 1e-9);
});

test('a moment new in the section after one a moment was taken away from is said new and not moved, though the fence moves it away too', () => {
  const block = (held, next) => textOf(['timeline', 'section la prima versione', ...held, 'section novembre', '3 nov : esce', ...next]);
  const { positions } = drawn(block(['8 ott : prima bozza', '19 ott : x'], []));
  const later = drawn(block(['19 ott : x'], ['5 nov : y']), positions);
  assert.deepEqual(later.saying, ['moved: 3 nov, in a provisional place beside 19 ott', 'new: 5 nov, in a provisional place beside 3 nov']);
});

test('a moment moved with --move in the drawing that would say it moved is not said in a provisional place; the others are', () => {
  const block = (...held) => textOf(['timeline', 'section la prima versione', ...held, 'section novembre', '3 nov : esce', '5 nov : y']);
  const { positions } = drawn(block('8 ott : prima bozza', '19 ott : x'));
  const sayingOf = (...moves) => drawn(block('19 ott : x'), positions, moving(...moves)).saying;
  assert.deepEqual(sayingOf(['3 nov', 480, 67], ['5 nov', 600, 67]), []);
  assert.deepEqual(sayingOf(['5 nov', 700, 67]), ['moved: 3 nov, in a provisional place beside 19 ott']);
});

test('a new moment moved with --move in the same drawing is not said in a provisional place; another new one is', () => {
  const { positions } = drawn(textOf(['timeline', 'a : one']));
  const later = drawn(textOf(['timeline', 'a : one', 'b : two', 'c : three']), positions, moving(['c', 460, 67]));
  assert.equal(placeOf(later, 'c').x, 460);
  assert.deepEqual(later.saying, ['new: b, in a provisional place beside a']);
});

test('a --move of this command that brings the line over the words of a moment is refused, also when a moment is born beside it', () => {
  const block = (...born) => textOf(['timeline', 'a moment of some words : one', ...born, 'b of some words : two']);
  const start = drawn(block());
  const { x, y } = placeOf(start, 'b of some words');
  assert.throws(() => drawn(block('n : new'), start.positions, moving(['b of some words', x + 60, y + 200])), new RegExp(`fix --move "b of some words" ${x + 60} ${y + 200}, not the check:\\n- trace "timeline" passes over text "b of some words"$`));
});
