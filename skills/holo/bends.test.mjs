import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bendArrow, bendArrows, bentToSave, nameOfArrow, withBends } from './bends.mjs';
import { Refusal } from './refusals.mjs';
import { arrow } from './things-for-tests.mjs';

const arrows = [arrow('A', 'B', 'becomes'), arrow('A', 'B'), arrow('B', 'C')];

test('an arrow takes the bends the drawing before carried for the arrow of the same things, and label when two arrows go between them, and none otherwise', () => {
  const kept = [{ from: 'A', to: 'B', label: 'becomes', bends: [[10, 20]] }, { from: 'C', to: 'B', bends: [[1, 2]] }, { from: 'A', to: 'B', label: 'old', bends: [[3, 4]] }];
  assert.deepEqual(withBends(arrows, kept).arrows.map(({ bends }) => bends), [[[10, 20]], [], []]);
});

test('the only arrow between two things keeps its bends when its label changes or goes', () => {
  const kept = [{ from: 'B', to: 'C', bends: [[1, 2]] }];
  assert.deepEqual(withBends([arrow('B', 'C', 'works on')], kept).arrows.map(({ bends }) => bends), [[[1, 2]]]);
  assert.deepEqual(withBends([arrow('B', 'C')], kept).arrows.map(({ bends }) => bends), [[[1, 2]]]);
  assert.deepEqual(withBends([arrow('B', 'C', 'works on')], [{ from: 'B', to: 'C', label: 'works on', bends: [[3, 4]] }]).arrows.map(({ bends }) => bends), [[[3, 4]]]);
});

test('--bend names an arrow by its label only when another arrow goes between the same things', () => {
  assert.deepEqual(arrows.map((one) => nameOfArrow(one, arrows)), [{ from: 'A', to: 'B', label: 'becomes' }, { from: 'A', to: 'B', label: undefined }, { from: 'B', to: 'C', label: undefined }]);
  assert.deepEqual(nameOfArrow(arrow('B', 'C', 'works on'), [arrow('B', 'C', 'works on')]), { from: 'B', to: 'C', label: undefined });
});

const bendsOfLabels = (arrowsNow, kept) => withBends(arrowsNow, kept).arrows.map(({ bends }) => bends);

test('a bend kept for the only arrow between two things goes to it whatever its label, and one saved with a label does not jump to a new arrow with none', () => {
  const kept = [{ from: 'A', to: 'B', label: 'reads', bends: [[1, 2]] }];
  assert.deepEqual(bendsOfLabels([arrow('A', 'B', 'works on')], kept), [[[1, 2]]]);
  assert.deepEqual(bendsOfLabels([arrow('A', 'B', 'reads'), arrow('A', 'B')], kept), [[[1, 2]], []]);
  assert.deepEqual(bendsOfLabels([arrow('A', 'B'), arrow('A', 'B', 'reads')], kept), [[], [[1, 2]]]);
});

test('of two arrows with the same things and label each takes the bends saved for it, also when only one had some or the drawing did not say which had them', () => {
  const twins = [arrow('A', 'B'), arrow('A', 'B'), arrow('B', 'C')];
  for (const each of [[[[1, 2]], [[3, 4]], []], [[[1, 2]], [], []], [[], [[3, 4]], [[5, 6]]]]) {
    const bent = twins.map((one, index) => ({ ...one, bends: each[index] }));
    const again = withBends(twins, bentToSave(bent));
    assert.deepEqual([again.arrows, again.dropped], [bent, []]);
  }
  const unsaid = [{ from: 'A', to: 'B', label: undefined, bends: [[1, 2]] }, { from: 'A', to: 'B', label: undefined, bends: [[3, 4]] }];
  assert.deepEqual(withBends(twins, unsaid), { arrows: [{ ...twins[0], bends: [[1, 2]] }, { ...twins[1], bends: [[3, 4]] }, { ...twins[2], bends: [] }], dropped: [] });
  assert.deepEqual(withBends(twins, unsaid.slice(0, 1)).arrows.map(({ bends }) => bends), [[[1, 2]], [], []]);
});

test('a kept bend that no arrow takes is given back as dropped: its arrow went, was turned round, or changed its label beside another', () => {
  const two = [arrow('A', 'B', 'x'), arrow('A', 'B', 'y')];
  const kept = [{ from: 'A', to: 'B', label: 'x', bends: [[1, 2]] }, { from: 'A', to: 'C', bends: [[3, 4]] }, { from: 'D', to: 'E', label: 'z', bends: [[5, 6]] }];
  assert.deepEqual(withBends(two, kept).dropped, kept.slice(1));
  assert.deepEqual(withBends([arrow('A', 'B', 'z'), arrow('A', 'B', 'y')], kept.slice(0, 1)).dropped.map(({ from, to, label }) => ({ from, to, label })), [{ from: 'A', to: 'B', label: 'x' }]);
  assert.deepEqual(withBends([arrow('A', 'B', 'z')], [{ from: 'A', to: 'B', label: 'x', bends: [[1, 2]] }, { from: 'A', to: 'B', label: 'y', bends: [[7, 8]] }]).dropped.map(({ label }) => label), ['y']);
  assert.deepEqual(withBends([arrow('B', 'A', 'x')], kept.slice(0, 1)).dropped.map(({ from, to }) => `${from}${to}`), ['AB']);
  assert.deepEqual(withBends(arrows, []).dropped, []);
});

test('an arrow is bent by the things it joins, with its label when it has one; no points takes its bends away', () => {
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

test('several bends are applied in order, the last of an arrow winning, and bentNow is the arrows bent, as they stand in the result', () => {
  const { arrows: bent, bentNow } = bendArrows(arrows, [
    { from: 'B', to: 'C', points: [[1, 1]] }, { from: 'A', to: 'B', label: 'becomes', points: [[2, 2]] }, { from: 'B', to: 'C', points: [[3, 3]] },
  ]);
  assert.deepEqual(bent.map(({ bends }) => bends), [[[2, 2]], undefined, [[3, 3]]]);
  assert.deepEqual(bentNow, [bent[2], bent[0]]);
  assert.deepEqual(bendArrows(arrows, []), { arrows, bentNow: [] });
});

const twins = [arrow('A', 'B'), arrow('B', 'C'), arrow('A', 'B')];
const bendsAfter = (arrowsNow, ask) => bendArrow(arrowsNow, { from: 'A', to: 'B', points: [[5, 6]], ...ask }).arrows.map(({ bends }) => bends);

test('of the arrows with the same things and label --bend says which by nth, in the order of the text; the others stay as they are', () => {
  assert.deepEqual(bendsAfter(twins, { nth: 2 }), [undefined, undefined, [[5, 6]]]);
  assert.deepEqual(bendsAfter(twins, { nth: 1 }), [[[5, 6]], undefined, undefined]);
  assert.deepEqual(bendsAfter(twins, { nth: 2, points: [] }), [undefined, undefined, []]);
  const read = [arrow('A', 'B', 'reads'), arrow('A', 'B'), arrow('A', 'B', 'reads')];
  assert.deepEqual(bendsAfter(read, { label: 'reads', nth: 2 }), [undefined, undefined, [[5, 6]]]);
  assert.deepEqual(bendsAfter([arrow('A', 'B', 'reads')], { nth: 1 }), [[[5, 6]]]);
});

test('arrows named alike asked with no nth are refused, saying how many they are and how each is named, to straighten one too, though one alone is bent', () => {
  const refused = (arrowsNow, ask, expected) => assert.throws(() => bendsAfter(arrowsNow, ask),
    (error) => error instanceof Refusal && error.message === `draw.mjs did not bend anything: ${expected}`);
  const which = 'the text has 2 arrows from "A" to "B" with no label: say which, in the order of the text: nth=1, nth=2';
  refused(twins, {}, which);
  refused([twins[0], { ...twins[2], bends: [[1, 2]] }], { points: [] }, which);
  refused([arrow('A', 'B', 'reads'), arrow('A', 'B', 'reads'), arrow('A', 'B', 'reads')], { label: 'reads' },
    'the text has 3 arrows from "A" to "B" labelled "reads": say which, in the order of the text: nth=1, nth=2, nth=3');
});

test('an nth over how many arrows are named so is refused, saying how many they are', () => {
  assert.throws(() => bendsAfter(twins, { nth: 3 }), { message: 'draw.mjs did not bend anything: the text has 2 arrows from "A" to "B" with no label, not 3' });
  assert.throws(() => bendsAfter([arrow('A', 'B', 'reads')], { nth: 2 }), { message: 'draw.mjs did not bend anything: the text has 1 arrow from "A" to "B" labelled "reads", not 2' });
});

test('a label the arrows between two things do not have is refused counting those named alike, with the nth that names each', () => {
  assert.throws(() => bendsAfter(twins, { label: '2' }), { message: 'draw.mjs did not bend anything: the text has no arrow from "A" to "B" labelled "2", only 2 with no label (nth=1, nth=2)' });
  assert.throws(() => bendsAfter([arrow('A', 'B', 'reads'), arrow('A', 'B', 'reads'), arrow('A', 'B', 'writes')], {}),
    { message: 'draw.mjs did not bend anything: the text has no arrow from "A" to "B" with no label, only 2 labelled "reads" (nth=1, nth=2) and the one labelled "writes"' });
});

test('--bend names one of the arrows with the same things and label by its nth too', () => {
  assert.deepEqual(twins.map((one) => nameOfArrow(one, twins)), [
    { from: 'A', to: 'B', label: undefined, nth: 1 }, { from: 'B', to: 'C', label: undefined }, { from: 'A', to: 'B', label: undefined, nth: 2 },
  ]);
});
