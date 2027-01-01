// The words Mermaid shows other than as they are written, or not at all, on 12.4.1 or on 13.0.0: the code of a character, the
// start of a tag or of a directive, an icon, a formula, a line break written `\n`, words all between two backticks. Holo writes
// the signs, and does not know which Mermaid will show the markdown, so the drawing and the markdown would say two things: each
// is refused with what to write instead. A writing is a row of a table, its form and what a refusal says of it; the exported
// functions say which rows hold where the words stand. The signs of Markdown are in markdown-words.mjs.
import { problemInMarkdown, problemInStateMarkdown, shownInState } from './markdown-words.mjs';

// The names of characters HTML reads also with no ";" after them, whatever follows: `&copy=2` is `©=2`.
const BARE_CODES = 'AElig|AMP|Aacute|Acirc|Agrave|Aring|Atilde|Auml|COPY|Ccedil|ETH|Eacute|Ecirc|Egrave|Euml|GT|Iacute|Icirc|Igrave|Iuml|LT|Ntilde|'
  + 'Oacute|Ocirc|Ograve|Oslash|Otilde|Ouml|QUOT|REG|THORN|Uacute|Ucirc|Ugrave|Uuml|Yacute|aacute|acirc|acute|aelig|agrave|amp|aring|atilde|auml|'
  + 'brvbar|ccedil|cedil|cent|copy|curren|deg|divide|eacute|ecirc|egrave|eth|euml|frac12|frac14|frac34|gt|iacute|icirc|iexcl|igrave|iquest|iuml|'
  + 'laquo|lt|macr|micro|middot|nbsp|not|ntilde|oacute|ocirc|ograve|ordf|ordm|oslash|otilde|ouml|para|plusmn|pound|quot|raquo|reg|sect|shy|sup1|'
  + 'sup2|sup3|szlig|thorn|times|uacute|ucirc|ugrave|uml|uuml|yacute|yen|yuml';
// The codes of the characters that some words cannot hold, or not as they are, by the character.
const CODES_OF = {
  '"': /^(?:#|&#?)(?:quot|QUOT|0*34|[xX]0*22);?$/,
  '<': /^(?:#|&#?)(?:lt|LT|0*60|[xX]0*3[cC]);?$/,
  ';': /^(?:#|&#?)(?:semi|0*59|[xX]0*3[bB]);?$/,
  '#': /^(?:#|&#?)(?:num|0*35|[xX]0*23);?$/,
};
// What to write for a character that, as it is, would be read as something else where its code stood.
const WRITTEN_AS = {
  '"': '\' or “ ”, since words between quotes cannot hold the quote itself',
  '<': '"<" with a space after it',
};

/** How to write the signs of `code` in words that hold none of the characters `notHeld`: undefined when they cannot stand there. */
function signsSaid(code, notHeld) {
  const [opening] = /^(?:&#?|#)/.exec(code);
  const noSemicolon = code.endsWith(';') && notHeld.includes(';') ? ' and no ";"' : '';
  return opening.endsWith('#') && notHeld.includes('#') ? undefined
    : opening === '#' ? `"${code.slice(0, -1)}" with no ";" stuck to it`
      : `a space after "${opening}"${noSemicolon}`;
}

/**
 * What a refusal says of `code`, the code of a character, as in `issue #94;`, in words that hold none of the characters
 * `notHeld`, each one of `CODES_OF`: how to write the character, or its signs, only in the ways that are read there.
 */
const codeSaidWithout = (notHeld) => (code) => {
  const character = Object.keys(CODES_OF).find((each) => CODES_OF[each].test(code));
  const signs = signsSaid(code, notHeld);
  const write = character !== undefined && notHeld.includes(character)
    ? (signs === undefined ? 'write the words without it' : `to show the signs, write ${signs}`)
    : `write ${WRITTEN_AS[character] ?? 'the character itself'}${signs === undefined ? '' : `, or, to show the signs, ${signs}`}`;
  return `Mermaid reads "${code}" as one character, where holo would write its signs: ${write}`;
};
// The code of a character as Mermaid writes it, and as HTML does.
const CODE = /#\w+;/;
const HTML_CODE = new RegExp(`&(?:#\\d+;?|#[xX][0-9a-fA-F]+;?|[A-Za-z][A-Za-z0-9]+;|${BARE_CODES})`);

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

// The rows that hold in every block, around the `rows` of one type: the code of a character is looked for before them, as HTML
// writes it first, since `&#35;` ends as one of Mermaid; a line break and a directive after. `notHeld` are the characters the
// words of the type cannot hold.
const withEveryBlock = (rows, notHeld = '') => {
  const codeSaid = codeSaidWithout(notHeld);
  return [[HTML_CODE, codeSaid], [CODE, codeSaid], ...rows, lineBreak('the words without it'), DIRECTIVE];
};

const IN_FLOWCHART_AND_STATE = [
  [/<(?:[a-z!?]|\/.)\S*/i, (opening) => `Mermaid reads "${opening}" as the start of a tag, and does not show it: write a space after "<"`],
  [/fa[bklrs]?:fa-[\w-]+/, (icon) => `Mermaid draws "${icon}" as an icon, which holo does not have: write the words without it`],
  FORMULA,
];
const IN_FLOWCHART = [
  [WHOLE_TAG, () => `a label holds words, <br> and a final <sub> corner word; no other tag: ${SPACE_KEEPS_IT}`],
  ...withEveryBlock([...IN_FLOWCHART_AND_STATE, lineBreak('<br> for a new line, or the words without it')]),
];

const stateRows = (notHeld) => [
  [WHOLE_TAG, (tag) => `holo reads no tag in a state diagram, as Mermaid does with "${tag}": ${SPACE_KEEPS_IT}`],
  ...withEveryBlock(IN_FLOWCHART_AND_STATE, notHeld),
];
const IN_STATE = stateRows();
// The label of a transition holds no ";" (ONLY_IN_TRANSITION_LABEL).
const IN_TRANSITION_LABEL = stateRows(';');

const NOT_IN_SEQUENCE = ';#<';
const IN_SEQUENCE = [
  [HTML_CODE, codeSaidWithout(NOT_IN_SEQUENCE)], // before the ";" it may end with
  [new RegExp(`[${NOT_IN_SEQUENCE}]`), () => 'a text holds no ";", "#" or "<": Mermaid ends a statement at ";" and "#", and holo reads no tag'],
  ...withEveryBlock([
    FORMULA,
    [/^:?(?:no)?wrap:/, (sign) => `Mermaid takes "${sign}" away from the start of the words, and does not show it: write the words without it, or a space before its last ":"`],
    QUOTED_BETWEEN_BACKTICKS,
  ], NOT_IN_SEQUENCE),
];

// Words with a "<" pass, in some places, through what cleans HTML: Mermaid 12 shows `a < b` as `a &lt; b`.
const noAngleIn = (where) => [
  [WHOLE_TAG, (tag) => `holo reads no tag in ${where}: write the words without "${tag}"`],
  [/</, () => `Mermaid does not show "<" as it is written in ${where}: write the words without it`],
];
// A chart and a frontmatter show as they are written the icons, the formulas and the signs of Markdown.
const IN_FRONTMATTER = withEveryBlock([...noAngleIn('a frontmatter'), QUOTED_BETWEEN_BACKTICKS], '<');
const IN_CHART = withEveryBlock([
  BETWEEN_BACKTICKS,
  ...noAngleIn('a chart'),
  [/^%%/, () => 'Mermaid does not read words of a chart that start with "%%": write them without it'],
], '<');

const IN_TIMELINE = withEveryBlock([
  [/</, () => 'holo reads no tag and no "<" in a timeline: write the words without it'],
  QUOTED_BETWEEN_BACKTICKS,
], '<');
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

/** What the first of `rows` whose form is in `words` says of it, undefined with none. */
function problemOf(rows, words) {
  const [form, said] = rows.find(([each]) => each.test(words)) ?? [];
  return form === undefined ? undefined : said(form.exec(words)[0]);
}

/** What `rows` or Markdown find wrong with `words` of a state diagram, as they are written and once a "\" is gone. */
const problemAsState = (rows, words) => problemOf(rows, words) ?? problemInStateMarkdown(words) ?? problemOf(rows, shownInState(words));

/** What is wrong with a whole `line` of a block of any type, its names and its words together. */
export const problemInLine = (line) => problemOf(IN_LINE, line);

/** What is wrong with `words` of a flowchart, given without the tags holo reads in them: undefined when Mermaid shows them as they are. */
export const problemInFlowchart = (words) => problemOf(IN_FLOWCHART, words);

/** What is wrong with the `label` a thing of a flowchart has in `@{ … }`, for the signs of Markdown Mermaid reads only there. */
export const problemInNodeLabel = (label) => problemOf([BETWEEN_BACKTICKS], label) ?? problemInMarkdown(label);

/**
 * What is wrong with `words` of a state diagram, all read as Markdown: as they are written, and once a "\" is gone, since
 * Mermaid looks for an icon, a formula and a code after that too.
 */
export const problemInState = (words) => problemAsState(IN_STATE, words);

/** What is wrong with the `label` of a transition of a state diagram. */
export const problemInTransitionLabel = (label) => problemAsState(IN_TRANSITION_LABEL, label) ?? problemOf(ONLY_IN_TRANSITION_LABEL, label);

/** What is wrong with `words` of the frontmatter of a block, once their quotes are gone. */
export const problemInFrontmatter = (words) => problemOf(IN_FRONTMATTER, words);

/** What is wrong with `words` as the title a frontmatter gives a state diagram: Mermaid 13 alone reads them as Markdown, and Mermaid 12 shows a "\" too. */
export const problemInStateTitle = (words) => (problemInStateMarkdown(words) === undefined && shownInState(words) === words ? undefined
  : 'Mermaid 13 reads the signs of Markdown in the title of a state diagram, and does not show them: write the words without them');

/** What is wrong with `words` of a sequence: those of a participant, of a message or of a note. */
export const problemInSequence = (words) => problemOf(IN_SEQUENCE, words);

/** What is wrong with `words` of a chart: its title, the title of an axis or a category. */
export const problemInChart = (words) => problemOf(IN_CHART, words);

/** What is wrong with `words` of a timeline: its title, the name of a section or an event. */
export const problemInTimeline = (words) => problemOf(IN_TIMELINE, words);

/** What is wrong with `words` of a timeline that are a moment. */
export const problemInMoment = (words) => problemOf(IN_MOMENT, words);
