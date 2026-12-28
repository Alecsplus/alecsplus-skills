// The timelines of the seeds 1 to 25 of 50 whose moments keep their section, in a file of their own, to run beside the other generated ones.
import { test } from 'node:test';
import { KEPT_SECTIONS_TITLE, assertKeptSectionsInSeeds } from './timelines-for-tests.mjs';

test(`${KEPT_SECTIONS_TITLE} (seeds 1 to 25)`, () => {
  assertKeptSectionsInSeeds(1, 25);
});
