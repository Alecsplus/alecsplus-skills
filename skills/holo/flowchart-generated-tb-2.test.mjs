// The first drawing of the texts of the seeds 251 to 500 of 1000 generated from a seed each, top to bottom, with plain cards, and the drawing
// again of each with a card more or an arrow more.
import { TB } from './generated-ceilings-for-tests.mjs';
import { testFirstDrawings, testNeverRefused } from './generated-for-tests.mjs';

const secondQuarter = testFirstDrawings(TB, 2);
testNeverRefused(secondQuarter);
