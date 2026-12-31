import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crossingNamed, crossingSaid, sameCrossing } from './crossings.mjs';

test('the command says a label over the border of a fence or over a thing by its words and its arrow', () => {
  assert.equal(crossingSaid({ from: 'runner', to: 'personaggio', label: 'legge', over: { kind: 'border', fence: 'repo' } }), 'crosses: label "legge" of runner → personaggio over the border of repo');
  assert.equal(crossingSaid({ from: 'A', to: 'B', label: 'becomes', over: { kind: 'thing', name: 'C' } }), 'crosses: label "becomes" of A → B over C');
});

test('the command says a line or a label over the name of a fence by the name of its fence', () => {
  const over = { kind: 'fence name', fence: 'reg', box: { x: 14, y: 10, width: 40, height: 20 } };
  assert.equal(crossingSaid({ from: 'sistema', to: 'sist', over }), 'crosses: arrow sistema → sist over the name of reg');
  assert.equal(crossingSaid({ from: 'A', to: 'B', label: 'becomes', over }), 'crosses: label "becomes" of A → B over the name of reg');
});

test('a crossing over each kind of what it can pass over is said by its line, and is the same as itself wherever a label or a name stands, as no other', () => {
  const box = { x: 14, y: 10, width: 40, height: 20 };
  const overs = [
    [{ kind: 'thing', name: 'C' }, 'C'],
    [{ kind: 'border', fence: 'F' }, 'the border of F'],
    [{ kind: 'label', from: 'C', to: 'D', label: 'reads', box }, 'label "reads" of C → D'],
    [{ kind: 'fence name', fence: 'F', box }, 'the name of F'],
  ];
  const crossings = overs.map(([over]) => ({ from: 'A', to: 'B', label: 'becomes', over }));
  assert.deepEqual(crossings.map((crossing) => crossingSaid(crossing)), overs.map(([, said]) => `crosses: label "becomes" of A → B over ${said}`));
  const elsewhere = crossings.map((crossing) => ({ ...crossing, over: { ...crossing.over, ...(crossing.over.box && { box: { ...box, x: 200 } }) } }));
  assert.deepEqual(crossings.map((crossing) => elsewhere.findIndex(sameCrossing(crossing))), [0, 1, 2, 3]);
});

test('what an arrow passes over, of a kind strokes.mjs gives and crossings.mjs does not name, stops the program naming the kind instead of becoming a thing', () => {
  const arrow = { from: 'A', to: 'B' };
  assert.deepEqual(crossingNamed({ arrow, part: 'line', over: { kind: 'card', name: 'C' } }), { from: 'A', to: 'B', over: { kind: 'thing', name: 'C' } });
  assert.deepEqual(crossingNamed({ arrow, part: 'line', over: { kind: 'fence', name: 'F' } }).over, { kind: 'border', fence: 'F' });
  assert.throws(() => crossingNamed({ arrow, part: 'line', over: { kind: 'banner', name: 'C' } }), /"banner"/);
});
