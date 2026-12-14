import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bendArrow, nameOfArrow, withBends } from './bends.mjs';
import { Refusal } from './refusals.mjs';

const arrow = (from, to, label) => ({ from, to, dotted: false, label });
const arrows = [arrow('A', 'B', 'becomes'), arrow('A', 'B'), arrow('B', 'C')];

test('an arrow takes the bends the drawing before carried for the arrow of the same things, and label when two arrows go between them, and none otherwise', () => {
  const kept = [{ from: 'A', to: 'B', label: 'becomes', bends: [[10, 20]] }, { from: 'C', to: 'B', bends: [[1, 2]] }, { from: 'A', to: 'B', label: 'old', bends: [[3, 4]] }];
  assert.deepEqual(withBends(arrows, kept).map(({ bends }) => bends), [[[10, 20]], [], []]);
});

test('the only arrow between two things keeps its bends when its label changes or goes', () => {
  const kept = [{ from: 'B', to: 'C', bends: [[1, 2]] }];
  assert.deepEqual(withBends([arrow('B', 'C', 'works on')], kept).map(({ bends }) => bends), [[[1, 2]]]);
  assert.deepEqual(withBends([arrow('B', 'C')], kept).map(({ bends }) => bends), [[[1, 2]]]);
  assert.deepEqual(withBends([arrow('B', 'C', 'works on')], [{ from: 'B', to: 'C', label: 'works on', bends: [[3, 4]] }]).map(({ bends }) => bends), [[[3, 4]]]);
});

test('the name of an arrow in the drawing carries its label only when another arrow goes between the same things', () => {
  assert.deepEqual(arrows.map((one) => nameOfArrow(one, arrows)), [{ from: 'A', to: 'B', label: 'becomes' }, { from: 'A', to: 'B', label: undefined }, { from: 'B', to: 'C', label: undefined }]);
  assert.deepEqual(nameOfArrow(arrow('B', 'C', 'works on'), [arrow('B', 'C', 'works on')]), { from: 'B', to: 'C', label: undefined });
});

test('an arrow is bent by the things it joins, with its label when it has one; no points makes it straight again', () => {
  const bent = bendArrow(arrows, { from: 'A', to: 'B', label: 'becomes', points: [[10, 20], [30, 40]] });
  assert.deepEqual(bent.arrows.map(({ bends }) => bends), [[[10, 20], [30, 40]], undefined, undefined]);
  assert.deepEqual(bendArrow(bent.arrows, { from: 'A', to: 'B', label: 'becomes', points: [] }).arrows.map(({ bends }) => bends), [[], undefined, undefined]);
  assert.deepEqual(bendArrow(arrows, { from: 'A', to: 'B', points: [[5, 6]] }).arrows.map(({ bends }) => bends), [undefined, [[5, 6]], undefined]);
});

test('bending says which arrow it bent, as the arrow the text has now and not as a way to find it among the arrows', () => {
  const { arrows: bent, bentNow } = bendArrow(arrows, { from: 'A', to: 'B', label: 'becomes', points: [[10, 20]] });
  assert.deepEqual(bentNow, [{ ...arrow('A', 'B', 'becomes'), bends: [[10, 20]] }]);
  assert.ok(bent.includes(bentNow[0]));
  assert.deepEqual(bendArrow(arrows, { from: 'B', to: 'C', points: [] }).bentNow, [{ ...arrow('B', 'C'), bends: [] }]);
});

test('an arrow the text does not have is refused by its things and label; one of several between the same things, asked with no label, by the labels it can take', () => {
  const refused = (ask, expected) => assert.throws(() => bendArrow(arrows, { points: [[1, 2]], ...ask }), (error) => error instanceof Refusal && error.message === expected);
  refused({ from: 'A', to: 'Z' }, 'draw.mjs did not bend anything: the text has no arrow from "A" to "Z"');
  refused({ from: 'B', to: 'A' }, 'draw.mjs did not bend anything: the text has no arrow from "B" to "A"');
  refused({ from: 'A', to: 'B', label: 'reads' }, 'draw.mjs did not bend anything: the text has no arrow from "A" to "B" labelled "reads", only the one labelled "becomes" and the one with no label');
  refused({ from: 'B', to: 'C', label: 'reads' }, 'draw.mjs did not bend anything: the text has no arrow from "B" to "C" labelled "reads", only the one with no label');
  refused({ from: 'A', to: 'C' }, 'draw.mjs did not bend anything: the text has no arrow from "A" to "C"');
  assert.throws(() => bendArrow([arrow('A', 'B', 'becomes'), arrow('A', 'B', 'reads')], { from: 'A', to: 'B', points: [[1, 2]] }),
    { message: 'draw.mjs did not bend anything: the text has no arrow from "A" to "B" with no label, only the one labelled "becomes" and the one labelled "reads"' });
  assert.throws(() => bendArrow([arrow('A', 'B', 'becomes')], { from: 'A', to: 'B', label: 'reads', points: [[1, 2]] }),
    { message: 'draw.mjs did not bend anything: the text has no arrow from "A" to "B" labelled "reads", only the one labelled "becomes"' });
});

test('the only arrow between two things is bent by them alone, whatever label it has', () => {
  const only = [arrow('A', 'B', 'becomes')];
  assert.deepEqual(bendArrow(only, { from: 'A', to: 'B', points: [[5, 6]] }).arrows.map(({ bends }) => bends), [[[5, 6]]]);
  assert.deepEqual(bendArrow(only, { from: 'A', to: 'B', label: 'becomes', points: [[5, 6]] }).arrows.map(({ bends }) => bends), [[[5, 6]]]);
});
