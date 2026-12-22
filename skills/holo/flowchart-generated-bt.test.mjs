// The first drawing of 1000 texts generated from a seed each, along BT, with plain cards.
import { test } from 'node:test';
import { assertCrossingsAtMost, firstDrawingsOf, generatedText } from './generated-for-tests.mjs';

// How many of the same 1000 texts along BT have an arrow passing over a thing, a label covered, the name of a fence covered, as measured when
// the first drawing first laid them out along it. Before the caption of a person and of Claude was part of its figure they were 66, 137 and 90.
// The arrows over a thing rose with the measure of the caption (the drawings the piece before made have 120 with it), and the detours that go
// round captions bring them to 76; the names rose from 90 to 96 and the labels by 2, because those detours go round captions and pass over the
// names of fences, not because of the measure. The detours of two bends, which free what one bend does not (a wide thing, several in a row),
// bring them to 47, 132 and 72. The names of fences written at 20 px, not 16, bring them to 47, 137 and 83: a name takes more of the page
// (with the same room and the names at 16 px, 74 are covered), and what a fence holds starts further from its top.
const BT_AT_MOST = [47, 137, 83];

test('the drawing of a valid text along BT passes every measure at the first go, as top to bottom does, and crosses about as much', () => {
  assertCrossingsAtMost(firstDrawingsOf((seed) => generatedText(seed, { direction: 'BT' })), BT_AT_MOST, 'BT: ');
});
