// render.mjs tried as a command on what the command of draw.mjs wrote: each test launches a process, so they stand in a file of their own for the time that takes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawIn, inDirectory, launchIn } from './command-for-tests.mjs';

const renderPath = new URL('./render.mjs', import.meta.url).pathname;

test('with --excalidraw the drawing is also written for Excalidraw, with the same boxes: render.mjs draws the same SVG from it', () => {
  inDirectory((directory, write) => {
    write('store', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'you["the cashier"]:::persona', 'you -->|reads| A');
    const drawn = drawIn(directory, 'store.holo.md', '--excalidraw', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    assert.match(drawn.output, /^store\.svg\nstore\.excalidraw\nsays: /);
    writeFileSync(join(directory, 'copy.excalidraw'), readFileSync(join(directory, 'store.excalidraw')));
    assert.equal(launchIn(directory, renderPath, 'copy.excalidraw', '--no-png').status, 0);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), readFileSync(join(directory, 'copy.svg'), 'utf8'));
  });
});

test('a text with the shapes is drawn, its --excalidraw file holds each shape as closed lines Excalidraw has, render.mjs draws the same SVG from it, and a card that changes shape stays and says it grew', () => {
  inDirectory((directory, write) => {
    write('store', 'ask{"go on?"}', 'base[("the store")]', 'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'ask --> base', 'base --> paper', 'paper --> sky');
    const drawn = drawIn(directory, 'store.holo.md', '--excalidraw', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    const elements = JSON.parse(readFileSync(join(directory, 'store.excalidraw'), 'utf8')).elements;
    assert.deepEqual(elements.filter(({ type, polygon }) => type === 'line' && polygon).map(({ backgroundColor }) => backgroundColor), Array(4).fill('#2b3340'));
    writeFileSync(join(directory, 'copy.excalidraw'), readFileSync(join(directory, 'store.excalidraw')));
    assert.equal(launchIn(directory, renderPath, 'copy.excalidraw', '--no-png').status, 0);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), readFileSync(join(directory, 'copy.svg'), 'utf8'));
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
