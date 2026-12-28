// draw.mjs tried as a command: each test launches a process, so they stand in a file of their own for the time that takes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inDirectory, launchIn, placesIn } from './command-for-tests.mjs';

const drawPath = new URL('./draw.mjs', import.meta.url).pathname;

test('draw.mjs draws a text as an SVG beside it and prints its sentence; a text it cannot read is refused with the line, and nothing is written', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B');
    const drawnText = launchIn(directory, drawPath, 'store.holo.md');
    assert.equal(drawnText.status, 0, drawnText.output);
    assert.match(drawnText.output, /^store\.svg\nPNG not written: no Chrome .*\nsays: the Patatine are one row in MySQL\nsource: db\/schema\.sql:42\n$/);
    assert.ok(readFileSync(join(directory, 'store.svg'), 'utf8').includes('>MySQL row</text>'));
    assert.deepEqual([...placesIn(join(directory, 'store.svg')).boxes.keys()], ['A', 'B']);
    assert.equal(existsSync(join(directory, 'store.excalidraw')), false);
    write('broken', 'A["MySQL row"]', 'A --> C');
    const refused = launchIn(directory, drawPath, 'broken.holo.md');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /holo did not save broken\.svg; fix the text broken\.holo\.md, not the check:\n- line 9: the arrow names "C", which no thing declares/);
    assert.equal(existsSync(join(directory, 'broken.svg')), false);
  });
});

test('draw.mjs launched as a command with a wrong command line, or a text that is not there, says why on stderr and ends with 1', () => {
  inDirectory((directory) => {
    const wrong = launchIn(directory, drawPath, 'store.holo.md', '--nope');
    assert.equal(wrong.status, 1);
    assert.match(wrong.output, /^draw\.mjs: usage: node draw\.mjs /);
    assert.deepEqual(launchIn(directory, drawPath, 'store.holo.md'), { output: 'draw.mjs: file not found: store.holo.md\n', status: 1 });
  });
});

