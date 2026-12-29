// render.mjs launched as a command: the test launches a process, so it stands in a file of its own for the time that takes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inDirectory, launchIn } from './command-for-tests.mjs';

const renderPath = new URL('./render.mjs', import.meta.url).pathname;

test('render.mjs launched on an Excalidraw file draws nothing: a drawing is made only by draw.mjs, from its text', () => {
  inDirectory((directory) => {
    writeFileSync(join(directory, 'store.excalidraw'), JSON.stringify({ elements: [] }));
    assert.deepEqual(launchIn(directory, renderPath, 'store.excalidraw'), { output: '', status: 0 });
    assert.deepEqual(readdirSync(directory), ['store.excalidraw']);
  });
});
