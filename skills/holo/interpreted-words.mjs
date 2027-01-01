// The words Mermaid shows other than as they are written, or not at all, on 12.4.1 or on 13.0.0: the code of a character, the
// start of a tag or of a directive, an icon, a formula, a line break written `\n`, words all between two backticks. Holo writes
// the signs, and does not know which Mermaid will show the markdown, so the drawing and the markdown would say two things: each
// is refused with what to write instead. A writing is a row of a table, its form and what a refusal says of it; the exported
// functions say which rows hold where the words stand. The code of a character is looked for after every row
// (character-codes.mjs), and the signs of Markdown are in markdown-words.mjs.
import { ANY_CODE, HTML_CODE, problemOfCode, withCodesBlanked } from './character-codes.mjs';
import { problemInMarkdown, problemInStateMarkdown, shownInState } from './markdown-words.mjs';

const SPACE_KEEPS_IT = 'write the words without it, or a space after "<" to show it';
// Mermaid looks for a directive, `%%{init: …}%%`, in the whole text of a block, before it reads the block.
const DIRECTIVE = [/%%\{/, (opening) => `Mermaid reads "${opening}" as the start of a directive, and does not show it: write a space after "%%"`];
const FORMULA = [/\$\$.*?\$\$/, (formula) => `Mermaid draws "${formula}" as a formula, where holo would write its signs: write it without "$$"`];
const WHOLE_TAG = /<\/?[a-z][^>]*>/i;
/** The row of a line break written `\n`, that says to write `instead`. */
const lineBreak = (instead) => [/\\n/i, (sign) => `Mermaid breaks the line at "${sign}": write ${instead}`];
// Mermaid takes words for Markdown when they stand all between two backticks and in quotes. Some blocks take away the quotes
// around the words, others leave them among the words.
const betweenBackticksSaid = () => 'Mermaid reads words that stand all between two "`" as Markdown, and does not show the "`": write the words without them';
const BETWEEN_BACKTICKS = [/^\s*`[^`]*`\s*$/, betweenBackticksSaid];
const QUOTED_BETWEEN_BACKTICKS = [/^\s*"`[^`]*`"\s*$/, betweenBackticksSaid];

/** The rows that hold in every block, after the `rows` of one type. */
const withEveryBlock = (rows) => [...rows, lineBreak('the words without it'), DIRECTIVE];

const IN_FLOWCHART_AND_STATE = [
  [/<(?:[a-z!?]|\/.)\S*/i, (opening) => `Mermaid reads "${opening}" as the start of a tag, and does not show it: write a space after "<"`],
  [/fa[bklrs]?:fa-[\w-]+/, (icon) => `Mermaid draws "${icon}" as an icon, which holo does not have: write the words without it`],
  FORMULA,
];
const IN_FLOWCHART = [
  [WHOLE_TAG, () => `a label holds words, <br> and a final <sub> corner word; no other tag: ${SPACE_KEEPS_IT}`],
  ...withEveryBlock([...IN_FLOWCHART_AND_STATE, lineBreak('<br> for a new line, or the words without it')]),
];

const IN_STATE = [
  [WHOLE_TAG, (tag) => `holo reads no tag in a state diagram, as Mermaid does with "${tag}": ${SPACE_KEEPS_IT}`],
  ...withEveryBlock(IN_FLOWCHART_AND_STATE),
];

const IN_SEQUENCE = withEveryBlock([
  [/[;#<]/, () => 'a text holds no ";", "#" or "<": Mermaid ends a statement at ";" and "#", and holo reads no tag'],
  FORMULA,
  [/^:?(?:no)?wrap:/, (sign) => `Mermaid takes "${sign}" away from the start of the words, and does not show it: write the words without it, or a space before its last ":"`],
  QUOTED_BETWEEN_BACKTICKS,
]);

// Words with a "<" pass, in some places, through what cleans HTML: Mermaid 12 shows `a < b` as `a &lt; b`.
const noAngleIn = (where) => [
  [WHOLE_TAG, (tag) => `holo reads no tag in ${where}: write the words without "${tag}"`],
  [/</, () => `Mermaid does not show "<" as it is written in ${where}: write the words without it`],
];
// A chart and a frontmatter show as they are written the icons, the formulas and the signs of Markdown.
const IN_FRONTMATTER = withEveryBlock([...noAngleIn('a frontmatter'), QUOTED_BETWEEN_BACKTICKS]);
const IN_CHART = withEveryBlock([
  BETWEEN_BACKTICKS,
  ...noAngleIn('a chart'),
  [/^%%/, () => 'Mermaid does not read words of a chart that start with "%%": write them without it'],
]);

const IN_TIMELINE = withEveryBlock([
  [/</, () => 'holo reads no tag and no "<" in a timeline: write the words without it'],
  QUOTED_BETWEEN_BACKTICKS,
]);
const IN_MOMENT = [
  [/^(?:%(?!\{)|[^}]%%)/, (start) => `Mermaid takes a moment that starts with "${start}" for a comment, and does not show it: write its words without "%" there`],
  [/#/, () => 'Mermaid reads a "#" in a moment as the start of a comment or of the code of a character, and does not show it: write the words without it'],
  ...IN_TIMELINE,
];

// What Mermaid does not read in the label of a transition, and reads in the words of a state.
const ONLY_IN_TRANSITION_LABEL = [
  [/;/, () => 'Mermaid ends a statement at ";": write the label without it'],
  [/::/, () => 'Mermaid does not read "::" in the label of a transition: write the label without it'],
  [/:$/, () => 'Mermaid does not read a ":" at the end of the label of a transition: write the label without it'],
];

// Before it reads any block, Mermaid takes the last ";" away from a line that looks like `style a fill:#f00;`, whatever stands between its pieces.
const IN_LINE = [
  [/(?:style|classDef).*:\S*#.*;/, (line) => `Mermaid reads "${line}" as a line of style, and does not show its last ";": write a space before the "#"`],
];

/** What the first of `rows` whose form is in `words` says of it, undefined with none; the signs of the codes in the words, those with the form `codes`, have none. */
function problemOf(rows, words, codes = ANY_CODE) {
  const withoutCodes = withCodesBlanked(words, codes);
  const [form, said] = rows.find(([each]) => each.test(withoutCodes)) ?? [];
  const { 0: found, index } = form?.exec(withoutCodes) ?? {};
  return form === undefined ? undefined : said(words.slice(index, index + found.length));
}

// How words can stand in a line, as the readers say it in the `places` they give: each is `{ isInQuotes, said, problemThere }`,
// where `problemThere(words)` is what is wrong with words only because of where they stand, and the other two are those of
// `problemOfCode`. The first is the place the words have, any other one they can be given.
const WITH_NO_QUOTES = {};
/** The place of words that have quotes around them. */
export const IN_QUOTES = { isInQuotes: true };
/** The place words with no quotes around them can be given. */
export const QUOTES_ADDED = { ...IN_QUOTES, said: ', with "…" around the words' };

/** What is wrong with `words` by `rows`, and then for the codes in them, those with the form `codes`, where they stand as the first of `places` says. */
function problemInPlace(rows, words, places, codes = ANY_CODE) {
  const judging = places.map(({ problemThere = () => undefined, ...place }) => ({
    ...place, problemIn: (written) => problemOf([...rows, ...IN_LINE], written, codes) ?? problemThere(written),
  }));
  return problemOf(rows, words, codes) ?? problemOfCode(words, codes, judging);
}

/** How many signs of `words` of a state diagram Mermaid does not show: each "\" before a sign of punctuation. */
const hiddenInState = (words) => words.length - shownInState(words).length;

/** What the rows of a state diagram find wrong with `words`, where a code is replaced only with what Markdown does not take for its own. */
function problemInStateRows(words, { problemThere = () => undefined, ...place }) {
  // Words that are Markdown even without their codes are refused for it next, and written whole there.
  const isMarkdown = problemInStateMarkdown(withCodesBlanked(words, ANY_CODE)) !== undefined;
  const problemOfWritten = (written) => problemThere(written) ?? (isMarkdown ? undefined : problemInStateMarkdown(written))
    ?? (hiddenInState(written) > hiddenInState(words) ? 'Mermaid does not show a "\\" before a sign' : undefined);
  return problemInPlace(IN_STATE, words, [{ ...place, problemThere: problemOfWritten }]);
}

/**
 * What is wrong with `words` of a state diagram, all read as Markdown: as they are written, and once a "\" is gone, since
 * Mermaid looks for an icon, a formula and a code after that too.
 */
const problemAsState = (words, place) => problemInStateRows(words, place) ?? problemInStateMarkdown(words) ?? problemInStateRows(shownInState(words), place);

/** What is wrong with a whole `line` of a block of any type, its names and its words together. */
export const problemInLine = (line) => problemOf(IN_LINE, line);

/** What is wrong with `words` of a flowchart, given without the tags holo reads in them: undefined when Mermaid shows them as they are. */
export const problemInFlowchart = (words, places = [IN_QUOTES]) => problemInPlace(IN_FLOWCHART, words, places);

/** What is wrong with the `label` a thing of a flowchart has in `@{ … }`, for the signs of Markdown Mermaid reads only there. */
export const problemInNodeLabel = (label) => problemOf([BETWEEN_BACKTICKS], label) ?? problemInMarkdown(label);

/** What is wrong with the `words` of a state of a state diagram. */
export const problemInState = (words, place = IN_QUOTES) => problemAsState(words, place);

const problemOnlyInTransitionLabel = (label) => problemOf(ONLY_IN_TRANSITION_LABEL, label);
/** What is wrong with the `label` of a transition of a state diagram. */
export const problemInTransitionLabel = (label) => problemOnlyInTransitionLabel(label) ?? problemAsState(label, { problemThere: problemOnlyInTransitionLabel });

/** What is wrong with `words` of the frontmatter of a block, once their quotes are gone, but for their codes: what can be written for those depends on the quotes (frontmatter.mjs). */
export const problemInFrontmatter = (words) => problemOf(IN_FRONTMATTER, words);

/** What is wrong with `words` as the title a frontmatter gives a state diagram: Mermaid 13 alone reads them as Markdown, and Mermaid 12 shows a "\" too. */
export const problemInStateTitle = (words) => (problemInStateMarkdown(words) === undefined && shownInState(words) === words ? undefined
  : 'Mermaid 13 reads the signs of Markdown in the title of a state diagram, and does not show them: write the words without them');

/** What is wrong with `words` of a sequence: those of a participant, of a message or of a note. */
export const problemInSequence = (words) => problemInPlace(IN_SEQUENCE, words, [WITH_NO_QUOTES], HTML_CODE);

/** What is wrong with `words` of a chart: its title, the title of an axis or a category. */
export const problemInChart = (words, places = [IN_QUOTES]) => problemInPlace(IN_CHART, words, places);

/** What is wrong with `words` of a timeline: its title, the name of a section or an event. */
export const problemInTimeline = (words, place = WITH_NO_QUOTES) => problemInPlace(IN_TIMELINE, words, [place]);

/** What is wrong with `words` of a timeline that are a moment. */
export const problemInMoment = (words, place = WITH_NO_QUOTES) => problemInPlace(IN_MOMENT, words, [place], HTML_CODE);
