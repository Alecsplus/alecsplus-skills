// Where Markdown finds an emphasis in words, as the reader Mermaid has for it does (marked 16, tried on Mermaid 12.4.1): a run
// of "*" or of "_" that starts one and, further on, runs of the same sign that close it, as many signs at least. What a run can
// do is said by what it touches, a space, a letter or punctuation: `**/*.mjs` holds two runs and no emphasis.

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
export const hasEmphasis = (sign, words) => runsOf(sign, words).some(({ length, starts, beforeLetter }, index, runs) => {
  // The last signs of a run can start one too, with those before them left as written: of "*" only before a letter.
  const lengths = sign === '_' || beforeLetter ? Array.from({ length }, (_, left) => length - left) : [length];
  return starts && lengths.some((each) => isClosed(each, runs.slice(index + 1)));
});
