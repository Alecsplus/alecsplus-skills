import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remembered, replayed } from './remembered.mjs';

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

test('items gone through again are the same, each made once and none before it is asked for', () => {
  const made = [];
  const items = replayed((function* () { for (const item of ['A', 'B', 'C']) { made.push(item); yield { item }; } }()));
  const firstOf = (all) => { const [first] = all; return first; };
  assert.equal(firstOf(items), firstOf(items));
  assert.deepEqual(made, ['A']);
  assert.deepEqual([[...items], [...items]].map((all) => all.map(({ item }) => item)), [['A', 'B', 'C'], ['A', 'B', 'C']]);
  assert.deepEqual(made, ['A', 'B', 'C']);
  assert.deepEqual([...replayed([][Symbol.iterator]())], []);
});

test('two that remember share nothing', () => {
  const [one, other] = [remembered(() => ({})), remembered(() => ({}))];
  assert.equal(one('A'), one('A'));
  assert.notEqual(one('A'), other('A'));
});
