// The kinds of generated texts and what the first drawings of each may have. `atMost` holds, for each half of the seeds (generated-for-tests.mjs),
// how many drawings may have an arrow passing over a thing, a label covered, the name of a fence covered: each is the count of its half today, and
// a change that covers less writes the lower count here.
//
// What is still covered, after the detours (detours.mjs) and the room added where something is (widening.mjs), comes from two things:
// - texts far more crowded than those a person writes: over the seeds 1 to 300 of TB and LR, the median of those with something covered has 12
//   things and 14 arrows, of those with nothing covered 4 and 1;
// - the label of an arrow between a fence and something the fence holds: the arrow is as long as the margin of the fence, the label is longer and
//   stands across its border. It is the only cause in 44 of the 54 of those texts that have a label covered. No room before a thing makes
//   that arrow longer.
import { generatedText } from './generated-for-tests.mjs';

// The plain cards along a direction other than top to bottom.
const along = (direction, atMost) => ({
  title: `the drawing of a valid text along ${direction} passes every measure at the first go, as top to bottom does, and crosses about as much`,
  textOfSeed: (seed) => generatedText(seed, { direction }),
  where: `${direction}: `,
  atMost,
});

export const TB = {
  title: 'the drawing of a valid text passes every measure at the first go, what its arrows pass over included, and each fence holds its own things and no other; few have an arrow passing over a thing, few a label covered, few the name of a fence',
  textOfSeed: generatedText,
  atMost: { 1: [17, 44, 17], 2: [16, 51, 28] },
};

export const BT = along('BT', { 1: [16, 40, 21], 2: [20, 50, 23] });

// Along the page the name of a fence stands beside the way of the arrows, not across it, so fewer are covered.
export const LR = along('LR', { 1: [12, 46, 12], 2: [8, 47, 14] });
export const RL = along('RL', { 1: [16, 42, 11], 2: [9, 49, 8] });

// The texts in which a card with no mark and no corner word is as often a diamond, a document, a cloud or a database as a plain card. A shape
// is taller than a card, so arrows and labels have more to pass beside.
export const WITH_SHAPES = {
  title: 'the drawing of a valid text with cards of every shape and figures passes every measure at the first go, as the plain ones do, and crosses about as much',
  textOfSeed: (seed) => generatedText(seed, { shapes: true }),
  atMost: { 1: [18, 54, 25], 2: [15, 57, 24] },
};
