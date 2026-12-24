// The first drawing of 1000 texts generated from a seed each, top to bottom, with cards of every shape.
import { test } from 'node:test';
import { assertCrossingsAtMost, firstDrawingsOf, generatedText } from './generated-for-tests.mjs';

// For 1000 texts in which a card with no mark and no corner word is as often one of a shape (a diamond, a cylinder, a document, a
// cloud) as a plain card: 91 have an arrow passing over a thing, 142 a label covered, 104 the name of a fence covered, against the 81, 138 and 99 of the
// texts with plain cards only, since a shape is taller than a card (before the detours of two bends). The drawings the piece before made have 128 and 99 with the measure
// of the caption: the arrows went from 128 to 91 by the detours, the names from 99 to 104 for the reason of the plain ones. The detours of two bends, which free what one bend does not (a wide thing, several in a row), bring them
// to 46, 132 and 78, against the 50, 132 and 81 of the plain ones. The names of fences written at 20 px, not 16, bring them to 48, 138 and 94,
// against the 49, 135 and 94 of the plain ones. The diamond half as tall as wide, judged on its slanting sides, brings them to 47, 139 and 96:
// one with a line of words is narrower than before and taller, so the column is longer and its arrows are turned around more.
const CROSSED_WITH_SHAPES_AT_MOST = 47;
const LABELS_WITH_SHAPES_AT_MOST = 139;
const NAMES_WITH_SHAPES_AT_MOST = 96;

test('the drawing of a valid text with cards of every shape passes every measure at the first go, as the plain ones do, and crosses about as much', () => {
  const counts = firstDrawingsOf((seed) => generatedText(seed, { shapes: true }));
  assertCrossingsAtMost(counts, [CROSSED_WITH_SHAPES_AT_MOST, LABELS_WITH_SHAPES_AT_MOST, NAMES_WITH_SHAPES_AT_MOST]);
});
