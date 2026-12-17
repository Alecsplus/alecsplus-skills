// The table of the drawers of a holo text: each type of block, by the first word of the block, has one entry that
// says how to read it and how to draw it, by the contract at the top of flowchart.mjs. A new type is a new entry here
// and a file of its own, not a branch in holo-text.mjs or draw.mjs.

import { drawFlowchart, readFlowchart } from './flowchart.mjs';

const DRAWERS = {
  flowchart: { read: readFlowchart, draw: drawFlowchart },
};

/**
 * The drawer of a block of that `type`. While `flowchart` is the only one, any other first word is read by it too, and
 * its refusal says what the block must start with.
 */
export const drawerFor = (type) => (Object.hasOwn(DRAWERS, type) ? DRAWERS[type] : DRAWERS.flowchart);
