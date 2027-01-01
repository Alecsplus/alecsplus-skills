// The drawer of a state diagram block of a holo text, by the contract at the top of drawers.mjs: the flowchart's, with
// the reader of a state diagram (state-text.mjs). A state is a card, a transition an arrow, the start and the end two
// kinds of thing of the flowchart of their own: so a state diagram is laid out, placed again, moved, bent and measured as
// a flowchart is, as Mermaid lays out both with the same engine of graphs.

import { flowchartDrawer } from './flowchart.mjs';
import { problemInStateTitle } from './interpreted-words.mjs';
import { STATE_READS, readState } from './state-text.mjs';

/** The drawer of a state diagram block, by the contract at the top of drawers.mjs. */
export const stateDrawer = { ...flowchartDrawer, reads: STATE_READS, read: readState, problemInTitle: problemInStateTitle };
