// The command of draw.mjs on a text that has not changed since it was drawn, and the files asked for with the drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawIn, inDirectory, placesIn } from './command-for-tests.mjs';
import { renderSvg } from './render.mjs';

// Sets the time of change of the files `names` of `directory` far in the past and gives a function that says which of them were written since.
function watched(directory, ...names) {
  const longAgo = new Date('2020-01-01T00:00:00Z');
  names.forEach((name) => utimesSync(join(directory, name), longAgo, longAgo));
  return () => names.filter((name) => statSync(join(directory, name)).mtime.getTime() !== longAgo.getTime());
}

test('a text the zone was written for, with its SVG beside it and nothing given, is said unchanged and nothing is written: neither the text nor the SVG', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const writtenSince = watched(directory, 'store.holo.md', 'store.svg');
    const unchanged = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(unchanged.status, 0, unchanged.output);
    assert.match(unchanged.output, /^unchanged: store\.svg\nsays: the Patatine are one row in MySQL\nsource: db\/schema\.sql:42\n$/);
    assert.deepEqual(writtenSince(), []);
  });
});

test('unchanged still writes the outputs asked for with it: the PNG is tried from the drawing, and --excalidraw writes its file', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const writtenSince = watched(directory, 'store.holo.md', 'store.svg');
    const unchanged = drawIn(directory, 'store.holo.md', '--excalidraw');
    assert.equal(unchanged.status, 0, unchanged.output);
    assert.match(unchanged.output, /^unchanged: store\.svg\nPNG not written: no Chrome .*\nstore\.excalidraw\nsays: /);
    assert.equal(existsSync(join(directory, 'store.excalidraw')), true);
    assert.deepEqual(writtenSince(), []);
  });
});

// The SVG render.mjs draws from the file for Excalidraw at `path`, as whoever has only that file would.
const renderedFrom = (path) => renderSvg(JSON.parse(readFileSync(path, 'utf8'))).svg;

test('with --excalidraw the drawing is also written for Excalidraw, with the same boxes: render.mjs draws the same SVG from it', () => {
  inDirectory((directory, write) => {
    write('store', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'you["the cashier"]:::persona', 'you -->|reads| A');
    const drawn = drawIn(directory, 'store.holo.md', '--excalidraw', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    assert.match(drawn.output, /^store\.svg\nstore\.excalidraw\nsays: /);
    assert.equal(renderedFrom(join(directory, 'store.excalidraw')), readFileSync(join(directory, 'store.svg'), 'utf8'));
  });
});

test('a text with the shapes is drawn, its --excalidraw file holds each shape as closed lines Excalidraw has, render.mjs draws the same SVG from it, and a card that changes shape stays and says it grew', () => {
  inDirectory((directory, write) => {
    write('store', 'ask{"go on?"}', 'base[("the store")]', 'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'ask --> base', 'base --> paper', 'paper --> sky');
    const drawn = drawIn(directory, 'store.holo.md', '--excalidraw', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    const elements = JSON.parse(readFileSync(join(directory, 'store.excalidraw'), 'utf8')).elements;
    assert.deepEqual(elements.filter(({ type, polygon }) => type === 'line' && polygon).map(({ backgroundColor }) => backgroundColor), Array(4).fill('#2b3340'));
    assert.equal(renderedFrom(join(directory, 'store.excalidraw')), readFileSync(join(directory, 'store.svg'), 'utf8'));
    write('store', 'ask["go on?"]', 'base[("the store")]', 'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'ask --> base', 'base --> paper', 'paper --> sky');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\n/);
    write('store', 'ask{"go on?"}', 'base[("the store")]', 'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'ask --> base', 'base --> paper', 'paper --> sky');
    const back = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(back.status, 0, back.output);
    assert.match(back.output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\n(?:wider: ask, \d+ px so its words fit\n)?taller: ask, [\d.]+ px so its words fit\n/);
  });
});

test('the prose of the text is not the drawing: changed outside the head and the blocks it leaves the text unchanged, changed inside a block it does not', () => {
  inDirectory((directory, write) => {
    const textPath = join(directory, 'store.holo.md');
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    writeFileSync(textPath, `${readFileSync(textPath, 'utf8')}\nProse for Claude.`);
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    writeFileSync(textPath, readFileSync(textPath, 'utf8').replace('Prose for Claude.', 'Other prose for Claude.'));
    assert.match(drawIn(directory, 'store.holo.md', '--no-png').output, /^unchanged: store\.svg\n/);
    writeFileSync(textPath, readFileSync(textPath, 'utf8').replace('MySQL row', 'MySQL key'));
    assert.match(drawIn(directory, 'store.holo.md', '--no-png').output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\n/);
  });
});

test('a launch with a --move on a text the zone was written for draws again and says neither unchanged nor that the text had changed; a first drawing says neither too', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    const first = drawIn(directory, 'store.holo.md', '--no-png');
    const moved = drawIn(directory, 'store.holo.md', '--move', 'B', '400', '300', '--no-png');
    const bent = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', '--no-png');
    [first, moved, bent].forEach(({ status, output }) => {
      assert.equal(status, 0, output);
      assert.match(output, /^store\.svg\nsays: /);
    });
    assert.deepEqual(placesIn(join(directory, 'store.svg')).boxes.get('B').x, 400);
  });
});

test('an SVG deleted beside a text the zone was written for is drawn again from the zone and says neither unchanged nor that the text had changed', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    rmSync(join(directory, 'store.svg'));
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^store\.svg\nsays: /);
    assert.equal(existsSync(join(directory, 'store.svg')), true);
  });
});

test('two different figures with the same words in two scenes are two things: the drawing comes out, and drawn again the text is unchanged', () => {
  const pairs = [['A["the app"]:::phone', 'B@{ shape: cloud, label: "the app" }'], ['A@{ shape: doc, label: "the orders" }', 'B[("the orders")]']];
  for (const [today, tomorrow] of pairs) {
    inDirectory((directory, write) => {
      write('store', 'subgraph one["today"]', today, 'end', 'subgraph two["tomorrow"]', tomorrow, 'end');
      const drawn = drawIn(directory, 'store.holo.md', '--no-png');
      assert.equal(drawn.status, 0, drawn.output);
      assert.match(drawIn(directory, 'store.holo.md', '--no-png').output, /^unchanged: store\.svg\n/);
    });
  }
});
