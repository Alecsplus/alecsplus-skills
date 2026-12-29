// The command of draw.mjs on a text that describes a figure of its own (described-figures.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawIn, inDirectory, placesIn, printedBy } from './command-for-tests.mjs';
import { renderSvg } from './render.mjs';

const TILL = ['shape 22,4 78,4 78,34 22,34', 'shape 2,42 98,42 98,96 2,96', 'line 28,52 74,52'];
const BLOCK = ['you["the cashier"]:::persona', 'a["the till"]:::till', 'b["the night till"]:::till', 'you -->|rings up| a', 'a --> b', 'classDef till fill:#5e2a4b'];

// Runs `use` on a directory with the text `store` of the lines `block` that describes a figure called `name`, with a function that changes that text.
const withFigure = (name, block, use) => inDirectory((directory, write) => {
  write('store', ...block);
  const textPath = join(directory, 'store.holo.md');
  const change = (from, to) => writeFileSync(textPath, readFileSync(textPath, 'utf8').replace(from, to));
  change('```mermaid', ['```figure ' + name, ...TILL, '```', '', '```mermaid'].join('\n'));
  use(directory, change);
});
const polygonsIn = (directory) => JSON.parse(readFileSync(join(directory, 'store.excalidraw'), 'utf8')).elements
  .filter(({ type, polygon }) => type === 'line' && polygon).map(({ backgroundColor }) => backgroundColor);

test('a described figure is drawn, in its colour and in the file for Excalidraw too, moved by --move and kept there, and a text that has not changed is unchanged', () => {
  withFigure('till', BLOCK, (directory) => {
    assert.match(printedBy(directory, 'store.holo.md', '--no-png', '--excalidraw'), /^store\.svg\nstore\.excalidraw\nsays: /);
    assert.deepEqual(polygonsIn(directory), Array(4).fill('#5e2a4b'));
    assert.equal(renderSvg(JSON.parse(readFileSync(join(directory, 'store.excalidraw'), 'utf8'))).svg, readFileSync(join(directory, 'store.svg'), 'utf8'));
    printedBy(directory, 'store.holo.md', '--move', 'b', '600', '400', '--no-png');
    assert.match(printedBy(directory, 'store.holo.md', '--no-png'), /^unchanged: store\.svg\nsays: /);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('b');
    assert.deepEqual([x, y], [600, 400]);
  });
});

test('one stroke changed draws the text again, everything where it stood, and the command says the text was ahead', () => {
  withFigure('till', BLOCK, (directory, change) => {
    printedBy(directory, 'store.holo.md', '--move', 'b', '600', '400', '--no-png');
    const svg = readFileSync(join(directory, 'store.svg'), 'utf8');
    change('line 28,52 74,52', 'line 28,62 74,62');
    assert.match(printedBy(directory, 'store.holo.md', '--no-png'), /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\nsays: /);
    assert.notEqual(readFileSync(join(directory, 'store.svg'), 'utf8'), svg);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('b');
    assert.deepEqual([x, y], [600, 400]);
  });
});

test('a figure described with the name of one of holo is said in a line at each launch, the unchanged ones too', () => {
  withFigure('clock', ['a["every night"]:::clock'], (directory) => {
    const said = 'the figure "clock" is the one the text describes, not the one holo has';
    assert.match(printedBy(directory, 'store.holo.md', '--no-png'), new RegExp(`^store\\.svg\\n${said}\\nsays: `));
    assert.match(printedBy(directory, 'store.holo.md', '--no-png'), new RegExp(`^unchanged: store\\.svg\\n${said}\\nsays: `));
  });
});

test('a figure that does not read refuses the text and nothing is written', () => {
  withFigure('till', BLOCK, (directory, change) => {
    change('line 28,52', 'lines 28,52');
    const written = readFileSync(join(directory, 'store.holo.md'), 'utf8');
    const { status, output } = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(status, 1);
    assert.match(output, /line \d+: holo has no stroke "lines" in "lines 28,52 74,52"/);
    assert.equal(existsSync(join(directory, 'store.svg')), false);
    assert.equal(readFileSync(join(directory, 'store.holo.md'), 'utf8'), written);
  });
});
