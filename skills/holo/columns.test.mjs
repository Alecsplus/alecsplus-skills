import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnLines, placeColumns, readColumnLines } from './columns.mjs';
import { bounds } from './thing-room.mjs';
import { NOTHING_GIVEN } from './pages-for-tests.mjs';

// Columns as plain as they come: boxes 10 high, 20 apart in a first drawing, each hanging on its middle. How near they
// may stand drawn again is what the text says (`room`), else as near as they stand.
const BOXES = {
  column: 'box',
  unbent: 'boxes have no arrow',
  kinds: ['box'],
  saves: 'boxes save where each box stands',
  columnsOf: ({ boxes }) => boxes.map(([name, width]) => ({ name, kind: 'box', width, height: 10, anchor: width / 2 })),
  naturalLefts: (read, columns) => columns.reduce((lefts, column, index) => [...lefts, index === 0 ? 0 : lefts[index - 1] + columns[index - 1].width + 20], []),
  leftIn: (column, box) => box.x - (column.width - box.width) / 2,
  startOf: (boxes) => Math.min(...boxes.map(({ x }) => x)),
  rowOfNew: ({ rows, index, highest }) => rows.slice(0, index).findLast((row) => row !== undefined) ?? highest,
  roomOf: ({ room }, { columns, gaps }) => room ?? { least: gaps, fixed: columns.map(() => true), said: [] },
  layOut: (read, columns) => ({ columns, box: bounds(columns.map(({ x, y, width, height }) => ({ x, y, width, height }))) }),
};
const placesOf = ({ columns }) => columns.map(({ name, x, y }) => [name, x, y]);
const savedAt = (...boxes) => new Map(boxes.map(([name, x, y, width]) => [name, { kind: 'box', x, y, width, height: 10 }]));

test('a first drawing puts the columns where the text alone puts them, the top left corner of the block at `at`, or where the page saw it, and the title on that corner', () => {
  const read = { boxes: [['a', 30], ['b', 50]] };
  const first = placeColumns(BOXES, read, { at: { x: 100, y: 200 }, given: NOTHING_GIVEN });
  assert.deepEqual(placesOf(first), [['a', 100, 200], ['b', 150, 200]]);
  assert.deepEqual([first.beneathTitle, first.said], [{ x: 100, y: 200, labels: [] }, []]);
  const seen = placeColumns(BOXES, read, { stood: { x: 10, y: 20, width: 80, height: 10 }, shift: { x: 5, y: 0 }, given: NOTHING_GIVEN });
  assert.deepEqual(placesOf(seen), [['a', 15, 20], ['b', 65, 20]]);
});

test('drawn again a column stands where it was saved, as far as the page shifts it; a new one stands beside its neighbour as far as a first drawing puts them and at its height, the first beside the one after; and the drawing says which are new', () => {
  const read = { boxes: [['z', 30], ['a', 30], ['b', 50], ['c', 20]] };
  const again = placeColumns(BOXES, read, { before: savedAt(['a', 13.37, 7, 30], ['c', 500, 40, 20]), shift: { x: 0.1, y: 0 }, given: NOTHING_GIVEN });
  const [z, a, b, c] = again.columns;
  assert.deepEqual([a.x, a.y, c.x, c.y], [13.37 + 0.1, 7, 500 + 0.1, 40]);
  assert.ok(Math.abs(b.x - (a.x + a.width + 20)) < 1e-9 && Math.abs(a.x - (z.x + z.width + 20)) < 1e-9);
  assert.deepEqual([z.y, b.y], [7, 7]);
  assert.deepEqual(again.said, ['new: z, in a provisional place beside a', 'new: b, in a provisional place beside a']);
});

test('a new column stands on the row its kind says, given the rows of the ones before it, new ones placed, and the top row of the ones saved', () => {
  const read = { boxes: [['z', 20], ['a', 20], ['b', 20], ['c', 20]] };
  const again = placeColumns(BOXES, read, { before: savedAt(['a', 0, 40, 20], ['c', 80, 7, 20]), given: NOTHING_GIVEN });
  assert.deepEqual(again.columns.map(({ y }) => y), [7, 40, 40, 7]);
});

test('where two neighbours stand nearer than they need, the left one moves away to the left unless it is fixed, else the right one to the right, each pushing the ones beyond it as far as needed: one far enough does not move', () => {
  const boxes = [['a', 20], ['b', 20], ['c', 20], ['d', 20], ['e', 20]];
  const before = savedAt(['a', 0, 0, 20], ['b', 40, 0, 20], ['c', 80, 0, 20], ['d', 120, 0, 20], ['e', 200, 0, 20]);
  const room = { least: [40, 60, 60, 60], fixed: [false, false, true, false, false], said: ['wider: c, 20 px so its words fit'] };
  const spread = placeColumns(BOXES, { boxes, room }, { before, given: NOTHING_GIVEN });
  assert.deepEqual(placesOf(spread).map(([name, x]) => [name, x]), [['a', -20], ['b', 20], ['c', 80], ['d', 140], ['e', 200]]);
  assert.deepEqual(spread.said, ['wider: c, 20 px so its words fit']);
  const right = placeColumns(BOXES, { boxes, room: { ...room, fixed: boxes.map(() => true) } }, { before, given: NOTHING_GIVEN });
  assert.deepEqual(placesOf(right).map(([, x]) => x), [0, 40, 100, 160, 220]);
});

test('a column is said moved when it moves for more than the lines of what grew tell, not when it stays where those lines alone would move it', () => {
  const boxes = [['a', 20], ['b', 20], ['c', 20]];
  const before = savedAt(['a', 0, 0, 20], ['b', 40, 0, 20], ['c', 80, 0, 20]);
  const room = { least: [40, 50], leastSaid: [30, 50], fixed: [true, false, true], said: [] };
  const again = placeColumns(BOXES, { boxes, room }, { before, given: NOTHING_GIVEN });
  assert.deepEqual(placesOf(again).map(([, x]) => x), [0, 40, 90]);
  assert.deepEqual(again.said, ['moved: c, in a provisional place beside b']);
});

test('with the corner of the whole block given, a column is said moved when it stands elsewhere than the box saved, carried with the corner of the block the page saw there, puts it: for a new one too, not for one that grew at the corner; with no block seen, only what spreads is', () => {
  const before = savedAt(['a', 0, 0, 20], ['b', 40, 0, 20]);
  const stood = { x: 0, y: 0, width: 60, height: 10 };
  const saidWith = (boxes, options) => placeColumns(BOXES, { boxes }, { before, stood, given: NOTHING_GIVEN, ...options }).said;
  const [boxes, corner] = [[['a', 20], ['b', 20]], { x: 100, y: 50 }];
  assert.deepEqual(saidWith(boxes, { shift: corner, cornerGiven: corner }), []);
  assert.deepEqual(saidWith(boxes, { shift: { x: 100, y: 57 }, cornerGiven: corner }), ['moved: a, in a provisional place beside b', 'moved: b, in a provisional place beside a']);
  assert.deepEqual(saidWith([['n', 20], ...boxes], { shift: { x: 140, y: 50 }, cornerGiven: corner }), ['moved: a, in a provisional place beside n', 'moved: b, in a provisional place beside a', 'new: n, in a provisional place beside a']);
  assert.deepEqual(saidWith([['a', 30], ['b', 20]], { shift: { x: 105, y: 50 }, cornerGiven: corner }), []);
  assert.deepEqual(saidWith(boxes, { shift: { x: 140, y: 50 }, cornerGiven: corner, stood: undefined }), []);
});

test('how near the columns may stand is asked with where each stands before any moves away, a new one too, and where the last --move of it puts it after', () => {
  const asked = [];
  const kind = { ...BOXES, roomOf: (read, { columns, gaps }) => { asked.push(...columns.map(({ name, x, y, put }) => [name, x, y, put])); return { least: gaps.map(() => 70), fixed: columns.map(() => true), said: [] }; } };
  const moves = [[1, 2], [300, 5]].map(([x, y]) => ({ name: 'b', x, y, size: [] }));
  placeColumns(kind, { boxes: [['a', 20], ['b', 20], ['c', 20]] }, { before: savedAt(['a', 0, 7, 20], ['b', 50, 9, 20]), given: { moves, bends: [] } });
  assert.deepEqual(asked, [['a', 0, 7, undefined], ['b', 50, 9, { x: 300, y: 5 }], ['c', 90, 9, undefined]]);
});

test('a column that grew stands from where the drawing before put it as its columns say: a box from its middle', () => {
  const again = placeColumns(BOXES, { boxes: [['a', 40]] }, { before: savedAt(['a', 100, 0, 20]), given: NOTHING_GIVEN });
  assert.deepEqual(placesOf(again), [['a', 90, 0]]);
});

test('a --move puts a column where it says, after it made room, and what a refusal says to fix is the --move, else the saved place unless the command spoils it', () => {
  const read = { boxes: [['a', 20], ['b', 20]] };
  const before = savedAt(['a', 0, 0, 20], ['b', 40, 0, 20]);
  const moved = placeColumns(BOXES, read, { before, given: { moves: [{ name: 'b', x: 300, y: 5, size: [] }], bends: [] } });
  assert.deepEqual(placesOf(moved), [['a', 0, 0], ['b', 300, 5]]);
  assert.deepEqual(moved.columns.map(({ placed }) => placed), [undefined, '--move b 300 5']);
  const kept = placeColumns(BOXES, read, { before, given: NOTHING_GIVEN });
  assert.deepEqual(kept.columns.map(({ placed }) => placed), ['the position of a (--move a <x> <y>)', 'the position of b (--move b <x> <y>)']);
  const whole = placeColumns(BOXES, read, { before, given: NOTHING_GIVEN, movedBy: '--move T 1 2' });
  assert.deepEqual(whole.columns.map(({ placed }) => placed), ['--move T 1 2', '--move T 1 2']);
});

test('a bend, and a size for a column, are refused, saying what the columns take', () => {
  const read = { boxes: [['a', 20]] };
  assert.throws(() => placeColumns(BOXES, read, { given: { moves: [], bends: [{ from: 'a', to: 'a', points: [] }] } }), /draw\.mjs did not bend anything: boxes have no arrow/);
  assert.throws(() => placeColumns(BOXES, read, { given: { moves: [{ name: 'a', x: 1, y: 1, size: [9] }], bends: [] } }), /draw\.mjs did not move anything: "a" is a box: it takes x and y/);
});

test('the lines of the columns read back as they were written, each name as the block calls it now; a line of another kind, or with no box, is a problem by its index', () => {
  const columns = [{ name: 'a', kind: 'box', x: 1.5, y: 2, width: 3, height: 4, anchor: 1.5 }];
  const lines = columnLines(columns);
  assert.deepEqual(lines, [{ name: 'a', kind: 'box', x: 1.5, y: 2, width: 3, height: 4 }]);
  assert.deepEqual(readColumnLines(lines, (name) => `T.${name}`, BOXES), { positions: new Map([['T.a', { kind: 'box', x: 1.5, y: 2, width: 3, height: 4 }]]), problems: [] });
  const wrong = [{ kind: 'arrow', from: 'a', to: 'b' }, { name: 'a', kind: 'box', x: 1, y: 2 }, null, { name: '', kind: 'box', x: 1, y: 2, width: 3, height: 4 }];
  assert.deepEqual(readColumnLines(wrong, undefined, BOXES), {
    positions: undefined,
    problems: [
      { index: 0, problem: 'boxes save where each box stands' },
      { index: 1, problem: 'it needs "x", "y", "width" and "height" as numbers' },
      { index: 2, problem: 'boxes save where each box stands' },
      { index: 3, problem: 'boxes save where each box stands' },
    ],
  });
});

test('what the words of a column ask, and how far a fence goes on its two sides, are saved with its box and read back, and a line where one is not a number is a problem', () => {
  const remembered = { asks: 76, fenceLeft: 18, fenceRight: 40 };
  const lines = columnLines([{ name: 'a', kind: 'box', x: 1, y: 2, width: 3, height: 4, anchor: 1.5, ...remembered }, { name: 'b', kind: 'box', x: 9, y: 2, width: 3, height: 4, anchor: 1.5 }]);
  assert.deepEqual(lines[1], { name: 'b', kind: 'box', x: 9, y: 2, width: 3, height: 4 });
  assert.deepEqual(readColumnLines(lines, undefined, BOXES).positions.get('a'), { kind: 'box', x: 1, y: 2, width: 3, height: 4, ...remembered });
  for (const key of Object.keys(remembered)) {
    assert.deepEqual(readColumnLines([{ ...lines[0], [key]: 'far' }], undefined, BOXES).problems, [{ index: 0, problem: `its "${key}" is a number` }]);
  }
});
