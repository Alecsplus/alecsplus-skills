// The first drawing of 1000 texts generated from a seed each, top to bottom, with plain cards.
import { test } from 'node:test';
import { assertCrossingsAtMost, firstDrawingsOf, generatedText } from './generated-for-tests.mjs';

// How many of the 1000 generated texts have, at the first drawing, an arrow passing over a thing no detour took it around:
// 244 before the first drawing turned arrows around things; 66 before the caption of a person and of Claude was part of its figure, so
// an arrow over a caption alone was not said: the measure that says it, on the drawings the piece before made, gives 131. The rise
// from 66 to 81 is the measure's, which is stricter; the detours that now go round captions are what bring 131 down to 81; the detours of
// two bends, which free what one bend does not (a wide thing, several in a row), bring 81 down to 50; 49 since the names of fences are
// written at 20 px, not 16.
const CROSSED_AT_MOST = 49;
// How many have a label over another, over a thing or across the border of a fence, or an arrow over a label, that
// neither its other side nor a detour took away: 147 with labels only on their free side, before the first drawing
// turned arrows around them; 107 before a label with no free place by the middle of its arrow went on along it; 71 when
// a label over a thing or across the border of a fence was not said; 134 before a label with no free place went under a
// line rather than over a name, 138 after, at the cost of 10 fewer names covered; 132 after the detours of two bends;
// 135 since the names of fences are written at 20 px, not 16, and what a fence holds starts lower.
const LABELS_CROSSED_AT_MOST = 135;
// How many have the name of a fence under the line of an arrow or under a label: 210 with a line over one and 51 with a
// label over one before the page saw the names; 103 before a label with no free place went under a line rather than over one;
// 93 before the caption of a person and of Claude was part of its figure. The measure of the caption does not change this number
// (the drawings the piece before made have 93 with it); the 99 comes from the detours, which go round captions and so pass over
// the names of fences; 81 after the detours of two bends, which leave fewer arrows over a thing and so fewer turned around;
// 94 since the names are written at 20 px, not 16: a name takes more of the page (with the same room and the names at 16 px they are 78).
const NAMES_CROSSED_AT_MOST = 94;

test('the drawing of a valid text passes every measure at the first go, what its arrows pass over included, and each fence holds its own things and no other; few have an arrow passing over a thing, few a label covered, few the name of a fence', () => {
  assertCrossingsAtMost(firstDrawingsOf(generatedText), [CROSSED_AT_MOST, LABELS_CROSSED_AT_MOST, NAMES_CROSSED_AT_MOST]);
});
