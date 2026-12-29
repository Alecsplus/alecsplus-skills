// The kinds of generated texts and what the first drawings of each may have. `atMost` holds, for each half of the seeds (generated-for-tests.mjs),
// how many drawings may have an arrow passing over a thing, a label covered, the name of a fence covered: each is the count of its half, and the
// two of a kind add up to the ceiling of the 1000 texts, which is what the story above the kind counts.
import { generatedText } from './generated-for-tests.mjs';

// The plain cards along a direction other than top to bottom.
const along = (direction, atMost) => ({
  title: `the drawing of a valid text along ${direction} passes every measure at the first go, as top to bottom does, and crosses about as much`,
  textOfSeed: (seed) => generatedText(seed, { direction }),
  where: `${direction}: `,
  atMost,
});

// How many of the same 1000 texts along BT have an arrow passing over a thing, a label covered, the name of a fence covered, as measured when
// the first drawing first laid them out along it. Before the caption of a person and of Claude was part of its figure they were 66, 137 and 90.
// The arrows over a thing rose with the measure of the caption (the drawings the piece before made have 120 with it), and the detours that go
// round captions bring them to 76; the names rose from 90 to 96 and the labels by 2, because those detours go round captions and pass over the
// names of fences, not because of the measure. The detours of two bends, which free what one bend does not (a wide thing, several in a row),
// bring them to 47, 132 and 72. The names of fences written at 20 px, not 16, bring them to 47, 137 and 83: a name takes more of the page
// (with the same room and the names at 16 px, 74 are covered), and what a fence holds starts further from its top.
export const BT = along('BT', { 1: [22, 63, 39], 2: [25, 74, 44] });

// How many of the same 1000 texts along LR have an arrow passing over a thing, a label covered, the name of a fence covered, as measured when
// the first drawing first laid them out along it: it was 58, 153 and 76 before the label of an arrow from what stands beside the column had its
// room along it, and 56, 139 and 71 before the caption of a person and of Claude was part of its figure. The arrows over a thing rose with the
// measure of the caption (the drawings the piece before made have 90 with it), and the detours that go round captions bring them to 67; the
// names rose from 71 to 76 and the labels by 1, because those detours go round captions and pass over the names of fences, not because of the measure. The detours of two bends, which free what one bend does not (a wide thing, several in a row), bring the
// arrows over a thing to 35 and the names to 67; the labels stay at 140. The names of fences written at 20 px, not 16, bring them to 33, 140 and 70.
export const LR = along('LR', { 1: [21, 69, 35], 2: [12, 71, 35] });

// How many of the same 1000 texts along RL have an arrow passing over a thing, a label covered, the name of a fence covered, as measured when
// the first drawing first laid them out along it: it was 59, 156 and 62 before the label of an arrow from what stands beside the column had its
// room along it, and 51, 128 and 51 before the caption of a person and of Claude was part of its figure. The arrows over a thing rose with the
// measure of the caption (the drawings the piece before made have 96 with it), and the detours that go round captions bring them to 60; the
// names rose from 51 to 53 because those detours go round captions and pass over the names of fences, not because of the measure. The detours of two bends, which free what one bend does not (a wide thing, several in a row), bring them to
// 38, 127 and 44. The names of fences written at 20 px, not 16, bring them to 34, 129 and 50.
export const RL = along('RL', { 1: [21, 63, 23], 2: [13, 66, 27] });
