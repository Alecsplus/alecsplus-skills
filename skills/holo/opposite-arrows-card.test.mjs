// Two opposite arrows between a card and each thing they can join: they stand at the same points whichever is written first, and open away from each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowEnds } from './arrow-ends.mjs';
import { assertOpenApart, testOppositeOpenApartFrom } from './opposite-arrows-for-tests.mjs';
import { arrow, card } from './things-for-tests.mjs';

test('two opposite arrows between the same two things stand at the same points whichever is written first, and open away from each other, in every direction and at every distance', () => {
  const things = ['Forno', 'Banco'].map(card);
  // By the side the second card stands on: where it is, `gap` px from the first.
  const sides = { below: (gap) => [0, 60 + gap], above: (gap) => [0, -60 - gap], right: (gap) => [200 + gap, 0], left: (gap) => [-200 - gap, 0] };
  for (const [side, at] of Object.entries(sides)) {
    for (const gap of [60, 298, 900]) {
      const [x, y] = at(gap);
      const around = new Map([['Forno', { x: 0, y: 0, width: 200, height: 60 }], ['Banco', { x, y, width: 200, height: 60 }]]);
      const [there, back] = arrowEnds([arrow('Forno', 'Banco'), arrow('Banco', 'Forno')], things, around);
      assert.deepEqual(arrowEnds([arrow('Banco', 'Forno'), arrow('Forno', 'Banco')], things, around), [back, there], `${side}, ${gap} px`);
      assertOpenApart(there, back, `${side}, ${gap} px`);
    }
  }
});


testOppositeOpenApartFrom('a card');
