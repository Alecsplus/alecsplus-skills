// Reads the frontmatter a block of a holo text may open with, `---`, `title: …`, `subtitle: …`, `---`: the name of the block
// and the sentence written under it. Their words may be quoted, and must be to hold ": ", as Mermaid asks.

import { at } from './problem-at.mjs';

const FENCE = '---';
/** The keys holo reads in a frontmatter, each the form of its line. */
export const FRONTMATTER_KEYS = { title: /^title:\s*(.*)$/, subtitle: /^subtitle:\s*(.*)$/ };
/** Words in quotes, double or single, as the frontmatter takes them. */
const QUOTED = /^(["'])(.*)\1$/;

/**
 * What the line `{ line, text }` of a frontmatter says, `{ key, words, problem }`: the key it gives (undefined when holo
 * does not read the line), its words without the quotes round them, and what is wrong with it, if anything.
 */
function frontmatterLine({ line, text }) {
  const key = Object.keys(FRONTMATTER_KEYS).find((each) => FRONTMATTER_KEYS[each].test(text));
  const value = key === undefined ? '' : FRONTMATTER_KEYS[key].exec(text)[1].trim();
  const quoted = QUOTED.exec(value)?.[2];
  const problem = key === undefined ? `holo does not read "${text}" in the frontmatter: it reads the ${Object.keys(FRONTMATTER_KEYS).join(' and the ')}`
    : quoted === undefined && value.includes(': ') ? `Mermaid refuses ": " in a ${key} with no quotes: write ${key}: "${value}"` : undefined;
  return { key, words: quoted ?? value, problem: problem && at(line, problem) };
}

/**
 * The frontmatter at the top of the `written` lines of a block, when they open with `---`: `{ title, subtitle, rest, problems }`,
 * the title and the subtitle it gives (each undefined with none), the lines after it (undefined when it does not close: none
 * is read), and the problems of its lines.
 */
export function frontmatterOf(written) {
  const opens = written[0]?.text === FENCE;
  const closing = written.findIndex(({ text }, index) => index > 0 && text === FENCE);
  const closed = opens && closing > 0;
  const inside = closed ? written.slice(1, closing) : [];
  const said = inside.map(frontmatterLine);
  const wordsOf = (key) => said.find((each) => each.key === key && each.words !== '')?.words;
  return {
    title: wordsOf('title'),
    subtitle: wordsOf('subtitle'),
    rest: !opens ? written : closed ? written.slice(closing + 1) : undefined,
    problems: [
      ...(opens && !closed ? [at(written[0].line, 'the frontmatter has no closing "---"')] : []),
      ...said.flatMap(({ problem }) => problem ?? []),
    ],
  };
}
