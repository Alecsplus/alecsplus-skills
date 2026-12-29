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

// How many of the 1000 generated texts have, at the first drawing, an arrow passing over a thing no detour took it around:
// 244 before the first drawing turned arrows around things; 66 before the caption of a person and of Claude was part of its figure, so
// an arrow over a caption alone was not said: the measure that says it, on the drawings the piece before made, gives 131. The rise
// from 66 to 81 is the measure's, which is stricter; the detours that now go round captions are what bring 131 down to 81; the detours of
// two bends, which free what one bend does not (a wide thing, several in a row), bring 81 down to 50; 49 since the names of fences are
// written at 20 px, not 16.
// How many have a label over another, over a thing or across the border of a fence, or an arrow over a label, that
// neither its other side nor a detour took away: 147 with labels only on their free side, before the first drawing
// turned arrows around them; 107 before a label with no free place by the middle of its arrow went on along it; 71 when
// a label over a thing or across the border of a fence was not said; 134 before a label with no free place went under a
// line rather than over a name, 138 after, at the cost of 10 fewer names covered; 132 after the detours of two bends;
// 135 since the names of fences are written at 20 px, not 16, and what a fence holds starts lower.
// How many have the name of a fence under the line of an arrow or under a label: 210 with a line over one and 51 with a
// label over one before the page saw the names; 103 before a label with no free place went under a line rather than over one;
// 93 before the caption of a person and of Claude was part of its figure. The measure of the caption does not change this number
// (the drawings the piece before made have 93 with it); the 99 comes from the detours, which go round captions and so pass over
// the names of fences; 81 after the detours of two bends, which leave fewer arrows over a thing and so fewer turned around;
// 94 since the names are written at 20 px, not 16: a name takes more of the page (with the same room and the names at 16 px they are 78).
export const TB = {
  title: 'the drawing of a valid text passes every measure at the first go, what its arrows pass over included, and each fence holds its own things and no other; few have an arrow passing over a thing, few a label covered, few the name of a fence',
  textOfSeed: generatedText,
  atMost: { 1: [28, 54, 39], 2: [19, 65, 50] },
};

// How many of the same 1000 texts along BT have an arrow passing over a thing, a label covered, the name of a fence covered, as measured when
// the first drawing first laid them out along it. Before the caption of a person and of Claude was part of its figure they were 66, 137 and 90.
// The arrows over a thing rose with the measure of the caption (the drawings the piece before made have 120 with it), and the detours that go
// round captions bring them to 76; the names rose from 90 to 96 and the labels by 2, because those detours go round captions and pass over the
// names of fences, not because of the measure. The detours of two bends, which free what one bend does not (a wide thing, several in a row),
// bring them to 47, 132 and 72. The names of fences written at 20 px, not 16, bring them to 47, 137 and 83: a name takes more of the page
// (with the same room and the names at 16 px, 74 are covered), and what a fence holds starts further from its top.
export const BT = along('BT', { 1: [21, 56, 38], 2: [25, 65, 43] });

// How many of the same 1000 texts along LR have an arrow passing over a thing, a label covered, the name of a fence covered, as measured when
// the first drawing first laid them out along it: it was 58, 153 and 76 before the label of an arrow from what stands beside the column had its
// room along it, and 56, 139 and 71 before the caption of a person and of Claude was part of its figure. The arrows over a thing rose with the
// measure of the caption (the drawings the piece before made have 90 with it), and the detours that go round captions bring them to 67; the
// names rose from 71 to 76 and the labels by 1, because those detours go round captions and pass over the names of fences, not because of the measure. The detours of two bends, which free what one bend does not (a wide thing, several in a row), bring the
// arrows over a thing to 35 and the names to 67; the labels stay at 140. The names of fences written at 20 px, not 16, bring them to 33, 140 and 70.
export const LR = along('LR', { 1: [21, 67, 33], 2: [12, 71, 36] });

// How many of the same 1000 texts along RL have an arrow passing over a thing, a label covered, the name of a fence covered, as measured when
// the first drawing first laid them out along it: it was 59, 156 and 62 before the label of an arrow from what stands beside the column had its
// room along it, and 51, 128 and 51 before the caption of a person and of Claude was part of its figure. The arrows over a thing rose with the
// measure of the caption (the drawings the piece before made have 96 with it), and the detours that go round captions bring them to 60; the
// names rose from 51 to 53 because those detours go round captions and pass over the names of fences, not because of the measure. The detours of two bends, which free what one bend does not (a wide thing, several in a row), bring them to
// 38, 127 and 44. The names of fences written at 20 px, not 16, bring them to 34, 129 and 50. The fences that stand in a row (fence-rows.mjs)
// bring the names to 52: in seeds 381 and 961 the row moves what stands around it, and an arrow comes to pass over the name of a fence.
export const RL = along('RL', { 1: [21, 60, 24], 2: [13, 63, 27] });

// For 1000 texts in which a card with no mark and no corner word is as often a diamond, a document, a cloud or a database
// as a plain card: 91 have an arrow passing over a thing, 142 a label covered, 104 the name of a fence covered, against the 81, 138 and 99 of the
// texts with plain cards only, since a shape is taller than a card (before the detours of two bends). The drawings the piece before made have 128 and 99 with the measure
// of the caption: the arrows went from 128 to 91 by the detours, the names from 99 to 104 for the reason of the plain ones. The detours of two bends, which free what one bend does not (a wide thing, several in a row), bring them
// to 46, 132 and 78, against the 50, 132 and 81 of the plain ones. The names of fences written at 20 px, not 16, bring them to 48, 138 and 94,
// against the 49, 135 and 94 of the plain ones. The diamond half as tall as wide, judged on its slanting sides, brings them to 47, 139 and 96:
// one with a line of words is narrower than before and taller, so the column is longer and its arrows are turned around more.
// The database drawn as a figure with its name under it, no more as a card with its words inside, brings them to 44, 136 and 95: it is
// narrower than its card was, so arrows and labels pass beside it more often. In the second half the names of fences go from 48 to 51 (in the
// first from 48 to 44): a database takes 58 px more down the page, a drawing 12 on average, and longer arrows pass over more of it.
// An arrow from the side of a database lands on its strokes or on the words of its name, no more on the empty page beside them: that brings
// them to 43, 136 and 96, as many names as before the database was a figure. The one name more is in seed 43 alone, where the arrow from n6 to
// n13 no more passes over a thing: it is turned around it, as detours.mjs does, and covers the name of a fence.
// The fences that stand in a row (fence-rows.mjs) bring them to 41, 136 and 98. The two names more are in seeds 387 and 544, where the row
// moves what stands around it and an arrow comes to pass over the name of a fence.
// The document and the cloud drawn as figures with their name under them, no more as cards with their words inside, bring them to 45, 144 and
// 97: the things have changed size and what turns the arrows around them has not been fitted to it, so these are counts to win back.
// Two things of a lane stand apart by what the label of the arrow between them asks (layout-column.mjs), and a label with no free place
// square to its arrow is laid flat beside it (drawn-line.mjs). For TB, BT, LR, RL and the shapes, in this order, the arrows over a thing,
// the labels and the names covered go from 49, 135, 94; 47, 137, 83; 33, 140, 70; 34, 129, 52; 45, 144, 97 to 47, 119, 89; 46, 121, 81;
// 33, 138, 69; 34, 123, 51; 46, 130, 92. The one arrow more over a thing of the shapes is in seed 464, where n16 comes down to make room
// for a label and the arrow from n3 to it comes to pass over n13. In seeds 887 and 973 along LR a name is covered that was not: a label
// laid flat no more stands across a border, so a detour that would put it there again is not taken, and its arrow stays over the name. With
// seed 566, where a name is no more covered, the second half of LR goes from 35 names to 36.
export const WITH_SHAPES = {
  title: 'the drawing of a valid text with cards of every shape and figures passes every measure at the first go, as the plain ones do, and crosses about as much',
  textOfSeed: (seed) => generatedText(seed, { shapes: true }),
  atMost: { 1: [24, 62, 45], 2: [22, 68, 47] },
};
