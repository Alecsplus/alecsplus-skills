// The command of draw.mjs on a text of two blocks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { blockTitleRoom } from './holo.mjs';
import { readZone } from './zone.mjs';
import { drawIn, inDirectory } from './command-for-tests.mjs';

// A holo text of two titled flowchart blocks, «la strada» of the lines `strada` and «quanto aspetti» of the lines `wait`, with prose between.
const twoBlocksOf = (strada, wait) => ['Says: a ticket goes down the strada', '', 'Sources:', '- SKILL.md:9', '',
  '```mermaid', '---', 'title: la strada', '---', 'flowchart TB', ...strada, '```', '', 'How long it waits is below.', '',
  '```mermaid', '---', 'title: quanto aspetti', '---', 'flowchart TB', ...wait, '```', ''].join('\n');
// The lines of the zone of the text at `textPath`, as written.
const zoneLinesOf = (textPath) => readZone(readFileSync(textPath, 'utf8'), textPath).zone.lines.map(({ line }) => line);

test('a text of two blocks is drawn in one SVG, each block with its title, the zone with whole names; --move takes a whole name or a name one block alone has, and a block grown over the one below brings it down', () => {
  inDirectory((directory) => {
    const textPath = join(directory, 'strada.holo.md');
    const strada = ['A["ticket"]', 'B["piece"]', 'A --> B'];
    writeFileSync(textPath, twoBlocksOf(strada, ['W["one week"]']));
    const first = drawIn(directory, 'strada.holo.md', '--no-png');
    assert.equal(first.status, 0, first.output);
    const svg = readFileSync(join(directory, 'strada.svg'), 'utf8');
    assert.ok(['la strada', 'quanto aspetti', 'ticket', 'one week'].every((words) => svg.includes(`>${words}</text>`)), svg);
    assert.deepEqual(zoneLinesOf(textPath).map(({ block, name }) => `${block}: ${name ?? 'its place'}`), [
      'la strada: its place', 'la strada: la strada.A', 'la strada: la strada.B', 'quanto aspetti: its place', 'quanto aspetti: quanto aspetti.W',
    ]);
    const moved = drawIn(directory, 'strada.holo.md', '--no-png', '--move', 'la strada.A', '300', '60', '--move', 'W', '20', '400');
    assert.equal(moved.status, 0, moved.output);
    const box = (name) => zoneLinesOf(textPath).find((line) => line.name === name);
    assert.deepEqual([box('la strada.A').x, box('quanto aspetti.W').y], [300, 400]);
    const writtenText = readFileSync(textPath, 'utf8');
    writeFileSync(textPath, writtenText.replace('A --> B', ['C["review"]', 'D["merge"]', 'E["release"]', 'F["done"]', 'A --> B', 'B --> C', 'C --> D', 'D --> E', 'E --> F'].join('\n')));
    const grown = drawIn(directory, 'strada.holo.md', '--no-png');
    assert.equal(grown.status, 0, grown.output);
    const lowest = Math.max(...zoneLinesOf(textPath).filter(({ block }) => block === 'la strada').map(({ y, height }) => y + height));
    assert.ok(box('quanto aspetti.W').y > lowest, JSON.stringify(zoneLinesOf(textPath)));
    assert.match(grown.output, /^the text had changed since .*strada\.svg was drawn: drawn again\n.*strada\.svg\nnew: la strada\.C, /);
  });
});

test('--move with the title of a block, as one word, puts the block where said, and two blocks put side by side stay so when one grows; a block moved over the other is refused by that --move and nothing is written', () => {
  inDirectory((directory) => {
    const textPath = join(directory, 'strada.holo.md');
    const svgPath = join(directory, 'strada.svg');
    writeFileSync(textPath, twoBlocksOf(['A["ticket"]'], ['W["one week"]']));
    assert.equal(drawIn(directory, 'strada.holo.md', '--no-png').status, 0);
    const placeOf = (title) => zoneLinesOf(textPath).find(({ block, kind }) => block === title && kind === undefined);
    const strada = placeOf('la strada');
    const top = strada.y - blockTitleRoom('la strada');
    const moved = drawIn(directory, 'strada.holo.md', '--no-png', '--move', 'quanto aspetti', `${strada.x + strada.width + 100}`, `${top}`);
    assert.equal(moved.status, 0, moved.output);
    assert.deepEqual([placeOf('quanto aspetti').x, placeOf('quanto aspetti').y], [strada.x + strada.width + 100, strada.y]);
    writeFileSync(textPath, readFileSync(textPath, 'utf8').replace('A["ticket"]', ['A["ticket"]', 'B["piece"]', 'C["review"]', 'A --> B', 'A --> C'].join('\n')));
    const grown = drawIn(directory, 'strada.holo.md', '--no-png');
    assert.equal(grown.status, 0, grown.output);
    assert.deepEqual([placeOf('quanto aspetti').x, placeOf('quanto aspetti').y], [placeOf('la strada').x + placeOf('la strada').width + 40, strada.y]);
    const [textBefore, svgBefore] = [readFileSync(textPath), readFileSync(svgPath)];
    const over = drawIn(directory, 'strada.holo.md', '--no-png', '--move', 'quanto aspetti', `${strada.x}`, `${top}`);
    assert.equal(over.status, 1);
    assert.match(over.output, new RegExp(`^holo did not save strada\\.svg; fix --move "quanto aspetti" ${strada.x} ${top}, not the check:\\n- `));
    assert.deepEqual([readFileSync(textPath), readFileSync(svgPath)], [textBefore, svgBefore]);
  });
});
