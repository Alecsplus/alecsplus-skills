// The words between the brackets of a thing or a subgraph of a flowchart, and where they end: as in Mermaid (tried on 12.4.1)
// at the first bracket that closes theirs, whatever the line writes after it.
import { problemOfUnquoted } from './unquoted-words.mjs';

const QUOTED = /^"([^"]*)"/;
const OPENED_BY = { ']': '[', ')': '(', '}': '{' };

/**
 * Where words with no quotes, at the start of `text`, end: at `closing`, or undefined when a bracket of `closing` stands alone
 * before it, or it never comes. Brackets inside the words, which Mermaid does not read, are passed over with what closes them,
 * so that the words refused for them are whole; one that nothing closes is not.
 */
function endOfUnquoted(text, closing) {
  const closers = closing.match(/[\])}]/g);
  const openers = closers.map((closer) => OPENED_BY[closer]);
  let depth = 0;
  const unopened = [...text.matchAll(/[()[\]{}]/g)].find(([sign]) => {
    depth += openers.includes(sign) ? 1 : closers.includes(sign) ? -1 : 0;
    return depth < 0;
  });
  const end = unopened === undefined ? text.indexOf(closing) : unopened.index - closing.indexOf(unopened[0]);
  return end >= 0 && text.startsWith(closing, end) ? end : undefined;
}

/**
 * The words that `text` starts with between the brackets `[opening, closing]`: `{ words, after, problem }`, with `after` what
 * follows the closing one and `problem` what Mermaid does not read in words with no quotes; undefined when `text` does not
 * start so.
 */
export function wordsBetween([opening, closing], text) {
  const inside = text.slice(opening.length);
  const [quotes, quoted] = QUOTED.exec(inside) ?? [];
  const end = quotes === undefined ? endOfUnquoted(inside, closing) : quotes.length;
  const words = quoted ?? inside.slice(0, end);
  const isRead = text.startsWith(opening) && end !== undefined && inside.startsWith(closing, end) && !words.includes('"');
  return isRead ? {
    words,
    after: inside.slice(end + closing.length),
    problem: quoted === undefined ? problemOfUnquoted(words, { afterSquare: opening === '[' }) : undefined,
  } : undefined;
}

/** What is wrong with what `follows` a thing or a subgraph on the line that declares it, as `declared`: undefined with nothing there. */
export const problemOfFollowing = (follows, declared) => (follows === '' ? undefined
  : `holo does not read "${follows}" after "${declared}": a thing or a subgraph is declared alone on its line, and a link goes between names, on another`);
