import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bendArrow, withBends } from './bends.mjs';
import { Refusal } from './refusals.mjs';

const arrow = (from, to, label) => ({ from, to, dotted: false, label });
const arrows = [arrow('A', 'B', 'becomes'), arrow('A', 'B'), arrow('B', 'C')];

test('an arrow takes the bends the drawing before carried for the arrow of the same things and label, and none otherwise', () => {
  const kept = [{ from: 'A', to: 'B', label: 'becomes', bends: [[10, 20]] }, { from: 'C', to: 'B', bends: [[1, 2]] }, { from: 'A', to: 'B', label: 'old', bends: [[3, 4]] }];
  assert.deepEqual(withBends(arrows, kept).map(({ bends }) => bends), [[[10, 20]], [], []]);
});

test('an arrow is bent by the things it joins, with its label when it has one; no points makes it straight again', () => {
  const bent = bendArrow(arrows, { from: 'A', to: 'B', label: 'becomes', points: [[10, 20], [30, 40]] });
  assert.deepEqual(bent.map(({ bends }) => bends), [[[10, 20], [30, 40]], undefined, undefined]);
  assert.deepEqual(bendArrow(bent, { from: 'A', to: 'B', label: 'becomes', points: [] }).map(({ bends }) => bends), [[], undefined, undefined]);
  assert.deepEqual(bendArrow(arrows, { from: 'A', to: 'B', points: [[5, 6]] }).map(({ bends }) => bends), [undefined, [[5, 6]], undefined]);
});

test('an arrow the text does not have is refused by its things and label; one of several between the same things, asked with no label, by the labels it can take', () => {
  const refused = (ask, expected) => assert.throws(() => bendArrow(arrows, { points: [[1, 2]], ...ask }), (error) => error instanceof Refusal && error.message === expected);
  refused({ from: 'A', to: 'Z' }, 'draw.mjs did not bend anything: the text has no arrow from "A" to "Z"');
  refused({ from: 'B', to: 'A' }, 'draw.mjs did not bend anything: the text has no arrow from "B" to "A"');
  refused({ from: 'A', to: 'B', label: 'reads' }, 'draw.mjs did not bend anything: the text has no arrow from "A" to "B" labelled "reads", only the one labelled "becomes" and the one with no label');
  refused({ from: 'B', to: 'C', label: 'reads' }, 'draw.mjs did not bend anything: the text has no arrow from "B" to "C" labelled "reads", only the one with no label');
  refused({ from: 'A', to: 'C' }, 'draw.mjs did not bend anything: the text has no arrow from "A" to "C"');
  assert.throws(() => bendArrow([arrow('A', 'B', 'becomes')], { from: 'A', to: 'B', points: [[1, 2]] }),
    { message: 'draw.mjs did not bend anything: the text has no arrow from "A" to "B" with no label, only the one labelled "becomes"' });
});
