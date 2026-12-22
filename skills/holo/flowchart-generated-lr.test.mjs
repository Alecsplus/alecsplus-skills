// The first drawing of 1000 texts generated from a seed each, along LR, with plain cards.
import { test } from 'node:test';
import { assertCrossingsAtMost, firstDrawingsOf, generatedText } from './generated-for-tests.mjs';

// How many of the same 1000 texts along LR have an arrow passing over a thing, a label covered, the name of a fence covered, as measured when
// the first drawing first laid them out along it: it was 58, 153 and 76 before the label of an arrow from what stands beside the column had its
// room along it, and 56, 139 and 71 before the caption of a person and of Claude was part of its figure. The arrows over a thing rose with the
// measure of the caption (the drawings the piece before made have 90 with it), and the detours that go round captions bring them to 67; the
// names rose from 71 to 76 and the labels by 1, because those detours go round captions and pass over the names of fences, not because of the measure. The detours of two bends, which free what one bend does not (a wide thing, several in a row), bring the
// arrows over a thing to 35 and the names to 67; the labels stay at 140. The names of fences written at 20 px, not 16, bring them to 33, 140 and 70.
const LR_AT_MOST = [33, 140, 70];

test('the drawing of a valid text along LR passes every measure at the first go, as top to bottom does, and crosses about as much', () => {
  assertCrossingsAtMost(firstDrawingsOf((seed) => generatedText(seed, { direction: 'LR' })), LR_AT_MOST, 'LR: ');
});
