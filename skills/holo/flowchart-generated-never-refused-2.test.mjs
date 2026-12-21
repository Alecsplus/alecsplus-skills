// The drawing again of the texts of the seeds 501 to 1000 of 1000 generated from a seed each, with a card more or an arrow more: it is never refused.
import { test } from 'node:test';
import { assertNeverRefusedInSeeds } from './generated-for-tests.mjs';

test('a text drawn again with a card more and a line more in a card, or with an arrow more between things it had, is never refused: what its arrows pass over anew is said (seeds 501 to 1000)', () => {
  assertNeverRefusedInSeeds(501, 1000);
});
