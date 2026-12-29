// The first drawing of the texts of the seeds 1 to 500 of 1000 generated from a seed each, top to bottom, with plain cards, and the drawing
// again of each with a card more or an arrow more.
import { TB } from './generated-ceilings-for-tests.mjs';
import { testFirstDrawings, testNeverRefused } from './generated-for-tests.mjs';

const firstHalf = testFirstDrawings(TB, 1);
testNeverRefused(firstHalf);
