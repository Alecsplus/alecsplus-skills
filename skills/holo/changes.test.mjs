// What a flowchart says of where its things stand (changes.mjs), as the lines the command says: each scene is a text, the boxes the drawing
// before has, and the --move of the command.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPage } from './blocks.mjs';
import { carriedRigid, changesOf } from './changes.mjs';
import { readHoloText } from './holo-text.mjs';
import { newPageOf, savedAndReadBack } from './drawings-for-tests.mjs';
import { roomForNames } from './fence-names.mjs';
import { cornerOf, positionLines } from './flowchart-positions.mjs';
import { placeAgain } from './place-again.mjs';
import { textOf } from './texts-for-tests.mjs';

const TWO_LINES = 'the store keeps<br>every night';
const LONG = 'the store keeps every night of the year';
const card = (x, y, width = 120, height = 54.5) => ({ kind: 'card', x, y, width, height });
const fence = (x, y, width, height) => ({ kind: 'fence', x, y, width, height });

/** The page of the block `lines` drawn again from the boxes `saved`, by name, and its `legends`, with the `moves`, each `[name, x, y, ...size]`: `{ said, crossing, boxes }`, what it says of its things and of its arrows, and where the things stand. */
function drawnAgain(lines, { legends = [], ...saved }, ...moves) {
  const read = readHoloText(textOf(...lines));
  assert.deepEqual(read.problems, []);
  const before = positionLines(savedAndReadBack({ boxes: new Map(Object.entries(saved)), legends, arrows: [], crossings: [] }));
  const { positions, saying } = drawPage(read, {
    newPage: newPageOf(read), before: { lines: before.map((line, index) => ({ line, number: index + 1 })), problems: [] }, refuseBefore: (problems) => assert.deepEqual(problems, []),
    given: { moves: moves.map(([name, x, y, ...size]) => ({ name, x, y, size })), bends: [] }, svgPath: 't.svg',
  });
  const said = saying.filter((line) => !line.startsWith('crosses:')).map((line) => line.replace(/, [\d.]+ px/, '').replace(', in a provisional place', ''));
  return { said, crossing: saying.filter((line) => line.startsWith('crosses:')), boxes: new Map(positions.filter(({ kind }) => kind !== undefined).map((line) => [line.name, line])) };
}

const nameOfTwoLines = [`subgraph F["${TWO_LINES}"]`, 'A["row"]', 'B["row"]', 'end', 'C["row"]'];

test('a thing the command puts under the name of its fence comes down, and is said as what comes down with it is; one the command puts where nothing pushes it is not said', () => {
  const saved = { F: fence(20, 20, 260, 220), A: card(44, 94), B: card(44, 160), C: card(400, 94) };
  const { said, boxes } = drawnAgain(nameOfTwoLines, saved, ['A', 44, 40], ['C', 420, 90]);
  assert.ok(boxes.get('A').y > 40);
  assert.deepEqual([boxes.get('C').x, boxes.get('C').y], [420, 90]);
  assert.deepEqual(said, ['taller: F so what it holds fits', 'moved: A so the name of F has room', 'moved: B so the name of F has room']);
});

test('a fence saved narrower than its name and put somewhere by the command is said wider; what it holds, which keeps the middle, and what stands beside it are said moved, for its name', () => {
  const lines = [`subgraph F["${LONG}"]`, 'A["row"]', 'end', 'C["row"]'];
  const { said, boxes } = drawnAgain(lines, { F: fence(20, 20, 200, 130), A: card(44, 70), C: card(260, 70) }, ['F', 20, 20]);
  assert.equal(boxes.get('F').x, 20);
  assert.equal(boxes.get('A').x - 44, (boxes.get('F').width - 200) / 2);
  assert.deepEqual(said, ['wider: F so its words fit', 'moved: A so the name of F has room', 'moved: C so the name of F has room']);
});

test('a fence made wider for its name when drawn again says what stood beside it and the fence around it, each once, also when its own thing then comes down', () => {
  const lines = ['subgraph O["o"]', `subgraph F["${LONG}<br>and more"]`, 'A["row"]', 'end', 'C["row"]', 'end'];
  const { said } = drawnAgain(lines, { O: fence(0, 0, 420, 240), F: fence(20, 50, 200, 130), A: card(44, 90), C: card(270, 90) });
  assert.deepEqual(said, [
    'wider: O so what it holds fits', 'wider: F so its words fit', 'taller: F so what it holds fits',
    'moved: A so the name of F has room', 'moved: C so the name of F has room',
  ]);
});

test('a thing the command puts in a fence that then comes down for the name of the fence around it is said by its own name, beside the fence', () => {
  const lines = [`subgraph O["${TWO_LINES}"]`, 'subgraph F["f"]', 'A["row"]', 'B["row"]', 'end', 'end'];
  const saved = { O: fence(0, 0, 400, 240), F: fence(20, 40, 340, 140), A: card(44, 100), B: card(200, 100) };
  assert.deepEqual(drawnAgain(lines, saved).said, ['moved: F so the name of O has room']);
  assert.deepEqual(drawnAgain(lines, saved, ['A', 40, 100]).said, ['moved: F so the name of O has room', 'moved: A so the name of O has room']);
});

test('each thing said moved is said for what moved it: what the words of a card push is not said moved for the name that pushed the fence around both', () => {
  const lines = [`subgraph F["${LONG}"]`, 'A["row"]', 'end', 'subgraph G["g"]', 'C["one<br>two<br>three<br>four"]', 'D["low"]', 'end'];
  const { said } = drawnAgain(lines, { F: fence(20, 20, 168, 130), A: card(44, 70), G: fence(240, 20, 168, 230), C: card(264, 70), D: card(264, 160) });
  assert.deepEqual(said.filter((line) => line.startsWith('moved:')), ['moved: G so the name of F has room', 'moved: D so what is new or grew has room']);
});

test('a thing that the words of one above bring down and the name of a fence beside it pushes aside is said moved once, for the name', () => {
  const lines = ['T["row<br>row<br>row<br>row"]', 'C["row"]', `subgraph F["${LONG}"]`, 'A["row"]', 'end'];
  const { said, boxes } = drawnAgain(lines, { T: card(260, 20), C: card(260, 170), F: fence(20, 120, 168, 200), A: card(44, 170) });
  assert.ok(boxes.get('C').x > 260 && boxes.get('C').y > 170, JSON.stringify(boxes.get('C')));
  assert.deepEqual(said.filter((line) => line.startsWith('moved: C')), ['moved: C so the name of F has room']);
});

test('what a fence holds is said moved for the name of the fence beside it when that name made the fence around both wider, and the command puts that one where it stood', () => {
  const lines = ['subgraph O["o"]', 'A["row"]', `subgraph F["${LONG}"]`, 'B["row"]', 'end', 'end'];
  const { said, boxes } = drawnAgain(lines, { O: fence(20, 20, 216, 280), A: card(44, 70), F: fence(44, 150, 168, 126), B: card(68, 198) }, ['O', 20, 20]);
  assert.ok(boxes.get('O').x === 20 && boxes.get('A').x > 44);
  assert.ok(said.includes('moved: A so the name of F has room'), said.join('\n'));
});

test('a thing placed anew because its words grew, which the name of a fence then moves, is said moved once', () => {
  const lines = [`subgraph F["${TWO_LINES}"]`, 'B["the row of the night"]', 'X["x"]', 'Y["y"]', 'end', 'X --> Y'];
  const { said } = drawnAgain(lines, { F: fence(20, 20, 420, 360), B: card(44, 160, 60), X: card(120, 64, 60), Y: card(120, 300, 60) });
  assert.deepEqual(said, [
    'taller: F so what it holds fits', 'wider: B so its words fit', 'moved: X so the name of F has room', 'moved: Y so the name of F has room', 'moved: B at the bottom of F',
  ]);
});

test('a thing placed anew because its words grew, to clear an arrow, that lands where it stood is said wider, not moved', () => {
  const lines = ['subgraph F["f"]', 'A["the row of every night of the year"]', 'end', 'P["p"]', 'Q["q"]', 'P --> Q'];
  const saved = { F: fence(200, 200, 148, 129.5), A: card(224, 249, 100), P: card(140, 60, 60), Q: card(140, 500, 60) };
  const { said, crossing, boxes } = drawnAgain(lines, saved);
  assert.deepEqual([boxes.get('A').x, boxes.get('A').y, crossing], [224, 249, []]);
  assert.deepEqual(said, ['wider: F so what it holds fits', 'wider: A so its words fit']);
});

test('a thing under the name of its fence whose words grew is placed as a new one is, whatever the command puts, and the arrow that then passes over it is said, not refused', () => {
  const lines = [`subgraph F["${TWO_LINES}"]`, 'A["row<br>row"]', 'D["row"]', 'end', 'C["row"]', 'D --> C'];
  const saved = { F: fence(20, 20, 260, 230), A: card(44, 69), D: card(44, 160, 60), C: card(44, 600, 60) };
  for (const moves of [[], [['D', 44, 110]], [['C', 44, 610]]]) {
    const { said, crossing } = drawnAgain(lines, saved, ...moves);
    assert.ok(said.includes('moved: A at the bottom of F') && crossing.includes('crosses: arrow D → C over A'), [moves, ...said, ...crossing].join('\n'));
  }
});

test('a new thing is said new alone, with nothing of what it holds nor of the room its name takes', () => {
  const { said } = drawnAgain(['A["row"]', `subgraph F["${LONG}"]`, 'B["row"]', 'end'], { A: card(20, 20) });
  assert.deepEqual(said.map((line) => line.split(' ').slice(0, 2).join(' ')), ['new: F']);
  const around = drawnAgain(['subgraph G["g"]', `subgraph F["${TWO_LINES}"]`, 'A["row"]', 'B["row"]', 'end', 'end'], { F: fence(20, 60, 260, 122), A: card(44, 104) });
  assert.deepEqual(around.said, ['taller: F so what it holds fits', 'moved: A so the name of F has room', 'new: G around its things', 'new: B at the bottom of F']);
});

test('the entries of a legend that a fence made wider for its name pushes aside are said moved, each by its name', () => {
  const lines = [`subgraph F["${LONG}"]`, 'A["row"]', 'end', 'k["plum: a"]:::legend', 'j["blue: b"]:::legend'];
  const legends = [{ names: ['k', 'j'], x: 200, y: 70, width: 100 }];
  const { said } = drawnAgain(lines, { F: fence(20, 20, 150, 130), A: card(35, 70), legends });
  assert.deepEqual(said, ['wider: F so its words fit', 'moved: k so the name of F has room', 'moved: j so the name of F has room']);
});

test('what the words of a thing pushed or made larger is said, with no name that asks for room too: the thing, the fence around it, what stood below; what the command puts is not, but for the size its words gave it', () => {
  const lines = ['subgraph F["f"]', 'A["row<br>row<br>row<br>row"]', 'B["row"]', 'end', 'C["the row of the night"]'];
  const { said, boxes } = drawnAgain(lines, { F: fence(20, 20, 260, 200), A: card(44, 70), B: card(44, 140), C: card(400, 94, 60) }, ['C', 420, 94]);
  assert.ok(boxes.get('B').y > 140, 'pushed by the words of A');
  assert.deepEqual(said, ['taller: F so what it holds fits', 'taller: A so its words fit', 'wider: C so its words fit', 'moved: B so what is new or grew has room']);
});

test('a thing moved by a rule that gives no step for it stops holo by its name, with the whole block put by the command too: no reason is said that is not its own', () => {
  const text = readHoloText(textOf(...nameOfTwoLines)).blocks[0].diagram;
  const before = { boxes: new Map(Object.entries({ F: fence(20, 20, 260, 220), A: card(44, 54), B: card(44, 160), C: card(400, 94) })), legends: [], arrows: [] };
  const { places: placed, stood, steps, ...why } = placeAgain(text, before);
  const { places } = roomForNames(placed, text.things, []);
  const forgotten = { stood, steps: { before: steps, after: [] } };
  for (const expected of [forgotten, carriedRigid(forgotten, before, [], cornerOf(before, []))]) {
    assert.throws(() => changesOf(text.things, places, { ...why, ...expected, placed, moves: [] }), /"A" is not where it was expected, and nothing moved it/);
  }
});

test('a fence pushed with the fences and the things it holds, one in the other, is said once, by the outermost', () => {
  const lines = ['T["row<br>row<br>row<br>row"]', 'subgraph O["o"]', 'subgraph M["m"]', 'subgraph F["f"]', 'A["row"]', 'end', 'end', 'end'];
  const saved = { T: card(20, 20), O: fence(20, 120, 400, 300), M: fence(44, 170, 340, 230), F: fence(68, 220, 260, 150), A: card(92, 270) };
  assert.deepEqual(drawnAgain(lines, saved).said, ['taller: T so its words fit', 'moved: O so what is new or grew has room']);
});
