// Where two opposite arrows land on a person or on Claude, a figure with its name: apart, on the nearer of the two, passing over neither.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowEnds } from './arrow-ends.mjs';
import { NAMES, WAYS, assertPassOverNoPart, placedAlong, testPassOverNoPart } from './opposite-arrows-for-tests.mjs';
import { footprint, partsAt } from './thing-room.mjs';
import { arrow, card } from './things-for-tests.mjs';

test('of four arrows no two opposite ones end on the same point of a person or of Claude, where they would cross, when the figure or the name has room for them', () => {
  const [there, ...back] = [arrow('A', 'B', 'one<br>two<br>three'), arrow('B', 'A', 'yes'), arrow('B', 'A'), arrow('B', 'A')];
  for (const kind of ['person', 'claude']) {
    for (const other of ['person', 'claude']) {
      const things = [{ ...card('A'), kind }, { ...card('B'), kind: other, text: NAMES[1] }];
      for (const way of WAYS) {
        const [ends, ...opposite] = arrowEnds([there, ...back], things, placedAlong(things, way, 60)).map((points) => points.map(String));
        for (const others of opposite) assert.ok(!ends.some((point) => others.includes(point)), `${kind} and ${other}, ${way}: ${ends.join(' to ')} and ${others.join(' to ')} meet`);
      }
    }
  }
});

test('two opposite arrows between two people one above the other pass over neither the figure nor the name of the one they reach, however long the names', () => {
  const names = ['Io', 'il cliente', 'la cucina', 'la persona alla cassa', 'chi apre il negozio la mattina'];
  for (const text of names) {
    for (const other of names) {
      const things = [{ ...card('A'), kind: 'person', text }, { ...card('B'), kind: 'person', text: other }];
      const [above, below] = things.map((thing) => footprint(thing));
      assertPassOverNoPart(things, new Map([['A', { ...above, x: 0, y: 0 }], ['B', { ...below, x: 0, y: above.height + 65.5 }]]));
    }
  }
});

testPassOverNoPart('claude', 'claude');

test('where the way to the figure and the way to the name are both clear, two opposite arrows land on the nearer of the two', () => {
  for (const kind of ['person', 'claude']) {
    const thing = { ...card('A'), kind, text: 'the person at the cash desk' };
    const [figure, name] = partsAt(thing, { ...footprint(thing), x: 0, y: 0 });
    for (const [near, where] of [[figure, 'figure'], [name, 'name']]) {
      for (const [side, y] of [['above', -300], ['below', 300]]) {
        const around = new Map([['A', { ...footprint(thing), x: 0, y: 0 }], ['B', { x: near.x + near.width / 2 - 50, y, width: 100, height: 60 }]]);
        const [[start], [, end]] = arrowEnds([arrow('A', 'B'), arrow('B', 'A')], [thing, card('B')], around);
        for (const [x] of [start, end]) assert.ok(x >= near.x - 1 && x <= near.x + near.width + 1, `${kind}, the card ${side} the ${where}: ${start} and ${end}, not on ${JSON.stringify(near)}`);
      }
    }
  }
});
