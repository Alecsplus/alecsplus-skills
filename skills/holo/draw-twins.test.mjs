// Two arrows that go between the same things, and a thing one or both pass over: what the command of draw.mjs says, refuses and saves of each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawIn, inDirectory, printedBy } from './command-for-tests.mjs';
import { stradaPageText, textOf, titled } from './texts-for-tests.mjs';
import { readZone, withZone } from './zone.mjs';

const TWINS = ['A["Forno"]', 'B["Banco"]', 'A --> B', 'A --> B'];
const TILL = 'C["Cassa"]';
const LABELLED_TWINS = ['A["Forno"]', 'B["Banco"]', 'A -->|porta| B', 'A -->|vende| B'];

const zoneLines = (directory, name) => readZone(readFileSync(join(directory, `${name}.holo.md`), 'utf8')).zone.lines.map(({ line }) => line);
const crossingLines = (directory) => zoneLines(directory, 'store').filter(({ kind }) => kind === 'crossing');
const crossesSaid = (output) => output.split('\n').filter((line) => line.startsWith('crosses: arrow'));

/**
 * Gives `use` a directory with the page `store` of `blocks`, drawn for the first time with the arrow `first` of its things already bent over the thing `over`:
 * the directory and the point of the page in the middle of it.
 */
const withFirstOver = (blocks, first, over, use) => inDirectory((directory) => {
  const markdown = blocks.length === 1 ? textOf(...blocks[0]) : stradaPageText(...blocks);
  ['probe', 'store'].forEach((name) => writeFileSync(join(directory, `${name}.holo.md`), markdown));
  printedBy(directory, 'probe.holo.md', '--no-png');
  const { x, y, width, height } = zoneLines(directory, 'probe').find(({ name }) => name === over);
  const middle = `${Math.round(x + width / 2)},${Math.round(y + height / 2)}`;
  const said = printedBy(directory, 'store.holo.md', '--bend', ...first, middle, '--no-png');
  return use(directory, middle, said);
});


test('the second of two arrows between the same things bent over a thing the first passes over already is refused, saying which of the two; the first stays', () => {
  for (const [block, first, second, saidFirst, refusedAs] of [
    [[...TWINS, TILL], ['A', 'B', 'nth=1'], ['A', 'B', 'nth=2'], 'arrow A → B nth=1', 'arrow from "A" to "B" nth=2'],
    [[...LABELLED_TWINS, TILL], ['A', 'B', 'porta'], ['A', 'B', 'vende'], 'arrow A → B labelled "porta"', 'arrow from "A" to "B" labelled "vende"'],
    [[...TWINS.slice(0, 3), LABELLED_TWINS[3], TILL], ['A', 'B', 'vende'], ['A', 'B'], 'arrow A → B labelled "vende"', 'arrow from "A" to "B" with no label'],
  ]) {
    withFirstOver([block], first, 'C', (directory, middle, said) => {
      assert.deepEqual(crossesSaid(said), [`crosses: ${saidFirst} over C`]);
      const before = readFileSync(join(directory, 'store.holo.md'), 'utf8');
      const refused = drawIn(directory, 'store.holo.md', '--bend', ...second, middle, '--no-png');
      assert.equal(refused.status, 1, refused.output);
      assert.deepEqual(refused.output.split('\n').filter((line) => line.startsWith('- ')), [`- ${refusedAs} passes over card "C"`]);
      assert.equal(readFileSync(join(directory, 'store.holo.md'), 'utf8'), before);
      assert.deepEqual(crossesSaid(printedBy(directory, 'store.holo.md', '--bend', ...first, middle, '--no-png')), [`crosses: ${saidFirst} over C`]);
    });
  }
});

test('the second of two arrows alike bent over a thing the first passes over is refused on a page of more blocks and in a state diagram too', () => {
  const blocks = [titled('uno', 'flowchart TB', ...TWINS, TILL), titled('due', 'stateDiagram-v2', 'new --> waiting: domande', 'new --> waiting: domande', 'waiting --> done')];
  for (const [arrow, over, refusedAs] of [
    [['uno.A', 'uno.B'], 'uno.C', 'arrow from "uno.A" to "uno.B" nth=2 passes over card "uno.C"'],
    [['due.new', 'due.waiting', 'domande'], 'due.done', 'arrow from "due.new" to "due.waiting" labelled "domande" nth=2 passes over card "due.done"'],
  ]) {
    withFirstOver(blocks, [...arrow, 'nth=1'], over, (directory, middle) => {
      const refused = drawIn(directory, 'store.holo.md', '--bend', ...arrow, 'nth=2', middle, '--no-png');
      assert.equal(refused.status, 1, refused.output);
      assert.ok(refused.output.includes(`- ${refusedAs}`), refused.output);
    });
  }
});

test('a holo saved before the zone said which arrow passes over a thing takes the second there too, says both, and is refused only from the drawing after', () => {
  withFirstOver([[...TWINS, TILL]], ['A', 'B', 'nth=1'], 'C', (directory, middle) => {
    const textPath = join(directory, 'store.holo.md');
    const { text } = readZone(readFileSync(textPath, 'utf8'));
    const savedThen = zoneLines(directory, 'store').map(({ which, ...line }) => line);
    writeFileSync(textPath, withZone(text, readFileSync(join(directory, 'store.svg'), 'utf8'), savedThen));
    assert.deepEqual(crossingLines(directory), [{ kind: 'crossing', from: 'A', to: 'B', over: 'C' }]);
    const both = printedBy(directory, 'store.holo.md', '--bend', 'A', 'B', 'nth=2', middle, '--no-png');
    assert.deepEqual(crossesSaid(both), ['crosses: arrow A → B nth=1 over C', 'crosses: arrow A → B nth=2 over C']);
    assert.deepEqual(crossesSaid(printedBy(directory, 'store.holo.md', '--no-png')), crossesSaid(both));
    printedBy(directory, 'store.holo.md', '--bend', 'A', 'B', 'nth=2', '--no-png');
    assert.equal(drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', 'nth=2', middle, '--no-png').status, 1);
  });
});

test('the only arrow between two things that passes over another is said and saved with no word of which it is', () => {
  withFirstOver([['A["Forno"]', 'B["Banco"]', 'A -->|porta| B', TILL]], ['A', 'B'], 'C', (directory, middle, said) => {
    assert.deepEqual(crossesSaid(said), ['crosses: arrow A → B over C']);
    assert.deepEqual(crossingLines(directory), [{ kind: 'crossing', from: 'A', to: 'B', over: 'C' }]);
  });
});
