import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arrowEnds } from './arrow-ends.mjs';
import { curveThrough } from './curve.mjs';
import { readStrokes, strokesBox } from './figure-strokes.mjs';
import { FIGURES } from './figures.mjs';
import { CARD_COLOR } from './colors.mjs';
import { holo } from './holo.mjs';
import { distanceToOutline } from './outlines-for-tests.mjs';
import { CAPTION_SIZE, figureParts, measure } from './sizes.mjs';
import { footprint } from './thing-room.mjs';
import { arrow, named } from './things-for-tests.mjs';
import { says, sources, assertNotRefused, assertRefused } from './drawn-by-hand-for-tests.mjs';

const { strokes } = FIGURES.database;
const database = (text, style = {}) => ({ name: 'D', kind: 'figure', text, figure: strokes, parent: null, style });
const elementsOf = (page) => page.drawingFor('topic.excalidraw').elements;

// The elements of a database called `text`, drawn alone at (100, 200).
function drawnDatabase(text, options = {}) {
  const page = holo({ says, sources });
  page.figure(100, 200, strokes, text, { ...options, thing: named('D') });
  return elementsOf(page);
}

test('the strokes of a figure are read a line each, in their order: a shape is closed and filled, a curve is neither', () => {
  assert.deepEqual(readStrokes('\n  shape 0,0 10,0 5,8.5\n  curve 1,2 3,4\n').map(({ points, isFilled, isCurved }) => ({ points, isFilled, isCurved })), [
    { points: [[0, 0], [10, 0], [5, 8.5], [0, 0]], isFilled: true, isCurved: false },
    { points: [[1, 2], [3, 4]], isFilled: false, isCurved: true },
  ]);
  assert.deepEqual(strokesBox(readStrokes('shape 10,5 20,5 15,40\ncurve 2,30 18,30')), { x: 2, y: 5, width: 18, height: 35 });
});

test('a curve takes the room its line takes on the page, which swings out of its points', () => {
  const [swinging] = readStrokes('curve 30,20 30,80 90,80');
  const { x, y, width, height } = strokesBox([swinging]);
  assert.ok(x < 28 && x > 20 && y === 20 && height > 62 && x + width === 90, `${x} ${y} ${width} ${height}`);
});

test('an arrow to a figure drawn by a curve lands on the curve as the page draws it, not on the straight lines between its points', () => {
  const arch = readStrokes('curve 0,90 50,10 100,90');
  const things = [{ ...database('the arch'), figure: arch }, { name: 'A', kind: 'card', text: 'row', parent: null, style: {} }];
  const { width: wide, height: tall } = footprint(things[0]);
  const [[, end]] = arrowEnds([arrow('A', 'D')], things, new Map([['D', { x: 500, y: 300, width: wide, height: tall }], ['A', { x: 200, y: 280, width: 80, height: 50 }]]));
  const drawnLine = curveThrough(arch[0].points).map(([atX, atY]) => [500 + (wide - 100) / 2 + atX, 290 + atY]);
  assert.ok(distanceToOutline(drawnLine, end) <= 1, `${end} is ${distanceToOutline(drawnLine, end)} px from the arch`);
});

test('a line is straight and open; a circle, its centre and its radius, is a round form, closed and filled', () => {
  const [line, circle] = readStrokes('line 1,2 3,4 5,6\ncircle 50,40 30');
  assert.deepEqual([line.points, line.isFilled, line.isCurved], [[[1, 2], [3, 4], [5, 6]], false, false]);
  assert.deepEqual([circle.isFilled, circle.isCurved, circle.points[0]], [true, false, circle.points.at(-1)]);
  for (const [x, y] of circle.points) assert.ok(Math.abs(Math.hypot(x - 50, y - 40) - 30) < 1e-9, `${x},${y}`);
  assert.deepEqual(strokesBox([circle]), { x: 20, y: 10, width: 60, height: 60 });
});

test('a stroke holo does not have stops it, by its word and its line', () => {
  assert.throws(() => readStrokes('shape 0,0 9,0 9,9\nblob 1,2'), { message: 'holo has no stroke "blob" in "blob 1,2": it has shape, line, curve, circle' });
});

test('an arrow to any figure lands on one of its strokes or on the border of the words of its name, from whichever side it comes', () => {
  assert.equal(Object.keys(FIGURES).length, 12);
  const text = 'the orders';
  for (const [name, { strokes: drawn }] of Object.entries(FIGURES)) {
    const things = [{ ...database(text), figure: drawn }, { name: 'A', kind: 'card', text: 'row', parent: null, style: {} }];
    const { width, height, parts } = footprint(things[0]);
    const box = { x: 500, y: 300, width, height };
    const lines = parts.flatMap((part) => part.lines).map((line) => line.map(([x, y]) => [x + box.x, y + box.y]));
    for (const [x, y] of [[520, 0], [0, 0], [900, 100], [0, 330], [900, 330], [0, 600], [520, 700], [900, 600]]) {
      const [[, end]] = arrowEnds([arrow('A', 'D')], things, new Map([['D', box], ['A', { x, y, width: 80, height: 50 }]]));
      const distance = Math.min(...lines.map((line) => distanceToOutline(line, end)));
      assert.ok(distance <= 1, `${name}, from (${x}, ${y}): ${end} is ${distance} px from every stroke`);
    }
  }
});

// The ceilings of generated-ceilings-for-tests.mjs are counts on the texts of 1000 seeds: they must be the same texts whatever holo has.
test('a figure more in the table changes none of the generated texts', async () => {
  // A module of its own for each name after `?`, so that what it reads of the table is read again.
  const textsOf = async (table) => {
    const { generatedText } = await import(`./generated-for-tests.mjs?${table}`);
    return Array.from({ length: 1000 }, (_, index) => generatedText(index + 1, { shapes: true }));
  };
  const texts = await textsOf('as-it-is');
  FIGURES['one more'] = { ...FIGURES.clock, className: 'one-more' };
  try {
    const changed = (await textsOf('one-figure-more')).filter((text, index) => text !== texts[index]);
    assert.equal(changed.length, 0, `${changed.length} of the generated texts changed`);
  } finally {
    delete FIGURES['one more'];
  }
});

test('every figure stands in its square and is about as large as the others, its longest side over 90 px', () => {
  for (const [name, figure] of Object.entries(FIGURES)) {
    const { x, y, width, height } = strokesBox(figure.strokes);
    assert.ok(x >= 0 && y >= 0 && x + width <= 100 && y + height <= 100, `${name} goes out of its square`);
    assert.ok(Math.max(width, height) > 90, `${name} is ${width} by ${height}`);
  }
});

test('a figure is as large whatever its name, which stands under it, centred, on a line for each it has', () => {
  for (const name of ['db', 'the orders of every shop since the first year', 'the orders\nof today\nand of yesterday']) {
    const [figure, caption] = figureParts(strokes, name);
    assert.deepEqual([figure.width, figure.height], [92, 96], name);
    assert.equal(caption.x + caption.width / 2, figure.x + figure.width / 2, name);
    assert.equal(caption.y, figure.y + figure.height, `${name}: nothing passes between the two`);
    const { width, height } = footprint(database(name));
    assert.deepEqual([width, height], [Math.max(figure.width, caption.width), caption.y + caption.height - figure.y], name);
    const written = drawnDatabase(name).filter(({ type }) => type === 'text');
    assert.deepEqual(written.map(({ text, textAlign, x, y, height: tall }) => [text, textAlign, x, y + tall]), [[name, 'center', 100 + caption.x, 200 + caption.y + caption.height]]);
    assert.ok(written[0].y > 200 + figure.y + figure.height, `${name}: the words stand off the figure`);
  }
});

test('a figure is drawn by hand: its body full of its colour, every stroke lighter than it; the gray of a card when the text gives none', () => {
  for (const [options, color, light] of [[{ color: '#5e2a4b' }, '#5e2a4b', '#bfaab7'], [{}, CARD_COLOR, '#aaadb3']]) {
    const lines = drawnDatabase('the orders', options).filter(({ type }) => type === 'line');
    assert.deepEqual(lines.map(({ backgroundColor }) => backgroundColor), [color, 'transparent', 'transparent', 'transparent']);
    assert.deepEqual(lines.map(({ polygon = false }) => polygon), [true, false, false, false]);
    for (const { strokeColor, roughness } of lines) assert.deepEqual([strokeColor, roughness], [light, 1]);
  }
});

test('the opacity of a figure dims it and its name together', () => {
  assert.deepEqual([...new Set(drawnDatabase('the orders', { opacity: 45 }).map(({ opacity }) => opacity))], [45]);
});

test('an arrow lands on the strokes of a figure from above and from its side, and on its name from below', () => {
  const text = 'the orders of every shop since the first year';
  const things = [database(text), { name: 'A', kind: 'card', text: 'row', parent: null, style: {} }];
  const { width, height } = footprint(things[0]);
  const box = { x: 400, y: 400, width, height };
  const endFrom = (x, y) => arrowEnds([arrow('A', 'D')], things, new Map([['D', box], ['A', { x, y, width: 80, height: 50 }]]))[0][1];
  const [left, top] = [box.x + (width - 100) / 2, box.y - 2];
  const body = strokes[0].points.map(([x, y]) => [left + x, top + y]);
  for (const [x, y] of [[box.x + width / 2 - 40, 0], [0, 0], [900, 100]]) {
    const end = endFrom(x, y);
    assert.ok(distanceToOutline(body, end) <= 1, `from (${x}, ${y}) it ends at ${end}`);
  }
  assert.equal(endFrom(box.x + width / 2 - 40, 900)[1], Math.round(box.y + height));
});

test('an arrow from the side of a figure lands on its strokes, or on the border of the words of its name, never on the empty page around them, however long the name', () => {
  const beside = (name) => ({ name, kind: 'card', text: 'row', parent: null, style: {} });
  for (const [text, isOnStrokes] of [['db', true], ['the orders', true], ['the orders of every shop', true], ['the orders of every shop since the first year', true],
    ['the orders\nof every shop\nsince\nthe first\nyear', false], ['the orders\nof every shop\nsince\nthe first\nyear\nof all\nthe years', false]]) {
    const things = [beside('A'), database(text), beside('B')];
    const { width, height } = footprint(things[1]);
    const box = { x: 500, y: 300, width, height };
    const [middle, top] = [box.x + width / 2, box.y - 2];
    const words = measure(text, CAPTION_SIZE);
    const [left, right, above, below] = [middle - words.width / 2, middle + words.width / 2, box.y + height - words.height, box.y + height];
    const drawn = [strokes[0].points.map(([x, y]) => [middle - 50 + x, top + y]), [[left, above], [right, above], [right, below], [left, below], [left, above]]];
    for (const down of [0, -60, 60, -150, 150]) {
      const besideAt = (x) => ({ x, y: box.y + height / 2 - 25 + down, width: 80, height: 50 });
      const [[, end], [start]] = arrowEnds([arrow('A', 'D'), arrow('D', 'B')], things, new Map([['A', besideAt(0)], ['D', box], ['B', besideAt(1200)]]));
      for (const point of [end, start]) {
        const [toStrokes, toWords] = drawn.map((outline) => distanceToOutline(outline, point));
        const isLanded = down === 0 && isOnStrokes ? toStrokes <= 1 : Math.min(toStrokes, toWords) <= 1;
        assert.ok(isLanded, `"${text}", ${down} px down: ${point} is ${toStrokes} px from the strokes, ${toWords} px from the words`);
      }
    }
  }
});

test('nothing stands over the name of a figure and no arrow passes over it: the two are one thing', () => {
  const [, caption] = figureParts(strokes, 'the orders of every shop since the first year');
  const at = { ...caption, x: 400 + caption.x, y: 200 + caption.y };
  const withDatabase = (draw) => {
    const page = holo({ says, sources });
    page.figure(400, 200, strokes, 'the orders of every shop since the first year', { thing: named('D') });
    draw(page);
    return page;
  };
  assertRefused(withDatabase((page) => page.card(at.x - 30, at.y - 20, 60, 'w', { thing: named('C') })), /figure "the orders of every shop since the first year" and card "w" overlap/);
  const middle = at.y + at.height / 2;
  const crossed = (down) => withDatabase((page) => {
    page.card(at.x - 300, middle + down - 27, 100, 'a', { thing: named('A') });
    page.card(at.x + at.width + 200, middle + down - 27, 100, 'b', { thing: named('B') });
    page.arrows([{ from: [at.x - 200, middle + down], to: [at.x + at.width + 200, middle + down], joins: { from: 'A', to: 'B' } }]);
  });
  assertRefused(crossed(20), /arrow from "A" to "B" passes over figure "D"/);
  assertNotRefused(crossed(120));
});

// Whoever writes a holo knows the figures it has from these two lists alone.
test('every figure is written, as whoever writes a holo writes it, in the table of SKILL.md and in references/mermaid.md', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const lists = {
    'the table of SKILL.md': read('./SKILL.md').split('\n').filter((line) => line.startsWith('|')).join('\n'),
    'references/mermaid.md': read('./references/mermaid.md'),
  };
  for (const [list, listed] of Object.entries(lists)) {
    const missing = Object.entries(FIGURES)
      .filter(([, { className, node }]) => !new RegExp(`${className === undefined ? `(shape: |\`)${node.short}` : `:::${className}`}(?![\\w-])`).test(listed))
      .map(([name]) => name);
    assert.deepEqual(missing, [], `figures not written in ${list}`);
  }
});
