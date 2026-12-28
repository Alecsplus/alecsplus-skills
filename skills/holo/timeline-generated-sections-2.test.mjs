// The timelines of the seeds 8 to 14 of 14 whose moments change section, in a file of their own, to run beside the other generated ones.
import { test } from 'node:test';
import { SECTION_CHANGES_TITLE, assertSectionChangesInSeeds } from './timelines-for-tests.mjs';

test(`${SECTION_CHANGES_TITLE} (seeds 8 to 14)`, () => {
  assertSectionChangesInSeeds(8, 14);
});
