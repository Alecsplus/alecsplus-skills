// Reads the frontmatter a block of a holo text may open with, `---`, `title: …`, `subtitle: …`, `---`: the name of the block
// and the sentence written under it. Mermaid reads it as YAML, which takes some words for something else than words. Holo
// reads only what needs no YAML to be understood: words between quotes, and words with no quotes that start with a letter or a
// digit and hold none of the signs of `UNQUOTED`. Any other is refused, with the same words between quotes to write.

import { ANY_CODE, problemOfCode } from './character-codes.mjs';
import { problemInFrontmatter } from './interpreted-words.mjs';
import { at } from './problem-at.mjs';

const FENCE = '---';
/** The keys holo reads in a frontmatter, each the form of its line. */
export const FRONTMATTER_KEYS = { title: /^title:(.*?)[ \t]*$/, subtitle: /^subtitle:(.*?)[ \t]*$/ };

const SINGLE_QUOTED = /^'((?:[^']|'')*)'$/;
const DOUBLE_QUOTED = /^"[^"\\]*"$/;
// Words with quotes of any kind around them, also those YAML does not read: `'l'avvio'`, and not `"a" and "b"`.
const WRAPPED = /^(["'])((?:(?!(?<!\\)\1\s).)*)\1$/;

const aroundAllSaid = () => 'Mermaid reads quotes only around all the words, with none of their own inside';
// What YAML may not read as it is written in words that are not between quotes of the two forms above: the form of it, and
// why, for the words of a `key`.
const UNQUOTED = [
  [/^".*\\/, () => 'Mermaid reads a "\\" between double quotes as the start of a code'],
  [/^["']/, aroundAllSaid],
  [/^[^\p{L}\d]/u, (sign, key) => `Mermaid may read "${sign}" at the start of a ${key} with no quotes as a sign of its own`],
  [/:[ \t]/, (sign, key) => `Mermaid refuses ": " in a ${key} with no quotes`],
  [/:$/, (sign, key) => `Mermaid refuses ":" at the end of a ${key} with no quotes`],
  [/[ \t]#/, (sign, key) => `Mermaid reads " #" in a ${key} with no quotes as the start of a comment, and does not show it`],
  [/^(?:\d\S*|null|true|false)$/i, (word, key) => `Mermaid may read "${word}", alone in a ${key} with no quotes, as a number or a value, and show it otherwise`],
];

const isQuoted = (value) => SINGLE_QUOTED.test(value) || DOUBLE_QUOTED.test(value);

/** Why YAML may not read `value`, what stands after the `key` of a line, as it is written: undefined when it does. */
function whyUnread(key, value) {
  const [form, why] = UNQUOTED.find(([each]) => !isQuoted(value) && each.test(value)) ?? [];
  return form === undefined ? undefined : why(form.exec(value)[0], key);
}

/** The words `value` is written for, without the quotes round them: those YAML reads, or those to write so that it does. */
function wordsOf(value) {
  const [, quote, inside = value] = WRAPPED.exec(value) ?? [];
  return SINGLE_QUOTED.exec(value)?.[1].replaceAll("''", "'") ?? (quote === '"' ? inside.replace(/\\(["\\])/g, '$1') : inside);
}

/** How many signs of `value` are quotes that are not among its words. */
const takenFrom = (value) => value.length - wordsOf(value).length;

/** `words` between the quotes in which YAML reads them as they are written. */
const quoted = (words) => (/["\\]/.test(words) ? `'${words.replaceAll("'", "''")}'` : `"${words}"`);

/** Why YAML may not read a line with the `key` after `indent` and, behind its ":", `gap` and then `value`: undefined when it does. */
const whyLineUnread = ({ indent, key, gap, value }) => (indent !== '' ? `Mermaid may not read a ${key} with more space before it than the "---" above`
  : gap === '' && value !== '' ? `Mermaid reads a ${key} only with a space behind its ":"`
    : whyUnread(key, value));

/** What is wrong with the `value` after a `key` for the codes in it, `problemInWords(words)` being what is wrong with its words once they have no quotes. */
function problemOfCodes(key, value, problemInWords) {
  const [, ownQuote = ''] = WRAPPED.exec(value) ?? [];
  const inside = value.slice(ownQuote.length, value.length - ownQuote.length);
  // The words with `quote` around them, as one of the places `problemOfCode` takes.
  const between = (quote, said) => {
    const put = (words) => `${quote}${words}${quote}`;
    return {
      said,
      isInQuotes: quote === '"',
      // A character that is a quote may be read as one around the words, or as the first of two that are one.
      problemIn: (written) => (takenFrom(put(written)) === takenFrom(put(inside)) ? problemInWords(wordsOf(put(written))) : aroundAllSaid()) ?? whyUnread(key, put(written)),
    };
  };
  const added = ['"', '\''].map((quote) => between(quote, `, with ${quote}…${quote} around the words`));
  return problemOfCode(inside, ANY_CODE, [between(ownQuote), ...(isQuoted(value) ? [] : added)]);
}

/**
 * What the line `{ line, text }` of a frontmatter says, `{ line, key, words, problem }`: the key it gives (undefined when holo
 * does not read the line), its words without the quotes round them, and what is wrong with it, if anything; `problemInTitle`
 * is what is wrong with words only as a title.
 */
function frontmatterLine({ line, text }, problemInTitle) {
  const [, indent, written] = /^(\s*)(.*)$/.exec(text);
  const key = Object.keys(FRONTMATTER_KEYS).find((each) => FRONTMATTER_KEYS[each].test(written));
  const [, gap, value] = /^([ \t]*)(.*)$/.exec(key === undefined ? '' : FRONTMATTER_KEYS[key].exec(written)[1]);
  const words = wordsOf(value.trim());
  const unread = whyLineUnread({ indent, key, gap, value });
  const problemInWords = (each) => problemInFrontmatter(each) ?? (key === 'title' ? problemInTitle(each) : undefined);
  const problem = key === undefined ? `holo does not read "${text.trim()}" in the frontmatter: it reads the ${Object.keys(FRONTMATTER_KEYS).join(' and the ')}`
    : problemInWords(words) ?? problemOfCodes(key, value.trim(), problemInWords) ?? (unread && `${unread}: write ${key}: ${quoted(words)}`);
  return { line, key, words, problem };
}

/**
 * The `lines` of a block, `{ line, text }` as they are written, parted at the `---` of its frontmatter, when the first of them
 * that `isStatement` is one: `{ frontmatter, rest, problems }`, the lines between the two `---` (none with no frontmatter)
 * without the spaces its `---` have before them, as Mermaid takes them; those after (undefined when it does not close: none
 * is read); and what is wrong with its `---`.
 */
export function splitFrontmatter(lines, isStatement) {
  const opening = lines.findIndex(isStatement);
  const fence = lines[opening]?.text.trimEnd() ?? '';
  const opens = fence.trim() === FENCE;
  const indent = fence.slice(0, -FENCE.length);
  const closing = lines.findIndex(({ text }, index) => index > opening && text.trimEnd() === fence);
  const closed = opens && closing > 0;
  const isEmpty = closed && closing === opening + 1;
  const inside = closed ? lines.slice(opening + 1, closing).filter(({ text }) => text.trim() !== '') : [];
  return {
    frontmatter: inside.map(({ line, text }) => ({ line, text: text.startsWith(indent) ? text.slice(indent.length) : text })),
    rest: !opens ? lines : closed ? lines.slice(closing + 1) : undefined,
    problems: [
      ...(opens && opening > 0 ? [at(lines[opening].line, 'Mermaid reads a frontmatter only at the top of its block: write its "---" on the first line')] : []),
      ...(opens && !closed ? [at(lines[opening].line, 'the frontmatter has no closing "---"')] : []),
      ...(isEmpty ? [at(lines[opening].line, 'Mermaid does not read a frontmatter with nothing in it: write a title: in it, or the block without its two "---"')] : []),
    ],
  };
}

/**
 * What the lines `frontmatter` of a block say, `{ title, subtitle, problems }`: the title and the subtitle it gives (each
 * undefined with none), and the problems of its lines. `problemInTitle(words)` is what is wrong with words only as the title of
 * a block of its type.
 */
export function readFrontmatter(frontmatter, problemInTitle = () => undefined) {
  const said = frontmatter.map((each) => frontmatterLine(each, problemInTitle));
  const firstOf = (key) => said.find((each) => each.key === key);
  const problemOf = ({ line, key, problem }) => problem
    ?? (firstOf(key).line < line ? `a second ${key}: the first is on line ${firstOf(key).line}` : undefined);
  return {
    title: firstOf('title')?.words || undefined,
    subtitle: firstOf('subtitle')?.words || undefined,
    problems: said.flatMap((each) => { const problem = problemOf(each); return problem === undefined ? [] : [at(each.line, problem)]; }),
  };
}
