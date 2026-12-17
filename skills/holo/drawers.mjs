// The table of the drawers of a holo text: each type of block, by the first word of the block, has one entry, an object
// by the contract at the top of flowchart.mjs that reads the block, places it and draws it. A new type is a new entry
// here and a file of its own, not a branch in holo-text.mjs, blocks.mjs or draw.mjs.

import { flowchartDrawer } from './flowchart.mjs';
import { sequenceDrawer } from './sequence.mjs';
import { stateDrawer } from './state.mjs';
import { timelineDrawer } from './timeline.mjs';
import { xychartDrawer } from './xychart.mjs';

const DRAWERS = {
  flowchart: flowchartDrawer,
  'xychart-beta': xychartDrawer,
  xychart: xychartDrawer,
  sequenceDiagram: sequenceDrawer,
  timeline: timelineDrawer,
  'stateDiagram-v2': stateDrawer,
  stateDiagram: stateDrawer,
};

/** The types of block holo draws, as a reader says them. */
export const drawnTypes = Object.keys(DRAWERS);

/** The drawer of a block of that `type`, or undefined when holo draws no block of it. */
export const drawerFor = (type) => (Object.hasOwn(DRAWERS, type) ? DRAWERS[type] : undefined);
