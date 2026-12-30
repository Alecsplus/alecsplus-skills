// What Mermaid does not read in the words of a label of a flowchart written with no quotes (tried on 12.4.1): it takes some
// of their signs for its own, where holo would write them. Between quotes it reads every one of these.

import { betweenQuotes } from './interpreted-words.mjs';

const SIGNS = /[()[\]{}|]/;
const SLANTS = /^[/\\]/;

/**
 * What is wrong with `words` written with no quotes, undefined when Mermaid reads them as they are. With `afterSquare` the
 * words stand right after a single `[`, of a card or a subgraph, where a slant is the start of another shape.
 */
export function problemOfUnquoted(words, { afterSquare = false } = {}) {
  const sign = SIGNS.exec(words)?.[0];
  const slant = afterSquare ? SLANTS.exec(words)?.[0] : undefined;
  const quoted = `write them as ${betweenQuotes(words)}`;
  return sign !== undefined ? `Mermaid does not read "${sign}" in words with no quotes: ${quoted}`
    : slant !== undefined ? `Mermaid reads "${slant}" at the start of words with no quotes as another shape: ${quoted}`
      : undefined;
}
