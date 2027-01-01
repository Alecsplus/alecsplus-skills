// The words between the brackets of a thing or a subgraph of a flowchart, and where they end: as in Mermaid (tried on 12.4.1)
// at the first bracket that closes theirs, whatever the line writes after it.
import { labelPlaces, problemOfUnquoted } from './unquoted-words.mjs';

const QUOTED = /^"([^"]*)"/;
const QUOTES = /"[^"]*"/g;
const INNERMOST_BRACKETS = /\[[^[\]]*\]|\([^()]*\)|\{[^{}]*\}/g;

const blank = (written) => '_'.repeat(written.length);

/** The `text` with every bracket that is closed blanked out together with what it holds, each sign still at its place. */
function bracketsBlanked(text) {
  const blanked = text.replace(INNERMOST_BRACKETS, blank);
  return blanked === text ? text : bracketsBlanked(blanked);
}

/**
 * The pieces of `text` between the places with the form `separator`, the part of a regular expression; one inside the words of
 * a thing, between quotes or brackets, separates nothing.
 */
export function piecesOutsideWords(text, separator) {
  const places = [...bracketsBlanked(text.replace(QUOTES, blank)).matchAll(new RegExp(separator, 'g'))];
  const starts = [0, ...places.map(({ 0: found, index }) => index + found.length)];
  return starts.map((start, index) => text.slice(start, places[index]?.index));
}

/**
 * Where words with no quotes, at the start of `text`, end: at `closing`, or undefined when a bracket of `closing` stands alone
 * before it, or it never comes. Brackets inside the words, which Mermaid does not read, are passed over with what closes them,
 * so that the words refused for them are whole; one that nothing closes is not.
 */
function endOfUnquoted(text, closing) {
  const closers = closing.match(/[\])}]/g);
  const unopened = bracketsBlanked(text).split('').findIndex((sign) => closers.includes(sign));
  const end = unopened === -1 ? text.indexOf(closing) : unopened - closing.indexOf(text[unopened]);
  return end >= 0 && text.startsWith(closing, end) ? end : undefined;
}

/**
 * The words that `text` starts with between the brackets `[opening, closing]`: `{ words, places, after, problem }`, with `places`
 * those of the words (`labelPlaces`), `after` what follows the closing one and `problem` what Mermaid does not read, or reads as
 * something else, for the quotes the words have or have not; undefined when `text` does not start so.
 */
export function wordsBetween([opening, closing], text) {
  const inside = text.slice(opening.length);
  const [quotes, quoted] = QUOTED.exec(inside) ?? [];
  const end = quotes === undefined ? endOfUnquoted(inside, closing) : quotes.length;
  const words = quoted ?? inside.slice(0, end);
  const isRead = text.startsWith(opening) && end !== undefined && inside.startsWith(closing, end) && !words.includes('"');
  const places = labelPlaces(quoted !== undefined, (bare) => problemOfUnquoted(bare, { afterSquare: opening === '[' }));
  return isRead ? { words, places, after: inside.slice(end + closing.length), problem: places[0].problemThere(words) } : undefined;
}

/** What is wrong with what `follows` a thing or a subgraph on the line that declares it, as `declared`: undefined with nothing there. */
export const problemOfFollowing = (follows, declared) => (follows === '' ? undefined
  : `holo does not read "${follows}" after "${declared}": a thing or a subgraph is declared alone on its line`);
