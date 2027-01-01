// The writings to try, by type: each is the text of a whole block, once. Besides those written here to try Mermaid, every example of
// what the reference of holo promises (mermaid-examples.mjs).
import assert from 'node:assert/strict';
import { EXAMPLES } from '../skills/holo/mermaid-examples.mjs';
import { EMPHASES } from './writings/emphasis.mjs';
import { FLOWCHARTS } from './writings/flowchart.mjs';
import { SEQUENCES } from './writings/sequence.mjs';
import { STATES } from './writings/state.mjs';
import { TIMELINES } from './writings/timeline.mjs';
import { TITLED } from './writings/title.mjs';
import { XYCHARTS } from './writings/xychart.mjs';

// As which types the examples of each group are tried. Those of what any block may hold are flowcharts, and what they have of a
// title is tried as a title is.
const TRIED_AS = {
  block: ['flowchart', 'title'],
  flowchart: ['flowchart'],
  sequenceDiagram: ['sequence'],
  'stateDiagram-v2': ['state'],
  stateDiagram: ['state'],
  'xychart-beta': ['xychart'],
  xychart: ['xychart'],
  timeline: ['timeline'],
};
Object.keys(EXAMPLES).forEach((group) => assert(group in TRIED_AS, `the comparison does not say as which type it tries the examples of ${group}`));

const examplesOf = (type) => Object.entries(EXAMPLES).filter(([group]) => TRIED_AS[group].includes(type))
  .flatMap(([, constructs]) => Object.values(constructs).flat());

const textsOf = (writings) => [...new Set(writings.map((lines) => lines.join('\n')))];

const WRITTEN_TO_TRY = {
  flowchart: FLOWCHARTS,
  sequence: SEQUENCES,
  state: STATES,
  xychart: XYCHARTS,
  timeline: TIMELINES,
  title: TITLED,
  emphasis: EMPHASES,
};

export const WRITINGS = Object.fromEntries(Object.entries(WRITTEN_TO_TRY).map(([type, writings]) => [type, textsOf([...writings, ...examplesOf(type)])]));
