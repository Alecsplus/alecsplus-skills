// The differences between holo and a Mermaid that are there on purpose: the comparison prints them apart, each with its `why`,
// and does not count them. One is known only when nothing else differs: a writing that has another too is counted.
import { isDeepStrictEqual } from 'node:util';
import { shown, withCorner } from './shown-words.mjs';

/** The words of a thing, with what is written in a final `<small>`, whatever it is, as the corner word it is for holo. */
const withSmallAsCorner = (words) => shown(words.replace(/<small>(.*)<\/small>$/s, (_, corner) => withCorner('', corner)));

const KNOWN = [
  {
    why: 'Mermaid 13 shows <small> with its signs; holo still reads it as a corner word, for the texts saved before, and says to write <sub>',
    versions: /^13\./,
    types: ['flowchart'],
    explains: ({ reading, mermaid }) => isDeepStrictEqual({ ...mermaid, things: mermaid.things.map(withSmallAsCorner).sort() }, reading),
  },
];

/** Why the difference of a writing of `type` between what holo and Mermaid `version` read of it is known; undefined when it is not. */
export const whyKnown = (version, type, { reading, mermaid }) => KNOWN
  .find(({ versions, types, explains }) => versions.test(version) && types.includes(type) && mermaid.reading !== undefined
    && explains({ reading, mermaid: mermaid.reading }))?.why;
