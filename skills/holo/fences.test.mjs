import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fencesAround } from './fences.mjs';

const fenceOf = new Map([['card', 'inner'], ['inner', 'outer'], ['outer', null], ['loose', null]]);
const of = (name) => fencesAround(name, (asked) => fenceOf.get(asked));

test('the fences around a thing are its own fence and the fences of that fence, the innermost first', () => {
  assert.deepEqual(of('card'), ['inner', 'outer']);
  assert.deepEqual(of('inner'), ['outer']);
});

test('a thing in no fence, or that the text does not name, has no fences around it', () => {
  assert.deepEqual(of('loose'), []);
  assert.deepEqual(of('outer'), []);
  assert.deepEqual(of('nobody'), []);
});
