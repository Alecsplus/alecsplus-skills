// The timelines of the seeds 26 to 50 of 50 whose moments keep their section, in a file of their own, to run beside the other generated ones.
import { test } from 'node:test';
import { KEPT_SECTIONS_TITLE, assertKeptSectionsInSeeds } from './timelines-for-tests.mjs';

test(`${KEPT_SECTIONS_TITLE} (seeds 26 to 50)`, () => {
  assertKeptSectionsInSeeds(26, 50);
});
