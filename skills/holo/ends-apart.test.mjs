import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowPaths, pathsApart } from './arrow-ends.mjs';
import { curveThrough } from './curve.mjs';
import { drawnLine } from './drawn-line.mjs';
import { drawn } from './drawings-for-tests.mjs';
import { FIGURES } from './figures.mjs';
import { drawText } from './flowchart-page.mjs';
import { holo } from './holo.mjs';
import { textOf } from './texts-for-tests.mjs';

const card = (name) => ({ name, kind: 'card', text: name, parent: null, style: {} });
const database = (name) => ({ ...card(name), kind: 'figure', figure: FIGURES.database.strokes });
const boxAt = (x, y, width = 100, height = 60) => ({ x, y, width, height });
const partedPaths = (arrows, things, boxes) => pathsApart(arrowPaths(arrows, things, boxes), arrows, things, boxes);
/** Where the arrows from the boxes `starts` to `thing`, in `box`, pass; `more` is what each arrow has besides, by its place. */
function pathsInto(thing, box, starts, more = {}) {
  const names = starts.map((_, index) => `from${index}`);
  const boxes = new Map([[thing.name, box], ...names.map((name, index) => [name, starts[index]])]);
  return partedPaths(names.map((from, index) => ({ from, to: thing.name, ...more[index] })), [thing, ...names.map(card)], boxes);
}
const nearest = (one, other) => Math.min(...one.flatMap(([x, y]) => other.map(([otherX, otherY]) => Math.hypot(x - otherX, y - otherY))));
const NEAR = [boxAt(0, 300), boxAt(0, 380)];

test('two arrows that come side by side to a thing from two things near each other land apart on its side, in the order they come, and stay apart all their way', () => {
  for (const thing of [card('T'), database('T')]) {
    const [upper, lower] = pathsInto(thing, boxAt(600, 100, 120, 96), NEAR);
    assert.ok(lower.at(-1)[1] - upper.at(-1)[1] >= 22, `${thing.kind}: ${JSON.stringify([upper, lower])}`);
    assert.ok(nearest(drawnLine(upper), drawnLine(lower)) >= 20, thing.kind);
  }
});

test('the ends that move stand about where the two ends stood', () => {
  const [upper, lower] = pathsInto(card('T'), boxAt(600, 100, 120, 96), NEAR).map((path) => path.at(-1));
  const alone = NEAR.map((start) => pathsInto(card('T'), boxAt(600, 100, 120, 96), [start])[0].at(-1));
  assert.ok(Math.abs((upper[1] + lower[1]) - (alone[0][1] + alone[1][1])) <= 2);
  assert.deepEqual([upper[0], lower[0]], alone.map(([x]) => x));
});

test('more arrows than the side has room for share it, each on it', () => {
  const box = boxAt(600, 100, 120, 40);
  const ends = pathsInto(card('T'), box, Array.from({ length: 5 }, (_, index) => boxAt(0, 60 + index * 30, 100, 20))).map((path) => path.at(-1));
  ends.forEach(([x, y]) => assert.ok(x === box.x && y >= box.y && y <= box.y + box.height, JSON.stringify(ends)));
  ends.slice(1).forEach(([, y], index) => assert.ok(y - ends[index][1] >= 5, JSON.stringify(ends)));
});

test('two arrows that come from apart, or two from the same thing, land where they land alone', () => {
  const box = boxAt(600, 100, 120, 96);
  const apart = [boxAt(300, -100), boxAt(300, 340)];
  assert.deepEqual(pathsInto(card('T'), box, apart), apart.map((start) => pathsInto(card('T'), box, [start])[0]));
  const boxes = new Map([['T', box], ['A', NEAR[0]]]);
  const [one, other] = partedPaths([{ from: 'A', to: 'T' }, { from: 'A', to: 'T' }], [card('T'), card('A')], boxes).map((path) => path.at(-1));
  assert.ok(Math.hypot(one[0] - other[0], one[1] - other[1]) < 20);
});

// A thing above T, on its left, and one on its right.
const ABOVE = new Map([['T', boxAt(300, 600, 100, 90)], ['A', boxAt(245, 100)], ['B', boxAt(355, 100)]]);
const ABOVE_THINGS = [database('T'), card('A'), card('B')];

test('an arrow that arrives at a thing and one that leaves it side by side end apart on it, and their lines touch nowhere', () => {
  const arrows = [{ from: 'A', to: 'T' }, { from: 'T', to: 'B' }];
  const [arriving, leaving] = partedPaths(arrows, ABOVE_THINGS, ABOVE);
  assert.ok(leaving[0][0] - arriving.at(-1)[0] >= 22, JSON.stringify([arriving, leaving]));
  assert.ok(nearest(drawnLine(arriving), drawnLine(leaving)) >= 10, JSON.stringify([arriving, leaving]));
});

test('an arrow with bends ends apart from one beside it, and still passes its bends', () => {
  const arrows = [{ from: 'A', to: 'T' }, { from: 'T', to: 'B', bends: [[370, 400]] }];
  const [arriving, leaving] = partedPaths(arrows, ABOVE_THINGS, ABOVE);
  assert.deepEqual(leaving.slice(1), arrowPaths(arrows, ABOVE_THINGS, ABOVE)[1].slice(1));
  assert.ok(leaving[0][0] - arriving.at(-1)[0] >= 22, JSON.stringify([arriving, leaving]));
});

test('two arrows that leave a thing side by side start where they start alone', () => {
  const arrows = [{ from: 'T', to: 'A' }, { from: 'T', to: 'B' }];
  assert.deepEqual(partedPaths(arrows, ABOVE_THINGS, ABOVE), arrowPaths(arrows, ABOVE_THINGS, ABOVE));
});

test('in a first drawing an arrow that arrives at a thing and one a detour turns as it leaves it do not run one along the other', () => {
  const { elements, text } = drawn(textOf('subgraph archive["the archive"]', 'menus[("the menus<br>of the week")]', 'recipes[("the recipes<br>of the bakery")]', 'end',
    'riders@{ shape: cloud, label: "the riders<br>on their bikes" }', 'subgraph shop["the shop"]', 'menu["Ada<br>writes the menu<br>on the board"]', 'order["Ada<br>takes the order<br>at the counter"]',
    'oven["Bruno<br>bakes it, checks it<br>and says when it is ready"]', 'end', 'menus -.->|reads| menu', 'menu -->|sends the menu| riders', 'riders -->|bring an order| order',
    'recipes -.->|reads all| order', 'order -->|the order| oven', 'recipes -.->|reads all| oven'));
  const lines = elements.filter(({ type }) => type === 'arrow').map(({ x, y, points }) => curveThrough(points.map(([alongX, alongY]) => [x + alongX, y + alongY])));
  const [arriving, leaving] = [['menu', 'riders'], ['riders', 'order']].map(([from, to]) => text.arrows.findIndex((arrow) => arrow.from === from && arrow.to === to));
  assert.ok(text.arrows[leaving].bends.length > 0);
  assert.ok(nearest(lines[arriving], lines[leaving]) >= 16, String(nearest(lines[arriving], lines[leaving])));
});

test('on the page the ends of two arrows stand apart, two that arrive as one that arrives and one that leaves, but not when the line of one would so pass over a thing', () => {
  for (const [from, to] of [['T', 'B'], ['B', 'T']]) {
    const arrows = [{ from: 'A', to: 'T', bends: [] }, { from, to, bends: [] }];
    const drawnWith = (more) => {
      const boxes = new Map([...ABOVE, ...more]);
      const things = [...ABOVE_THINGS, ...[...more.keys()].map(card)];
      const page = drawText({ things, arrows }, { boxes, legends: [] }, () => holo({ says: 'a', sources: ['a:1'] }));
      const drawnArrows = page.drawingFor('topic.excalidraw', page.crossings()).elements.filter(({ type }) => type === 'arrow');
      const [end, otherEnd] = drawnArrows.map(({ x, points }, index) => x + points.at(arrows[index].to === 'T' ? -1 : 0)[0]);
      return { crossings: page.crossings(), apart: otherEnd - end };
    };
    const open = drawnWith(new Map());
    assert.ok(open.apart >= 22, String(open.apart));
    // A card whose side stands between the line of the arrow from A and where that line would stand apart.
    const [aimed, parted] = [arrowPaths, partedPaths].map((paths) => drawnLine(paths(arrows, ABOVE_THINGS, ABOVE)[0]).find(([, y]) => y > 560)[0]);
    const closed = drawnWith(new Map([['C', boxAt((aimed + parted) / 2 - 100, 500, 100, 70)]]));
    assert.deepEqual(closed.crossings, [], `${from} to ${to}`);
    assert.ok(closed.apart < 22, String(closed.apart));
  }
});

test('two arrows that come side by side from inside a fence to the fence land apart on its border', () => {
  const box = boxAt(0, 0, 900, 300);
  const fence = { ...card('F'), kind: 'fence' };
  const [upper, lower] = pathsInto(fence, box, [boxAt(40, 100, 100, 30), boxAt(40, 140, 100, 30)], {}).map((path) => path.at(-1));
  assert.deepEqual([upper[0], lower[0]], [box.x, box.x]);
  assert.ok(lower[1] - upper[1] >= 24, JSON.stringify([upper, lower]));
  // Near the middle of the long fence, still on the side they reach.
  const above = pathsInto(fence, box, [boxAt(150, 60, 12, 30), boxAt(164, 60, 12, 30)], {}).map((path) => path.at(-1));
  assert.deepEqual(above.map(([, y]) => y), [box.y, box.y]);
  assert.ok(above[1][0] - above[0][0] >= 24, JSON.stringify(above));
});
