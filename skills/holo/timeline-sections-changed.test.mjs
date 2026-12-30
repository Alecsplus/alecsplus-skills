// The tests of a timeline where a section is born, or a moment passes to another one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inDirectory, printedBy } from './command-for-tests.mjs';
import { drawn, moving, placeOf } from './pages-for-tests.mjs';
import { WIDE_NAME, drawnWithMove, fences, fencesApart, fencesCovering, timelinePageText as textOf } from './timelines-for-tests.mjs';
import { readZone } from './zone.mjs';

const OCTOBER = textOf(['timeline', 'section october', 'a : one', 'b : two', 'c : three', 'section december', 'd : four']);
const NOVEMBER = textOf(['timeline', 'section october', 'a : one', 'section november', 'b : two', 'c : three', 'section december', 'd : four']);

const movedAfter = (pairs) => pairs.map(([name, beside]) => `moved: ${name}, in a provisional place beside ${beside}`);

test('a section line born between two moments, or a moment gone to the section beside, draws the timeline again: the moments before stay, the ones after move away until the fences stand as far apart as a first drawing puts them, each said moved, and drawn again nothing moves', () => {
  const passing = (...held) => textOf(['timeline', ...held, 'd : four']);
  const passed = [passing('section october', 'a : one', 'b : two', 'section december', 'c : three'), passing('section october', 'a : one', 'section december', 'b : two', 'c : three')];
  for (const [before, after] of [[OCTOBER, NOVEMBER], passed]) {
    const { positions } = drawn(before);
    const parted = drawn(after, positions);
    assert.deepEqual([parted.saying, placeOf(parted, 'a').x], [movedAfter([['b', 'a'], ['c', 'b'], ['d', 'c']]), placeOf({ positions }, 'a').x]);
    assert.ok(Math.abs(fencesApart(parted.drawing)[0] - 36) < 1e-9, `${fencesApart(parted.drawing)}`);
    const again = drawn(after, parted.positions);
    assert.deepEqual([again.saying, again.positions], [[], parted.positions]);
  }
});

test('the name of a section just born is said wider, and says nothing of the moments it moves: each is said moved, also where no moment had a section before', () => {
  const block = (...held) => textOf(['timeline', 'section october', 'a : one', ...held, 'section december', 'd : four']);
  const wide = (drawing, index) => `wider: ${WIDE_NAME}, ${fences(drawing)[index].width} px so its words fit`;
  const parted = drawn(block(`section ${WIDE_NAME}`, 'b : two'), drawn(block('b : two')).positions);
  assert.deepEqual(parted.saying, [wide(parted.drawing, 1), ...movedAfter([['b', 'a'], ['d', 'b']])]);
  const loose = textOf(['timeline', 'b : two', 'd : four']);
  const gathered = drawn(textOf(['timeline', `section ${WIDE_NAME}`, 'b : two', 'section december', 'd : four']), drawn(loose).positions);
  assert.deepEqual(gathered.saying, [wide(gathered.drawing, 0), `wider: december, ${fences(gathered.drawing)[1].width} px so its words fit`, ...movedAfter([['d', 'b']])]);
});

test('two moments parted by a section line stay where they stood when their fences have room: far enough across, or on rows apart', () => {
  const start = drawn(OCTOBER);
  const [, b, c, d] = start.positions;
  for (const moves of [[b, c, d].map(({ name, x, y }) => [name, x + 22, y]), [['b', b.x, b.y + 300], ['c', c.x, c.y + 300]]]) {
    const saved = drawn(OCTOBER, start.positions, moving(...moves)).positions;
    const parted = drawn(NOVEMBER, saved);
    assert.deepEqual([parted.saying, parted.positions.map(({ x, y }) => [x, y])], [[], saved.map(({ x, y }) => [x, y])]);
  }
});

test('the command draws again a timeline with a section line born between two moments whose names are short: no fence stands over another, and the moments that made room are said moved', () => {
  inDirectory((directory) => {
    const textPath = join(directory, 'road.holo.md');
    const block = (...born) => ['timeline', 'section ottobre', '17 ottobre : one event', ...born, '20 ottobre : one event', 'section novembre', '3 novembre : another'];
    writeFileSync(textPath, textOf(block()));
    printedBy(directory, textPath, '--no-png');
    writeFileSync(textPath, readFileSync(textPath, 'utf8').replace(block().join('\n'), block('section fine').join('\n')));
    const printed = printedBy(directory, textPath, '--no-png');
    const [october, end, november] = readZone(readFileSync(textPath, 'utf8')).zone.lines.map(({ line }) => line).filter(({ kind }) => kind === 'moment');
    const apart = (one, other) => other.x - other.fenceLeft - (one.x + one.width + one.fenceRight);
    assert.deepEqual([apart(october, end), apart(end, november)], [36, 36]);
    assert.deepEqual(printed.split('\n').filter((line) => line.startsWith('moved: ')), movedAfter([['20 ottobre', '17 ottobre'], ['3 novembre', '20 ottobre']]));
  });
});

test('the command draws again a timeline with a moment a --move put on another row, when a moment is born before it or a section is: the line passes under its words, and it and the ones after are said moved', () => {
  const block = (born = [], bornBefore = []) => ['timeline', 'section ottobre', '17 ottobre : prima bozza', ...bornBefore, '20 ottobre : esce', ...born, 'section novembre', '3 novembre : correzioni', '9 novembre : seconda'];
  const lowered = ['--move', '3 novembre', '420', '147', '--move', '9 novembre', '660', '67'];
  const [low, last] = movedAfter([['3 novembre', '25 ottobre'], ['9 novembre', '3 novembre']]);
  const cases = [
    [block(['25 ottobre : prova']), ['new: 25 ottobre, in a provisional place beside 20 ottobre', low, last]],
    [block([], ['section dal 20']), movedAfter([['20 ottobre', '17 ottobre'], ['3 novembre', '20 ottobre'], ['9 novembre', '3 novembre']])],
  ];
  for (const [changed, said] of cases) {
    inDirectory((directory) => {
      const textPath = join(directory, 'road.holo.md');
      writeFileSync(textPath, textOf(block()));
      printedBy(directory, textPath, '--no-png');
      printedBy(directory, textPath, '--no-png', ...lowered);
      writeFileSync(textPath, readFileSync(textPath, 'utf8').replace(block().join('\n'), changed.join('\n')));
      const printed = printedBy(directory, textPath, '--no-png');
      assert.deepEqual(printed.split('\n').filter((line) => /^(new|moved|wider): /.test(line)).sort(), [...said].sort());
      const saved = readZone(readFileSync(textPath, 'utf8')).zone.lines.map(({ line }) => line);
      assert.equal(saved.find(({ name }) => name === '3 novembre').y, 147);
      assert.match(printedBy(directory, textPath, '--no-png'), /^unchanged: /);
    });
  }
});

test('two moments parted by a section line stay where they stood when their fences touch, whatever the error of the sums', () => {
  const block = (...born) => textOf(['timeline', 'section x', 'a : one', ...born, 'b : two']);
  const start = drawn(block());
  const [a, b] = start.positions;
  for (const across of [0, 0.1, 0.7, 33.3]) {
    const saved = drawn(block(), start.positions, moving(['a', a.x + across, a.y], ['b', a.x + across + a.width + 36, b.y])).positions;
    const parted = drawn(block('section y'), saved);
    assert.deepEqual([parted.saying, parted.positions.map(({ x }) => x)], [[], saved.map(({ x }) => x)]);
  }
});

test('two fences that a --move brought one over the other stay so in the drawings after, also when a section line is born beside them, that parts only its own moments', () => {
  const block = (...born) => textOf(['timeline', 'section x', 'a : one', 'section y', 'b : two', ...born, 'c : three']);
  const start = drawn(block());
  const [, b, c] = start.positions;
  const near = drawn(block(), start.positions, moving(['b', b.x - 50, b.y], ['c', c.x - 50, c.y]));
  assert.equal(fencesCovering(near.drawing).length, 1);
  const again = drawn(block(), near.positions);
  assert.deepEqual([again.saying, again.positions], [[], near.positions]);
  const parted = drawn(block('section z'), near.positions);
  assert.deepEqual([parted.saying, placeOf(parted, 'b').x, fencesCovering(parted.drawing).length], [movedAfter([['c', 'b']]), b.x - 50, 1]);
});

test('a --move that puts the first moment of a section just born near the fence before it moves no other, and one of another moment leaves the fences to be parted', () => {
  const block = (...born) => textOf(['timeline', 'section x', 'a : one', ...born, 'b : two', 'c : three']);
  const start = drawn(block());
  const [a, b, c] = start.positions;
  const near = drawn(block('section y'), start.positions, moving(['b', b.x + 2, b.y]));
  assert.deepEqual([near.saying, near.positions.map(({ x }) => x)], [[], [a.x, b.x + 2, c.x]]);
  const parted = drawn(block('section y'), start.positions, moving(['c', c.x + 200, c.y]));
  assert.deepEqual([parted.saying, fencesCovering(parted.drawing)], [movedAfter([['b', 'a']]), []]);
});

test('a moment that a --move puts clear of the fence it left moves no other', () => {
  const text = (section) => textOf(['timeline', 'section october', 'a : one', ...section, 'b : two']);
  const start = drawn(text([]));
  const b = placeOf(start, 'b');
  const put = drawn(text(['section november']), start.positions, moving(['b', b.x + 200, b.y]));
  assert.deepEqual([put.saying, placeOf(put, 'a').x, placeOf(put, 'b').x], [[], placeOf(start, 'a').x, b.x + 200]);
  const passed = textOf(['timeline', 'section october', 'a : one', 'section november', 'b : two', 'c : three']);
  const { positions } = drawn(textOf(['timeline', 'section october', 'a : one', 'b : two', 'section november', 'c : three']));
  const [, second, third] = positions;
  const aside = drawn(passed, positions, moving(['b', second.x + 30, second.y]));
  assert.deepEqual([aside.saying, placeOf(aside, 'c').x], [[], third.x]);
});

test('a --move that alone brings the fence of its section over a moment is refused and moves no other out of the way, though the two stood nearer than usual', () => {
  const text = textOf(['timeline', 'section october', 'a : one', 'section november', 'b : two']);
  const near = drawnWithMove(text, 'b', -20);
  const a = placeOf(near, 'a');
  assert.throws(() => drawn(text, near.positions, moving(['a', a.x + 40, a.y])), /- card "two" crosses the border of fence "october"/);
});
