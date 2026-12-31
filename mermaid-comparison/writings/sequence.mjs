// The sequences to try: the names of who takes part, wherever a name stands, and the words of a participant, a message and a note.
import { NAMES } from './names.mjs';
import { INTERPRETED } from './words.mjs';

const NAMED = NAMES.flatMap((name) => [
  [`participant ${name}`], [`participant ${name} as X`], [`${name}->>b: ciao`], [`b->>${name}: ciao`],
  [`participant ${name}`, `Note over ${name}: ciao`], ['b->>c: ciao', `Note right of ${name}: ciao`], ['b->>c: ciao', `Note over b,${name}: ciao`],
  [`${name} ->> b: ciao`], [`b ->> ${name}: ciao`],
]);

const INTERPRETED_EVERYWHERE = INTERPRETED.flatMap((words) => [[`participant A as ${words}`], [`A->>B: ${words}`], ['A->>B: x', `Note over A: ${words}`]]);

// A name that is also a statement, with and without a space on each side of the arrow.
const STATEMENTS_THAT_SPEAK = ['title', 'accTitle', 'accDescr', 'Title', 'titled'].flatMap((name) => ['->>', '-->>', '-)']
  .flatMap((arrow) => [` ${arrow} `, `${arrow} `, ` ${arrow}`, arrow])
  .flatMap((arrow) => [[`${name}${arrow}b: ciao`], [`participant ${name}`, `${name}${arrow}b: ciao`]]));

export const SEQUENCES = [...NAMED, ['participant A as x; y'], ['A->>B: x # y'], ...INTERPRETED_EVERYWHERE, ...STATEMENTS_THAT_SPEAK]
  .map((lines) => ['sequenceDiagram', ...lines]);
