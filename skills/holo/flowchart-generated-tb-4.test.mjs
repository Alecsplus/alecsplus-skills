// The first drawing of the texts of the seeds 751 to 1000 of 1000 generated from a seed each, top to bottom, with plain cards, and the drawing
// again of each with a card more or an arrow more.
import { TB } from './generated-ceilings-for-tests.mjs';
import { testFirstDrawings, testNeverRefused } from './generated-for-tests.mjs';

const fourthQuarter = testFirstDrawings(TB, 4);
testNeverRefused(fourthQuarter);
