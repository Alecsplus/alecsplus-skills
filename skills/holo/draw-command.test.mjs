// draw.mjs and render.mjs tried as commands: the only tests that launch a process to draw, in a file of their own for the time that takes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawIn, inDirectory, placesIn } from './command-for-tests.mjs';

const drawPath = new URL('./draw.mjs', import.meta.url).pathname;
const renderPath = new URL('./render.mjs', import.meta.url).pathname;

// Launches draw.mjs, or another script beside it, as a command in `directory` with no browser on the PATH: what it printed, and how it ended.
// Only what the command is as a command is tried this way; the drawing is tried by `drawIn`, which is much faster.
function run(directory, script, ...args) {
  try {
    return { output: execFileSync(process.execPath, [script, ...args], { cwd: directory, encoding: 'utf8', env: { PATH: '' }, stdio: 'pipe' }), status: 0 };
  } catch (error) {
    return { output: error.stderr, status: error.status };
  }
}

test('draw.mjs draws a text as an SVG beside it and prints its sentence; a text it cannot read is refused with the line, and nothing is written', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B');
    const drawnText = run(directory, drawPath, 'store.holo.md');
    assert.equal(drawnText.status, 0, drawnText.output);
    assert.match(drawnText.output, /^store\.svg\nPNG not written: no Chrome .*\nsays: the Patatine are one row in MySQL\nsource: db\/schema\.sql:42\n$/);
    assert.ok(readFileSync(join(directory, 'store.svg'), 'utf8').includes('>MySQL row</text>'));
    assert.deepEqual([...placesIn(join(directory, 'store.svg')).boxes.keys()], ['A', 'B']);
    assert.equal(existsSync(join(directory, 'store.excalidraw')), false);
    write('broken', 'A["MySQL row"]', 'A --> C');
    const refused = run(directory, drawPath, 'broken.holo.md');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /holo did not save broken\.svg; fix the text broken\.holo\.md, not the check:\n- line 9: the arrow names "C", which no thing declares/);
    assert.equal(existsSync(join(directory, 'broken.svg')), false);
  });
});

test('draw.mjs launched as a command with a wrong command line, or a text that is not there, says why on stderr and ends with 1', () => {
  inDirectory((directory) => {
    const wrong = run(directory, drawPath, 'store.holo.md', '--nope');
    assert.equal(wrong.status, 1);
    assert.match(wrong.output, /^draw\.mjs: usage: node draw\.mjs /);
    assert.deepEqual(run(directory, drawPath, 'store.holo.md'), { output: 'draw.mjs: file not found: store.holo.md\n', status: 1 });
  });
});

test('with --excalidraw the drawing is also written for Excalidraw, with the same boxes: render.mjs draws the same SVG from it', () => {
  inDirectory((directory, write) => {
    write('store', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'you["the cashier"]:::persona', 'you -->|reads| A');
    const drawn = drawIn(directory, 'store.holo.md', '--excalidraw', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    assert.match(drawn.output, /^store\.svg\nstore\.excalidraw\nsays: /);
    writeFileSync(join(directory, 'copy.excalidraw'), readFileSync(join(directory, 'store.excalidraw')));
    assert.equal(run(directory, renderPath, 'copy.excalidraw', '--no-png').status, 0);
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
    assert.equal(run(directory, renderPath, 'copy.excalidraw', '--no-png').status, 0);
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
