import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remembered } from './remembered.mjs';

test('what is asked again is made once, by its key when it has one and by what is asked itself when not, also when nothing was made of it', () => {
  const made = [];
  const make = (asked) => { made.push(asked); return undefined; };
  const byKey = remembered(make, String);
  [[1, 2], [1, 2], [2, 1]].forEach(byKey);
  assert.deepEqual(made, [[1, 2], [2, 1]]);
  const path = [1, 2];
  [path, path, [1, 2]].forEach(remembered(make));
  assert.deepEqual(made.slice(2), [[1, 2], [1, 2]]);
});

test('two that remember share nothing', () => {
  const [one, other] = [remembered(() => ({})), remembered(() => ({}))];
  assert.equal(one('A'), one('A'));
  assert.notEqual(one('A'), other('A'));
});
