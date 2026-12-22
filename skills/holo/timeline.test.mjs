import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drawPage } from './blocks.mjs';
import { CARD_COLOR, blockTitleRoom, holo } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { overlaps } from './strokes.mjs';
import { timelineDrawer } from './timeline.mjs';
import { assertZoneReads, readZone, withZone } from './zone.mjs';

const drawPath = new URL('./draw.mjs', import.meta.url).pathname;
const NO_HANDS = { moves: [], bends: [] };
const VERSIONS = [
  'timeline', 'title le versioni del plugin', 'section ottobre', '8 ott 2026 : 0.1.0, la prima', '19 ott : 1.0.0', ': 1.0.1',
  'section novembre', '3 nov : 1.2.0', '5 nov : 1.3.0', '17 nov : 1.4.1',
];
const FLAT = ['timeline', '8 ott 2026 : 0.1.0, la prima', '19 ott : 1.0.0 : 1.0.1', '3 nov : 1.2.0'];

// A holo text of the blocks `blocks`, each the lines inside it, with prose between them.
const textOf = (...blocks) => ['Says: the plugin went out in two months', '', 'Sources:', '- .claude-plugin/plugin.json:3', '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose.', ''])].join('\n');
const titled = (title, ...lines) => ['---', `title: ${title}`, '---', ...lines];

/** The page of the text `markdown` drawn, from the lines `saved` of the drawing before (none: a first drawing), with `hands`. */
function drawn(markdown, saved, hands = NO_HANDS) {
  const read = readHoloText(markdown);
  assert.deepEqual(read.problems, []);
  const before = saved === undefined ? undefined : readZone(withZone('', '<svg/>', saved), 't.holo.md').zone;
  return drawPage(read, {
    newPage: () => holo({ says: read.says, sources: read.sources, writtenIn: 'the text t.holo.md' }),
    before: before && { lines: before.lines, problems: before.problems },
    refuseBefore: (problems) => assertZoneReads('t.holo.md', problems),
    hands,
    svgPath: 't.svg',
  });
}
const moving = (...moves) => ({ moves: moves.map(([name, x, y, ...size]) => ({ name, x, y, size })), bends: [] });

const boxOf = ({ x, y, width, height }) => ({ x, y, width, height });
const cards = ({ elements }) => elements.filter(({ type, backgroundColor }) => type === 'rectangle' && backgroundColor === CARD_COLOR);
const fences = ({ elements }) => elements.filter(({ type, opacity }) => type === 'rectangle' && opacity === 18);
const dots = ({ elements }) => elements.filter(({ type }) => type === 'ellipse');
const lines = ({ elements }) => elements.filter(({ type }) => type === 'line');
const words = ({ elements }) => elements.filter(({ type }) => type === 'text');
const wordNamed = (drawing, content) => words(drawing).find(({ text }) => text === content);
const centre = ({ x, width }) => x + width / 2;
const placeOf = ({ positions }, name) => positions.find((line) => line.name === name);

const holding = (drawing, content) => { const word = wordNamed(drawing, content); return cards(drawing).find((card) => overlaps(boxOf(card), boxOf(word))); };

test('a timeline is drawn with a dot for each moment on one line from left to right in the order of the text, the words of the moment above its dot and each event in a card under it', () => {
  const { drawing, positions, saying } = drawn(textOf(VERSIONS));
  const marks = dots(drawing);
  assert.equal(marks.length, 5);
  assert.ok(marks.every(({ y }) => y === marks[0].y));
  assert.deepEqual(marks.map(({ x }) => x), [...marks.map(({ x }) => x)].sort((one, other) => one - other));
  assert.equal(cards(drawing).length, 6);
  ['8 ott 2026', '19 ott', '3 nov', '5 nov', '17 nov'].forEach((content, index) => {
    const word = wordNamed(drawing, content);
    assert.ok(Math.abs(centre(word) - centre(marks[index])) < 1, content);
    assert.ok(word.y + word.height <= marks[index].y, content);
  });
  [['0.1.0, la prima', 0], ['1.0.0', 1], ['1.0.1', 1], ['1.2.0', 2], ['1.3.0', 3], ['1.4.1', 4]].forEach(([event, index]) => {
    const card = holding(drawing, event);
    assert.ok(Math.abs(centre(card) - centre(marks[index])) < 1 && card.y > marks[index].y + marks[index].height, event);
  });
  assert.ok(wordNamed(drawing, 'le versioni del plugin'));
  assert.deepEqual([positions.length, saying], [5, []]);
});

test('the events of a moment stand one under the other, in the order written, as wide as the column, and the line runs through all the dots', () => {
  const { drawing } = drawn(textOf(VERSIONS));
  const [first, second] = ['1.0.0', '1.0.1'].map((event) => wordNamed(drawing, event));
  assert.ok(first.y < second.y && Math.abs(first.x - second.x) < 1);
  const line = lines(drawing).find(({ points }) => points.length > 2);
  const passed = line.points.map(([x, y]) => [line.x + x, line.y + y]);
  dots(drawing).forEach((mark) => assert.ok(passed.some(([x, y]) => Math.abs(x - centre(mark)) < 1 && Math.abs(y - (mark.y + mark.height / 2)) < 1)));
  assert.ok(passed[0][0] < centre(dots(drawing)[0]) && passed.at(-1)[0] > centre(dots(drawing).at(-1)));
});

test('a section is a fence with its name round its moments and no other; a timeline with no section has no fence', () => {
  const { drawing } = drawn(textOf(VERSIONS));
  const [october, november] = fences(drawing);
  assert.ok(wordNamed(drawing, 'ottobre') && wordNamed(drawing, 'novembre'));
  const inside = (fence, content) => { const word = wordNamed(drawing, content); return word.x >= fence.x && word.x + word.width <= fence.x + fence.width && word.y >= fence.y && word.y + word.height <= fence.y + fence.height; };
  assert.deepEqual(['8 ott 2026', '19 ott', '1.0.1'].map((content) => inside(october, content)), [true, true, true]);
  assert.deepEqual(['3 nov', '5 nov', '17 nov'].map((content) => inside(november, content)), [true, true, true]);
  assert.ok(october.x + october.width < november.x);
  assert.equal(fences(drawn(textOf(FLAT)).drawing).length, 0);
});

test('at the limits no word or card covers another and a fence holds its name: an event as long as a line, a moment with five events, a section with one moment, a section name wider than its moment, a long title, a moment wider than its event, no section, one moment', () => {
  const long = 'an event that is far too long to stand in a column the width of its moment';
  const wide = 'a section with a name much wider than the moment under it';
  const cases = [
    ['timeline', 'a : b', `c : ${long}`, 'd : e'],
    ['timeline', 'section one', 'a : 1 : 2 : 3 : 4 : 5', 'b : c'],
    ['timeline', 'section the only one', 'a : b'],
    ['timeline', `section ${wide}`, 'a : b', 'section next', 'c : d'],
    ['timeline', `title ${long}`, 'section one', 'a : b'],
    ['timeline', 'a moment with words much wider than its event : b', 'c : d'],
    ['timeline', 'a : b'],
  ];
  for (const block of cases) {
    const { drawing } = drawn(textOf(block));
    const apart = (boxes) => boxes.every((one, index) => boxes.slice(index + 1).every((other) => !overlaps(one, other)));
    assert.ok(apart(cards(drawing).map(boxOf)), block.join(' | '));
    assert.ok(apart(words(drawing).map(boxOf)), block.join(' | '));
    const named = block.filter((line) => line.startsWith('section ')).map((line) => wordNamed(drawing, line.slice(8)));
    assert.ok(named.every((label, index) => fences(drawing)[index].width >= label.width + 28), block.join(' | '));
  }
});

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

test('a moment new stands on the row of the moment before it in the text, one a hand lowered too, and the one new after a new one on its row, so the line makes no point; the first of the text stands on the top row', () => {
  const first = drawn(textOf(VERSIONS));
  const lowered = ['3 nov', '5 nov', '17 nov'].map((name) => [name, placeOf(first, name).x, 160]);
  const low = drawn(textOf(VERSIONS), first.positions, moving(...lowered));
  const text = textOf(VERSIONS.flatMap((line) => (line === '5 nov : 1.3.0' ? ['4 nov : 1.2.5', '4 nov sera : 1.2.6', line] : [line])));
  const later = drawn(text, low.positions);
  assert.deepEqual(['4 nov', '4 nov sera'].map((name) => placeOf(later, name).y), [160, 160]);
  assert.deepEqual(['8 ott 2026', '19 ott'].map((name) => placeOf(later, name).y), ['8 ott 2026', '19 ott'].map((name) => placeOf(first, name).y));
  const ahead = drawn(textOf(['timeline', 'z : zero', ...VERSIONS.slice(1)]), low.positions);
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

// How far the fence of each section stands from the one before it, left to right.
const fencesApart = (drawing) => fences(drawing).slice(1).map((fence, index) => fence.x - (fences(drawing)[index].x + fences(drawing)[index].width));
const WIDE_NAME = 'a section with a name much wider than the moment under it';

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

// The text `text` drawn, with the moment `name` then carried `by` to the right by a hand.
const drawnWithHand = (text, name, by) => { const first = drawn(text); const { x, y } = placeOf(first, name); return drawn(text, first.positions, moving([name, x + by, y])); };

test('a section whose moments grew wider than its name, itself written longer, is not said wider, and what is after it keeps the distance its fence had, nearer than the usual one too', () => {
  const block = (name, event) => textOf(['timeline', `section ${name}`, `a : ${event}`, 'section next', 'c : d']);
  const near = drawnWithHand(block('a name of some words', 'b'), 'c', -20);
  const grown = drawn(block('a name of some more words', 'an event said now in many more words, so many that the moment is far wider than the name'), near.positions);
  assert.deepEqual(grown.saying, [`wider: a, ${placeOf(grown, 'a').width} px so its words fit`]);
  assert.ok(Math.abs(fencesApart(grown.drawing)[0] - 16) < 1e-9, `${fencesApart(grown.drawing)}`);
});

test('a moment taken away from a section as wide as its name: the ones left stay, what is after the section keeps the distance its fence had, nearer than the usual one too, and is said moved, nothing wider', () => {
  const block = (...held) => textOf(['timeline', 'section la prima versione', ...held, 'section novembre', '3 nov : esce']);
  const [first, last] = ['8 ott : prima bozza', '19 ott : x'];
  for (const [by, distance] of [[0, 36], [-20, 16]]) {
    const start = drawnWithHand(block(first, last), '3 nov', by);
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

test('a moment new in the section after one a moment was taken away from is said new and not moved, though the fence moves it away too', () => {
  const block = (held, next) => textOf(['timeline', 'section la prima versione', ...held, 'section novembre', '3 nov : esce', ...next]);
  const { positions } = drawn(block(['8 ott : prima bozza', '19 ott : x'], []));
  const later = drawn(block(['19 ott : x'], ['5 nov : y']), positions);
  assert.deepEqual(later.saying, ['moved: 3 nov, in a provisional place beside 19 ott', 'new: 5 nov, in a provisional place beside 3 nov']);
});

test('a moment moved by hand in the drawing that would say it moved is not said in a provisional place; the others are', () => {
  const block = (...held) => textOf(['timeline', 'section la prima versione', ...held, 'section novembre', '3 nov : esce', '5 nov : y']);
  const { positions } = drawn(block('8 ott : prima bozza', '19 ott : x'));
  const sayingOf = (...moves) => drawn(block('19 ott : x'), positions, moving(...moves)).saying;
  assert.deepEqual(sayingOf(['3 nov', 480, 67], ['5 nov', 600, 67]), []);
  assert.deepEqual(sayingOf(['5 nov', 700, 67]), ['moved: 3 nov, in a provisional place beside 19 ott']);
});

test('a new moment moved by hand in the same drawing is not said in a provisional place; another new one is', () => {
  const { positions } = drawn(textOf(['timeline', 'a : one']));
  const later = drawn(textOf(['timeline', 'a : one', 'b : two', 'c : three']), positions, moving(['c', 460, 67]));
  assert.equal(placeOf(later, 'c').x, 460);
  assert.deepEqual(later.saying, ['new: b, in a provisional place beside a']);
});

test('the moments a hand set apart come nearer when the section after theirs grows, while their fence stays wider than its name; where the name would then be wider they move away together, so the fence does not reach it', () => {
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

test('a section after one as wide as its name grows from the middle of its moment, that stays, wherever a hand had put the two: the error of the sums is no growth of the one before', () => {
  const block = (event) => textOf(['timeline', `section ${WIDE_NAME}`, 'a : an event of some words', 'b : x', 'section next', `c : ${event}`]);
  const first = drawn(block('x'));
  const [a, b, c] = ['a', 'b', 'c'].map((name) => placeOf(first, name));
  for (let step = 1; step <= 20; step += 1) {
    const carried = drawn(block('x'), first.positions, moving(['a', a.x + step / 7, a.y], ['b', b.x + step / 7, b.y], ['c', c.x - step / 10, c.y]));
    const grown = drawn(block('an event said now in many more words, so many'), carried.positions);
    assert.ok(Math.abs(centre(placeOf(grown, 'c')) - centre(placeOf(carried, 'c'))) < 1e-9, `step ${step}`);
  }
});

test('a section that grows after one whose moments a hand set apart, itself carried farther than usual, keeps the usual distance from its fence and no more', () => {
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

// A timeline from a seed, two to four sections of one to three moments; `changed`, the same with the name of one section and the event of one moment written anew,
// and `shorter`, the same with one moment taken away from a section that has more.
function generatedTimelines(seed) {
  let state = seed * 7919;
  const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const names = ['ottobre', 'two words', 'a section with quite a long name', 'a name so long that no moment of it is ever as wide as it is'];
  const events = ['x', 'one event', 'an event said in many more words'];
  const sections = Array.from({ length: 2 + Math.floor(random() * 3) }, () => ({ name: pick(names), events: Array.from({ length: 1 + Math.floor(random() * 3) }, () => pick(events)) }));
  const block = (written) => ['timeline', ...written.flatMap(({ name, events: held }, index) => [`section ${name} ${index}`, ...held.map((event, at) => `m${index}${at} : ${event}`)])];
  const [renamed, told] = [pick(sections), pick(sections)];
  const changed = sections.map((section) => ({ name: section === renamed ? pick(names) : section.name, events: section === told ? [...section.events.slice(0, -1), pick(events)] : section.events }));
  const lines = block(sections);
  const removable = lines.filter((line, index) => index > 1 && [index - 1, index + 1].some((beside) => lines[beside]?.startsWith('m')) && line.startsWith('m'));
  const removed = pick(removable);
  return { text: textOf(lines), changed: textOf(block(changed)), shorter: textOf(lines.filter((line) => line !== removed)) };
}

// What `again`, drawn from the positions `saved`, says wrong of the moments that stand elsewhere: one said neither moved nor by a `wider:` of the drawing, one said moved that stays.
function saidWrong(saved, { positions, saying }) {
  const elsewhere = positions.filter((line) => Math.abs(centre(line) - centre(placeOf({ positions: saved }, line.name))) > 1e-6).map(({ name }) => name);
  const moved = saying.filter((line) => line.startsWith('moved: ')).map((line) => line.slice('moved: '.length).split(',')[0]);
  const grew = saying.some((line) => line.startsWith('wider: '));
  return [...elsewhere.filter((name) => !grew && !moved.includes(name)).map((name) => `${name} moved, not said`),
    ...moved.filter((name) => !elsewhere.includes(name)).map((name) => `${name} said moved, stays`)];
}

test('timelines generated from a seed, drawn again as they were, with the name of a section and an event written anew, or with a moment taken away, are never refused, from the positions saved now, from those a hand left with the first section nearer the ones after it, and from those saved when no moment said where the fence of its section stood; every moment that stands elsewhere is said, moved or by what grew, and drawn again nothing moves', () => {
  const wrong = [];
  for (let seed = 1; seed <= 50; seed += 1) {
    const { text, changed, shorter } = generatedTimelines(seed);
    const { positions } = drawn(text);
    const nearer = drawn(text, positions, moving(...positions.filter(({ name }) => !name.startsWith('m0')).map(({ name, x, y }) => [name, x - 20.3, y]))).positions;
    for (const written of [text, changed, shorter]) {
      for (const saved of [positions, nearer, positions.map(({ fenceLeft, fenceRight, ...line }) => line)]) {
        const again = drawn(written, saved);
        const still = drawn(written, again.positions);
        assert.deepEqual([still.saying, still.positions], [[], again.positions], `seed ${seed}`);
        wrong.push(...saidWrong(saved, again).map((problem) => `seed ${seed}: ${problem}`));
      }
    }
  }
  assert.equal(wrong.length, 0, `${wrong.length} wrong: ${wrong.slice(0, 5).join('; ')}`);
});

test('a timeline saves where each moment stands, and a line of another kind, or one that is not a moment, is refused with its number', () => {
  const { positions } = drawn(textOf(VERSIONS));
  assert.deepEqual(positions.map(({ name, kind }) => [name, kind]), ['8 ott 2026', '19 ott', '3 nov', '5 nov', '17 nov'].map((name) => [name, 'moment']));
  assert.ok(positions.every((line) => ['x', 'y', 'width', 'height'].every((key) => Number.isFinite(line[key]))));
  assert.deepEqual(timelineDrawer.readPositions([{ kind: 'arrow', from: 'A', to: 'B', bends: [[1, 2]] }, { name: 'a', kind: 'card', x: 1, y: 2, width: 3, height: 4 }, { name: 'b', kind: 'moment', x: 1, y: 2 }]).problems.map(({ index }) => index), [0, 1, 2]);
});

test('a timeline has no arrow to bend and no size for a moment: both are refused', () => {
  const first = drawn(textOf(FLAT));
  assert.throws(() => drawn(textOf(FLAT), first.positions, { moves: [], bends: [{ from: 'a', to: 'b', label: undefined, points: [[1, 2]] }] }), /draw\.mjs did not bend anything: a timeline has no arrow to bend/);
  assert.throws(() => drawn(textOf(FLAT), first.positions, moving(['19 ott', 1, 1, 100])), /draw\.mjs did not move anything: "19 ott" is a moment: it takes x and y/);
});

test('a moment moved so the line passes over its words, or onto another moment, is refused, saying which --move to fix', () => {
  const text = textOf(VERSIONS);
  const first = drawn(text);
  const { x, y } = placeOf(first, '19 ott');
  assert.throws(() => drawn(text, first.positions, moving(['19 ott', x, y + 300])), new RegExp(`fix --move "19 ott" ${x} ${y + 300}, not the check:\n- trace ".*" passes over text "19 ott"`));
  const next = placeOf(first, '3 nov');
  assert.throws(() => drawn(text, first.positions, moving(['3 nov', next.x, next.y - 200])), new RegExp(`fix --move "3 nov" ${next.x} ${next.y - 200}, not the check:\\n- trace ".*" passes over text "19 ott"`));
  const onto = placeOf(first, '8 ott 2026');
  assert.throws(() => drawn(text, first.positions, moving(['3 nov', onto.x, onto.y])), new RegExp(`fix --move "3 nov" ${onto.x} ${onto.y}, not the check:\n- texts ".*" and ".*" overlap\n- cards ".*" and ".*" overlap`));
});

test('a timeline on a page of more blocks is named by its title, goes below the block before it, and a --move of its title carries it whole', () => {
  const road = titled('la strada', 'flowchart TB', 'X["ticket"]');
  const versions = titled('le versioni', 'timeline', ...VERSIONS.slice(2));
  const first = drawn(textOf(road, versions));
  const place = (result) => result.positions.find(({ block, name }) => block === 'le versioni' && name === undefined);
  const moved = drawn(textOf(road, versions), first.positions, moving(['le versioni', 400, 300]));
  assert.deepEqual([place(moved).x, place(moved).y - blockTitleRoom('le versioni')], [400, 300]);
  const [before, after] = [first, moved].map((result) => placeOf(result, 'le versioni.19 ott'));
  assert.deepEqual([after.x - before.x, after.y - before.y], [place(moved).x - place(first).x, place(moved).y - place(first).y]);
  assert.deepEqual(drawn(textOf(road, versions), moved.positions).drawing.elements, moved.drawing.elements);
  assert.deepEqual(['3 nov', 'le versioni.3 nov'].map((name) => placeOf(drawn(textOf(road, versions), first.positions, moving([name, 700, placeOf(first, 'le versioni.3 nov').y])), 'le versioni.3 nov').x), [700, 700]);
});

test('the command draws a page of a timeline and a chart in one SVG, a --move of a moment stays in the drawings after, and an SVG changed by hand is refused and nothing is written', () => {
  const directory = mkdtempSync(join(tmpdir(), 'holo-timeline-'));
  try {
    const textPath = join(directory, 'road.holo.md');
    writeFileSync(textPath, textOf(titled('le versioni', ...VERSIONS), titled('quanto aspetti', 'xychart-beta', 'x-axis ["oggi", "da costruire"]', 'y-axis "secondi" 0 --> 600', 'bar [600, 1]')));
    const run = (...args) => execFileSync(process.execPath, [drawPath, textPath, '--no-png', ...args], { encoding: 'utf8', env: { PATH: '' } });
    assert.match(run(), /^.*road\.svg\nsays: the plugin went out in two months\nsource: \.claude-plugin\/plugin\.json:3\n$/);
    assert.match(readFileSync(join(directory, 'road.svg'), 'utf8'), />1\.4\.1<\/text>/);
    assert.match(run(), /^unchanged: .*road\.svg\n/);
    const momentOf = (name) => readZone(readFileSync(textPath, 'utf8'), textPath).zone.lines.map(({ line }) => line).find((line) => line.name === `le versioni.${name}`);
    const last = momentOf('17 nov');
    run('--move', '17 nov', String(last.x + 60), String(last.y + 30));
    assert.deepEqual([momentOf('17 nov').x, momentOf('17 nov').y], [last.x + 60, last.y + 30]);
    const apart = momentOf('17 nov').x - momentOf('3 nov').x;
    run('--move', 'le versioni', '1200', '0');
    assert.deepEqual([momentOf('17 nov').x - momentOf('3 nov').x, momentOf('3 nov').x >= 1200], [apart, true]);
    const svg = readFileSync(join(directory, 'road.svg'), 'utf8');
    const before = readFileSync(textPath, 'utf8');
    writeFileSync(join(directory, 'road.svg'), `${svg}\n<!-- touched -->`);
    assert.throws(() => execFileSync(process.execPath, [drawPath, textPath, '--no-png', '--move', '17 nov', '1', '1'], { encoding: 'utf8', stdio: 'pipe' }), /changed outside holo/);
    assert.equal(readFileSync(textPath, 'utf8'), before);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
