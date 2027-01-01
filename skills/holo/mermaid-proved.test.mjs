// The proof that every construct a reader of holo says it reads has an example, and that holo reads it. Mermaid is not called here:
// that it shows each example as holo does, on the versions the title of references/mermaid.md names, but for the differences it
// knows, the comparison says (mermaid-comparison/compare.mjs, from the root of the repo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawerFor, drawnTypes } from './drawers.mjs';
import { BLOCK_READS, readHoloText } from './holo-text.mjs';
import { EXAMPLES } from './mermaid-examples.mjs';

const pageOf = (lines) => ['Says: the Patatine are one row in MySQL', '', 'Sources:', '- db/schema.sql:42', '', '```mermaid', ...lines, '```', ''].join('\n');

/** What is wrong with the examples of a `type` (undefined for the constructs of every block) whose reader says it `reads` them. */
function problemsOfExamples(type, reads, examples) {
  const label = type ?? 'every block';
  return Object.entries(reads).flatMap(([construct, form]) => {
    const given = examples[construct] ?? [];
    return given.length === 0 ? [`${label}: no example of "${construct}"`] : given.flatMap((lines, index) => {
      const read = readHoloText(pageOf(lines));
      const where = `${label}: example ${index + 1} of "${construct}"`;
      return [
        ...(lines.some((line) => form.test(line.trim())) ? [] : [`${where} has no line of its form`]),
        ...read.problems.map((problem) => `${where} is not read: ${problem}`),
        ...(type !== undefined && read.blocks[0]?.type !== type ? [`${where} is not a block of ${type}`] : []),
      ];
    });
  });
}

test('every type holo draws says what it reads, and every construct of it has an example that holo reads', () => {
  const missing = drawnTypes.filter((type) => drawerFor(type).reads === undefined).map((type) => `${type}: its drawer says nothing of what it reads (\`reads\`)`);
  const problems = drawnTypes.filter((type) => !missing.some((line) => line.startsWith(`${type}:`)))
    .flatMap((type) => problemsOfExamples(type, drawerFor(type).reads, EXAMPLES[type] ?? {}));
  assert.deepEqual([...missing, ...problems], []);
});

test('every construct that every block reads has an example that holo reads', () => {
  assert.deepEqual(problemsOfExamples(undefined, BLOCK_READS, EXAMPLES.block), []);
});

test('a construct a reader reads with no example of it, or with one that holo does not read, turns the proof red with its name', () => {
  const reads = { 'statement thing': /^\w+\[/, 'statement diamond': /^\w+\{/, 'mark :::slot': /:::slot$/, 'statement arrow': /^\w+ --> \w+$/ };
  const examples = {
    'statement thing': [['flowchart TB', 'card["a card"]']],
    'mark :::slot': [['flowchart TB', 'card["a card"]']],
    'statement arrow': [['flowchart TB', 'card["a card"]', 'card --> store']],
  };
  assert.deepEqual(problemsOfExamples('flowchart', reads, examples), [
    'flowchart: no example of "statement diamond"',
    'flowchart: example 1 of "mark :::slot" has no line of its form',
    'flowchart: example 1 of "statement arrow" is not read: line 9: the arrow names "store", which no thing declares',
  ]);
});
