import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameOfArrow, sameWhich, whichOf, whichSaid } from './arrow-names.mjs';
import { arrow } from './things-for-tests.mjs';

const arrows = [arrow('A', 'B', 'becomes'), arrow('A', 'B'), arrow('B', 'C')];
const twins = [arrow('A', 'B'), arrow('B', 'C'), arrow('A', 'B')];

test('--bend names an arrow by its label only when another arrow goes between the same things', () => {
  assert.deepEqual(arrows.map((one) => nameOfArrow(one, arrows)), [{ from: 'A', to: 'B', label: 'becomes' }, { from: 'A', to: 'B', label: undefined }, { from: 'B', to: 'C', label: undefined }]);
  assert.deepEqual(nameOfArrow(arrow('B', 'C', 'works on'), [arrow('B', 'C', 'works on')]), { from: 'B', to: 'C', label: undefined });
});

test('--bend names one of the arrows with the same things and label by its nth too', () => {
  assert.deepEqual(twins.map((one) => nameOfArrow(one, twins)), [
    { from: 'A', to: 'B', label: undefined, nth: 1 }, { from: 'B', to: 'C', label: undefined }, { from: 'A', to: 'B', label: undefined, nth: 2 },
  ]);
});

test('which arrow it is of those between the same things is said by its label, its nth or both, and not at all for the only one', () => {
  const saidOf = (all) => all.map((one) => whichOf(one, all)).map((which) => which && whichSaid(which));
  assert.deepEqual(saidOf(arrows), ['labelled "becomes"', 'with no label', undefined]);
  assert.deepEqual(saidOf(twins), ['nth=1', undefined, 'nth=2']);
  assert.deepEqual(saidOf([arrow('A', 'B', 'reads'), arrow('A', 'B'), arrow('A', 'B', 'reads')]), ['labelled "reads" nth=1', 'with no label', 'labelled "reads" nth=2']);
});

test('two say the same arrow by its label and its nth, the first when none is said; one that says no arrow is any of them', () => {
  assert.ok(sameWhich({ label: 'reads' }, { label: 'reads', nth: 1 }));
  assert.ok(!sameWhich({ label: 'reads' }, { label: 'reads', nth: 2 }));
  assert.ok(!sameWhich({ label: undefined }, { label: 'reads' }));
  assert.ok(sameWhich(undefined, { label: 'reads', nth: 2 }) && sameWhich({ nth: 2 }, undefined));
});
