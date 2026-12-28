// The timelines from a seed with a moment on another row, in a file of their own, to run beside the other generated ones.
import { test } from 'node:test';
import { OTHER_ROWS_TITLE, assertOtherRowsInSeeds } from './timelines-for-tests.mjs';

test(OTHER_ROWS_TITLE, () => {
  assertOtherRowsInSeeds(1, 8);
});
