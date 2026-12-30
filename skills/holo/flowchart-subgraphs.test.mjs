import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';
import { lineOf, textWith } from './texts-for-tests.mjs';

const problemsOf = (...block) => readHoloText(textWith(...block)).problems;

/** That a subgraph opened by `opening`, with a thing in it and the lines `after` it, is refused with `said` and nothing else. */
function assertOpeningRefused(opening, said, ...after) {
  const block = [opening, 'a["w"]', 'end', 'b["w"]', ...after];
  assert.deepEqual(problemsOf(...block), [`line ${lineOf(block, opening)}: ${said}`], opening);
}

test('a subgraph with nothing between its brackets is refused with the two ways to write it, and those are read', () => {
  for (const opening of ['subgraph g[]', 'subgraph g[""]', 'subgraph g []']) {
    assertOpeningRefused(opening, `Mermaid does not read "${opening}", with nothing between its brackets: write subgraph g, which shows its name, or subgraph g[" "]`, 'b --> g');
  }
  assert.deepEqual(problemsOf('subgraph g', 'subgraph h[" "]', 'subgraph i[ ]', 'a["w"]', 'end', 'end', 'end'), []);
});

test('a subgraph with a name that is not read is refused for its name alone, and still opens: its "end" closes it', () => {
  const nameSaid = (written) => `holo does not read "${written}" as the name of a subgraph: a name has only letters, digits and "_", and its words stand after it, as in subgraph name["words"]`;
  for (const written of ['my--group', 'my-group', 'my--group["x"]', 'a==b', 'g --> b', 'one two', '"Casa"', 'è', '-x', 'a & b', '["x"]']) {
    assertOpeningRefused(`subgraph ${written}`, nameSaid(written));
  }
  for (const written of ['g{one}', 'g(one)', 'g:::slot', 'g@{ shape: cyl }']) assertOpeningRefused(`subgraph ${written}`, nameSaid(written), 'b --> g', 'style g fill:#000');
  assertOpeningRefused('subgraph', 'a subgraph needs its name: subgraph name["words"]');
});

test('a subgraph that is refused holds what one that is read does, and its missing end is said', () => {
  const block = ['subgraph my-group', 'direction LR', 'subgraph h', 'a["w"]', 'end', 'k["w"]:::legend'];
  const [refused, legend, open] = problemsOf(...block);
  assert.match(refused, /does not read "my-group" as the name/);
  assert.equal(legend, `line ${lineOf(block, block[0])}: subgraph "my-group" has no end`);
  assert.match(open, /"k" is a legend entry inside the fence "my-group"/);
});

test('a thing named subgraph is refused as a name Mermaid keeps, and opens nothing', () => {
  for (const line of ['subgraph["x"]', 'subgraph --> b', 'subgraph  --> b', 'subgraph & b --> c', 'subgraph <--> b', 'subgraph ~~~ b']) {
    const problems = problemsOf(line);
    assert.ok(problems.every((problem) => !problem.includes('has no end')), `${line}: ${problems}`);
  }
});
