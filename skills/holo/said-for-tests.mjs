// How the tests of the words holo refuses ask several readers about the same words.
import assert from 'node:assert/strict';

/** That every reader of `readers` says `said` of `words`; with no `said`, that it reads them. */
export function assertSaid(readers, words, said) {
  for (const [where, problemIn] of Object.entries(readers)) assert.equal(problemIn(words), said, `${words}, in ${where}`);
}
