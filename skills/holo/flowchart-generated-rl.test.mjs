// The first drawing of 1000 texts generated from a seed each, along RL, with plain cards.
import { test } from 'node:test';
import { assertCrossingsAtMost, firstDrawingsOf, generatedText } from './generated-for-tests.mjs';

// How many of the same 1000 texts along RL have an arrow passing over a thing, a label covered, the name of a fence covered, as measured when
// the first drawing first laid them out along it: it was 59, 156 and 62 before the label of an arrow from what stands beside the column had its
// room along it, and 51, 128 and 51 before the caption of a person and of Claude was part of its figure. The arrows over a thing rose with the
// measure of the caption (the drawings the piece before made have 96 with it), and the detours that go round captions bring them to 60; the
// names rose from 51 to 53 because those detours go round captions and pass over the names of fences, not because of the measure. The detours of two bends, which free what one bend does not (a wide thing, several in a row), bring them to
// 38, 127 and 44. The names of fences written at 20 px, not 16, bring them to 34, 129 and 50.
const RL_AT_MOST = [34, 129, 50];

test('the drawing of a valid text along RL passes every measure at the first go, as top to bottom does, and crosses about as much', () => {
  assertCrossingsAtMost(firstDrawingsOf((seed) => generatedText(seed, { direction: 'RL' })), RL_AT_MOST, 'RL: ');
});
