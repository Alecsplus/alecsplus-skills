// What Mermaid reads as Markdown, and shows other than as it is written: holo writes the signs, so each is refused with what
// to write instead. Which words those are depends on where they stand:
//   the label of `@{ … }`                 Mermaid 12 alone reads it, with the package marked: `problemInMarkdown`
//   every word of a state diagram         Mermaid 12 reads it with marked, Mermaid 13 with a reader of its own, which less is
//                                         enough to open: `problemInStateMarkdown`, one rule for both
//   words between quotes in a flowchart   only when they start with a backtick: `problemOfQuoted`
//
// Marked finds an emphasis in words with a run of "*" or of "_" that starts one and, further on, runs of the same sign that
// close it, as many signs at least. What a run can do is said by what it touches, a space, a letter or punctuation:
// `**/*.mjs` holds two runs and no emphasis.

const SPACE = /^\s?$/;
const LETTER = /^[^\s\p{P}\p{S}]$/u;

/**
 * The runs of `sign` in `words`, from the left: `{ length, starts, opens, closes, beforeLetter }`, whether each can start an
 * emphasis, open one inside another, close one, and whether a letter follows it.
 */
function runsOf(sign, words) {
  // What stands before a run, and the same with any "_" between the two passed over.
  const runs = words.matchAll(new RegExp(`(?<=(^|[^${sign}]))(?<=(^|[^_])_*)[${sign}]+(?=(.?))`, 'gsu'));
  return [...runs].map(({ 0: run, 1: before, 2: beforeLines, 3: after }) => {
    const [afterLetter, beforeLetter] = [LETTER.test(before), LETTER.test(after)];
    // Among the letters of a word "_" is one of them, and "*" is a sign.
    const isLetter = sign === '_' && afterLetter && beforeLetter;
    const opens = !isLetter && !SPACE.test(after) && (beforeLetter || !afterLetter);
    return {
      length: run.length,
      starts: opens && (beforeLetter || !(LETTER.test(beforeLines) || beforeLines === '*')),
      opens,
      closes: !isLetter && !SPACE.test(before) && (afterLetter || !beforeLetter),
      beforeLetter,
    };
  });
}

/** Whether `length` signs that start an emphasis are closed by the runs `after` them. */
function isClosed(length, after) {
  let open = length;
  return after.some(({ length: found, opens, closes }) => {
    // One that can do both closes nothing when the two together are a multiple of three, and the start alone is not.
    const isPassedOver = opens && closes && length % 3 !== 0 && (length + found) % 3 === 0;
    open += isPassedOver ? 0 : closes ? -found : opens ? found : 0;
    return open <= 0;
  });
}

/** Whether Markdown finds in `words` an emphasis written with `sign`, "*" or "_". */
const hasEmphasis = (sign, words) => runsOf(sign, words).some(({ length, starts, beforeLetter }, index, runs) => {
  // The last signs of a run can start one too, with those before them left as written: of "*" only before a letter.
  const lengths = sign === '_' || beforeLetter ? Array.from({ length }, (_, left) => length - left) : [length];
  return starts && lengths.some((each) => isClosed(each, runs.slice(index + 1)));
});

/** What is wrong with `words` Mermaid 12 alone reads as Markdown, which hold no "\". */
export function problemInMarkdown(words) {
  const sign = ['*', '_'].find((each) => hasEmphasis(each, words));
  return sign === undefined ? undefined : `Mermaid reads "${sign}" around words as Markdown, and does not show it: write the words without it`;
}

// A "\" before a sign of punctuation: both Mermaid show that sign alone.
const ESCAPED = '\\\\[!-/:-@[-`{-~]';

// What opens Markdown in a state diagram, in one Mermaid at least.
const OPENINGS = [
  '^\\s*[-*](?=\\s)', // a list
  '`(?=[^`]+`)|^\\s*`(?=`\\s*$)', // code; two backticks alone are shown as nothing
  '\\*(?=\\S.*\\*)', // an emphasis
  `(?:(?<!\\w)|(?<=${ESCAPED}))_(?=\\S.*_)|_(?=[^\\w\\s].*_)`, // an emphasis, but among the letters of a word
  '\\[(?=.*\\]\\()', // a link
].join('|');

// Mermaid 12 takes some words as a whole and shows them as they are written, each "\" too: an address; what starts with the
// sign of a list, of a title or of a quotation; words struck out; a block of code; the definition of a link.
const ADDRESS_WITH_ESCAPES = `(?:https?://|ftp://|www\\.)+(?=\\S*${ESCAPED})`;
const BLOCK = '^\\s*(?:(?:[-+*]|#{1,6}|\\d{1,9}[.)])(?=\\s)|>)';
const STRUCK_OUT = '~(?=\\S(?:.*\\S)?~)';
const SHOWS_ESCAPES = `${ADDRESS_WITH_ESCAPES}|(?:${BLOCK}|${STRUCK_OUT}|^\\s*(?:\`\`\`|\\[(?=.*\\]:)))(?=.*${ESCAPED})`;

// The "\" and its sign are passed over together, so that the sign opens nothing.
const REFUSED_IN_STATE = new RegExp(`${ESCAPED}|(?<opening>${OPENINGS})|(?<showing>${SHOWS_ESCAPES})`, 'gi');

// The signs to write with a "\" for both Mermaid to show them; of the start of a block, the last.
const TO_ESCAPE = new RegExp(`${ESCAPED}|(${BLOCK}|${STRUCK_OUT}|[*\`]|(?<![A-Za-z0-9])_|_(?![A-Za-z0-9])|\\[(?=.*\\][(:]))`, 'g');

/** `words` of a state diagram written so that both Mermaid show their signs: with a "\" before each, and no `https://` before a "\". */
const escapedForState = (words) => words
  .replace(TO_ESCAPE, (written, sign) => (sign === undefined ? written : `${sign.slice(0, -1)}\\${sign.at(-1)}`))
  .replace(new RegExp(ADDRESS_WITH_ESCAPES, 'gi'), '');

/** `words` of a state diagram that are not refused, as Mermaid shows them: a "\" before a sign is not there. */
export const shownInState = (words) => words.replace(new RegExp(ESCAPED, 'g'), ([, sign]) => sign);

/**
 * What is wrong with `words` of a state diagram, for the signs of Markdown alone; the refusal gives the words to write instead,
 * placed by `asWritten` in the line that holds them.
 */
export function problemInStateMarkdown(words, asWritten = (escaped) => escaped) {
  const { opening, showing } = [...words.matchAll(REFUSED_IN_STATE)].map(({ groups }) => groups).find((groups) => groups.opening ?? groups.showing) ?? {};
  const why = opening !== undefined ? `Mermaid reads "${opening.trim()}" as Markdown, and does not show it`
    : showing !== undefined ? `Mermaid shows the "\\" too after "${showing.trim()}"` : undefined;
  return why === undefined ? undefined : `${why}: write ${asWritten(escapedForState(words))}`;
}

/** What is wrong with `words` a flowchart has between quotes, where a "`" at their start opens Markdown. */
export const problemOfQuoted = (words) => (words.startsWith('`')
  ? 'Mermaid reads words between quotes that start with "`" as Markdown, and does not show its signs: write them without that "`"' : undefined);

/**
 * `words` between quotes, as a refusal says to write them: with no sign that would close them there, or open Markdown, and with
 * a space for no words, since empty quotes are refused.
 */
export const betweenQuotes = (words) => `"${(words.startsWith('`') ? words.replaceAll('`', '') : words).replaceAll('"', '\'') || ' '}"`;
