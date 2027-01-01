// The writings to try, by type: each is the text of a whole block, once.
import { EMPHASES } from './writings/emphasis.mjs';
import { FLOWCHARTS } from './writings/flowchart.mjs';
import { SEQUENCES } from './writings/sequence.mjs';
import { STATES } from './writings/state.mjs';
import { TIMELINES } from './writings/timeline.mjs';
import { TITLED } from './writings/title.mjs';
import { XYCHARTS } from './writings/xychart.mjs';

const textsOf = (writings) => [...new Set(writings.map((lines) => lines.join('\n')))];

export const WRITINGS = {
  flowchart: textsOf(FLOWCHARTS),
  sequence: textsOf(SEQUENCES),
  state: textsOf(STATES),
  xychart: textsOf(XYCHARTS),
  timeline: textsOf(TIMELINES),
  title: textsOf(TITLED),
  emphasis: textsOf(EMPHASES),
};
