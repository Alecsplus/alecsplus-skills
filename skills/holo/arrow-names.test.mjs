import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameOfArrow } from './arrow-names.mjs';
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
