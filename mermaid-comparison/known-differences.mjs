// The differences between holo and a Mermaid that are there on purpose: the comparison prints them apart, each with its `why`,
// and does not count them. One is known only when nothing else differs: a writing that has another too is counted.
import { isDeepStrictEqual } from 'node:util';
import { shown, withCorner } from './shown-words.mjs';

/** The words of a thing, with what is written in a final `<small>`, whatever it is, as the corner word it is for holo. */
const withSmallAsCorner = (words) => shown(words.replace(/<small>(.*)<\/small>$/s, (_, corner) => withCorner('', corner)));

const isTimeline = (text) => /^timeline$/m.test(text);

const KNOWN = [
  {
    why: 'Mermaid 13 shows <small> with its signs; holo still reads it as a corner word, for the texts saved before, and says to write <sub>',
    versions: /^13\./,
    types: ['flowchart'],
    explains: ({ reading, mermaid }) => isDeepStrictEqual({ ...mermaid, things: mermaid.things.map(withSmallAsCorner).sort() }, reading),
  },
  {
    why: 'Mermaid shows only the title written in a chart or in a timeline, and not the name of its block; holo shows both, and says so',
    versions: /^1[23]\./,
    types: ['title'],
    explains: ({ reading, mermaid }) => {
      const [, ownTitle] = reading.title.split('\n');
      return ownTitle !== undefined && mermaid.title === ownTitle;
    },
  },
  {
    why: 'Mermaid 12 does not show the name of a block above a timeline; holo does, and says so',
    versions: /^12\./,
    types: ['title'],
    explains: ({ text, reading, mermaid }) => isTimeline(text) && !reading.title.includes('\n') && mermaid.title === '',
  },
];

/** Why the difference of the writing `text` of `type` between what holo and Mermaid `version` read of it is known; undefined when it is not. */
export const whyKnown = (version, type, { text, reading, mermaid }) => KNOWN
  .find(({ versions, types, explains }) => versions.test(version) && types.includes(type) && mermaid.reading !== undefined
    && explains({ text, reading, mermaid: mermaid.reading }))?.why;
