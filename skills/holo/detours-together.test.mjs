import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowPaths } from './arrow-ends.mjs';
import { convexMeet } from './convex.mjs';
import { detoured, detoursAround } from './detours.mjs';
import { detouredTogether } from './detours-together.mjs';
import { drawnLine } from './drawn-line.mjs';
import { drawn } from './drawings-for-tests.mjs';
import { distance, lengthOf, passingOver, strokesOf } from './strokes.mjs';
import { textAlong } from './texts-for-tests.mjs';

// A above C, 350 px apart, and the two arrows between them: straight, they run side by side, the one that goes down on the right; alone, one runs from middle to middle.
const boxes = new Map([['A', { x: 0, y: 0, width: 100, height: 50 }], ['C', { x: 0, y: 400, width: 100, height: 50 }]]);
const [down, up] = [{ from: 'A', to: 'C', bends: [] }, { from: 'C', to: 'A', bends: [] }];
const isStraight = ({ bends }) => bends.length === 0;
const linesOf = (arrows) => {
  const inOrder = arrows.filter(isStraight).sort((one, other) => (one.from < other.from ? 1 : 0) - (other.from < one.from ? 1 : 0));
  const shiftOf = (arrow) => (isStraight(arrow) ? (inOrder.indexOf(arrow) - (inOrder.length - 1) / 2) * 34 : 0);
  return arrows.map((arrow) => {
    const [above, below] = [[50 + shiftOf(arrow), 50], [50 + shiftOf(arrow), 400]];
    return drawnLine(arrow.from === 'A' ? [above, ...arrow.bends, below] : [below, ...arrow.bends, above]);
  });
};
// Down the page across the arrow that goes up, whichever side of the middle that one bows to.
const across = { ...down, bends: [[0, 150], [100, 300]] };
const isAcross = ({ bends }) => String(bends) === String(across.bends);
const together = (arrows, crossingsWith, fixed, places = boxes) => detouredTogether(arrows, places, crossingsWith, linesOf, fixed);
const nothing = () => [];

const farFromEnds = (line) => strokesOf(line).filter((stroke) => stroke.every((point) => [line[0], line.at(-1)].every((end) => distance(point, end) >= 24)));
const doAnyMeet = (strokes, others) => strokes.some((stroke) => others.some((another) => convexMeet(stroke, another)));
const areCut = (one, other) => doAnyMeet(farFromEnds(one), farFromEnds(other));
const areTheyCut = (arrows) => { const [one, other] = linesOf(arrows); return areCut(one, other); };

test('two opposite arrows of which one turned alone brings the other over the thing are turned around it together', () => {
  // Under the arrow that goes down, and under the other as soon as that one, left alone, comes back to the middle.
  const places = new Map([...boxes, ['B', { x: 40, y: 70, width: 60, height: 40 }]]);
  const page = (arrows) => linesOf(arrows).flatMap((line, index) => (passingOver(line)(places.get('B'))
    ? [{ from: arrows[index].from, to: arrows[index].to, over: { kind: 'thing', name: 'B' } }] : []));
  const alone = detoured([down, up], places, page, linesOf);
  assert.equal(page(alone).length, 1);
  const turned = together(alone, page, [], places);
  assert.deepEqual(page(turned), []);
  assert.ok(turned.every(({ bends }) => bends.length > 0) && !areTheyCut(turned), JSON.stringify(turned));
});

test('two opposite arrows the bends of one bring across the other take the two shortest ways that do not cut each other', () => {
  assert.ok(areTheyCut([across, up]));
  const parted = together([across, up], nothing);
  assert.ok(!areTheyCut(parted), JSON.stringify(parted));
  const lengthOfBoth = (arrows) => linesOf(arrows).reduce((sum, line) => sum + lengthOf(line), 0);
  assert.ok(lengthOfBoth(parted) <= lengthOfBoth([down, up]), JSON.stringify(parted));
  const [[, middle], [, middleOfOther]] = linesOf(parted).map((line) => strokesOf(line)[Math.floor(line.length / 2)]);
  assert.ok(distance(middle, middleOfOther) > 16, JSON.stringify(parted));
  const overUnlessStraight = (arrows) => arrows.filter((arrow) => !isAcross(arrow) && !isStraight(arrow)).map(({ from, to }) => ({ from, to, over: { kind: 'thing', name: 'B' } }));
  assert.deepEqual(together([across, up], overUnlessStraight), [down, up]);
});

test('two opposite arrows that cut each other go around what is written where they would run with no bends, but for a label of theirs, which moves with them', () => {
  const box = { x: 0, y: 100, width: 100, height: 20 };
  const besideWritten = (over) => {
    const page = (arrows) => (arrows.every(isStraight) ? [{ from: 'A', to: 'C', over: { ...over, box } }] : []);
    const around = detoursAround(boxes.get('A'), boxes.get('C'), box).map(String);
    return together([across, up], page).filter(({ bends }) => bends.length > 0).every(({ bends }) => around.includes(String(bends)));
  };
  assert.ok(besideWritten({ kind: 'label', from: 'A', to: 'B', label: 'reads' }));
  assert.ok(besideWritten({ kind: 'fence name', fence: 'F' }));
  assert.ok(!besideWritten({ kind: 'label', from: 'C', to: 'A', label: 'answers' }));
});

test('an arrow is not made longer by more than half to stop cutting the other, and is as long as it takes to free a thing', () => {
  const [longest] = linesOf([across]).map((line) => 1.6 * lengthOf(line));
  // Every way but those the two have now passes over something, unless it is a long one.
  const isAsNow = (arrow) => isAcross(arrow) || (arrow.from === 'C' && isStraight(arrow));
  const shortOnesOver = (over) => (arrows) => arrows.filter((arrow) => !isAsNow(arrow) && lengthOf(linesOf([arrow])[0]) < longest)
    .map(({ from, to }) => ({ from, to, over }));
  const overLabel = shortOnesOver({ kind: 'label', from: 'A', to: 'B', label: 'reads', box: { x: -150, y: 200, width: 400, height: 20 } });
  assert.deepEqual(together([across, up], overLabel), [across, up]);
  const places = new Map([...boxes, ['B', { x: -150, y: 200, width: 400, height: 20 }]]);
  const overThing = { kind: 'thing', name: 'B' };
  const page = (arrows) => [...shortOnesOver(overThing)(arrows), ...arrows.filter(isAcross).map(({ from, to }) => ({ from, to, over: overThing }))];
  const turned = together([across, up], page, [], places);
  assert.deepEqual(page(turned), []);
  assert.ok(!areTheyCut(turned) && lengthOf(linesOf(turned)[0]) >= longest, JSON.stringify(turned));
});

test('two opposite arrows that pass over no thing and cut each other nowhere, or only by their heads, stay the very same, and so does a pair with no two ways clean together', () => {
  const beside = { ...down, bends: [[150, 225]] };
  for (const pair of [[down, up], [beside, up]]) assert.ok(together(pair, nothing).every((arrow, index) => arrow === pair[index]));
  const byTheHead = { ...down, bends: [[40, 60], [150, 225]] };
  assert.ok(doAnyMeet(...linesOf([byTheHead, up]).map((line) => strokesOf(line).slice(1, -1))));
  assert.deepEqual(together([byTheHead, up], nothing), [byTheHead, up]);
  const newOver = { from: 'A', to: 'C', over: { kind: 'fence name', fence: 'F', box: { x: 0, y: 200, width: 60, height: 20 } } };
  const bringing = (arrows) => (arrows.includes(across) && arrows.includes(up) ? [] : [newOver]);
  assert.deepEqual(together([across, up], bringing), [across, up]);
  const crossed = [[[0, 50], [100, 400]], [[0, 400], [100, 50]]];
  const crossedWhenStraight = (arrows) => linesOf(arrows).map((line, index) => (isStraight(arrows[index]) ? drawnLine(crossed[arrows[index].from === 'A' ? 0 : 1]) : line));
  assert.deepEqual(detouredTogether([down, up], boxes, nothing, crossedWhenStraight), [down, up]);
});

test('of the ways two opposite arrows could take together the whole page judges the thirty shortest at most', () => {
  let refused = 0;
  const elsewhere = { from: 'D', to: 'E', bends: [] };
  const refusing = (arrows) => {
    const isNew = arrows.includes(elsewhere) && !arrows.includes(across);
    refused += isNew ? 1 : 0;
    return isNew ? [{ from: 'D', to: 'E', over: { kind: 'thing', name: 'B' } }] : [];
  };
  assert.deepEqual(together([across, up, elsewhere], refusing), [across, up, elsewhere]);
  // And once more with no bends, to know what is in their way.
  assert.equal(refused, 31);
});

test('an arrow the command bent stays, and the other is turned; both stay when the command bent both', () => {
  const [kept, turned] = together([across, up], nothing, [across]);
  assert.ok(kept === across && turned.bends.length > 0 && !areTheyCut([kept, turned]), JSON.stringify([kept, turned]));
  assert.deepEqual(together([across, up], nothing, [across, up]), [across, up]);
});

test('two opposite arrows are not parted by bringing one of them across a third between the same two things', () => {
  const lines = linesOf(together([down, up, { ...down, bends: [[-20, 100]] }], nothing));
  assert.ok(!areCut(lines[0], lines[1]) && !areCut(lines[2], lines[1]));
});

test('two opposite arrows are not parted by bringing one of them along an arrow to another thing', () => {
  const parted = together([across, up], nothing);
  const [ofParted] = linesOf(parted);
  // From C to D, where the arrow that goes down to C would run.
  const leaving = { from: 'C', to: 'D', bends: [] };
  const withLeaving = (arrows) => {
    const others = arrows.filter((arrow) => arrow !== leaving);
    const lines = linesOf(others);
    return arrows.map((arrow) => (arrow === leaving ? [...ofParted].reverse() : lines[others.indexOf(arrow)]));
  };
  const turned = detouredTogether([across, up, leaving], boxes, nothing, withLeaving);
  assert.ok(!areTheyCut(turned.slice(0, 2)) && turned[2] === leaving, JSON.stringify(turned));
  assert.notDeepEqual(turned[0], parted[0]);
});

test('the drawing of a text with an arrow bent across the one that comes back has the two side by side', () => {
  const { text: { arrows, things }, places, crossings } = drawn(textAlong('LR', 'order["Ordine"]', 'subgraph house["Casa"]', 'counter["Banco"]', 'workshop["il laboratorio"]', 'end',
    'counter --> order', 'order -->|consegna| counter', 'workshop --> order'));
  const [comes, goes] = arrowPaths(arrows, things, places.boxes).map(drawnLine);
  assert.ok(!areCut(comes, goes), JSON.stringify(arrows.map(({ bends }) => bends)));
  assert.deepEqual(crossings, []);
});
