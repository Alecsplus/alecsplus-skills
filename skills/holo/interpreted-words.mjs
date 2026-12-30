// The words Mermaid shows other than as they are written, or not at all (tried on 12.4.1): the code of a character, the start
// of a tag or of a directive, an icon, a formula, a line break written `\n`, the signs of Markdown. Holo writes the signs, so the
// drawing and the markdown would say two things: each is refused with what to write instead. A writing is a row of a table, its
// form and what a refusal says of it; the exported functions say which rows hold where the words stand.
import { hasEmphasis } from './markdown-emphasis.mjs';

// The names of characters HTML reads also with no ";" after them, whatever follows: `&copy=2` is `©=2`.
const BARE_CODES = 'AElig|AMP|Aacute|Acirc|Agrave|Aring|Atilde|Auml|COPY|Ccedil|ETH|Eacute|Ecirc|Egrave|Euml|GT|Iacute|Icirc|Igrave|Iuml|LT|Ntilde|'
  + 'Oacute|Ocirc|Ograve|Oslash|Otilde|Ouml|QUOT|REG|THORN|Uacute|Ucirc|Ugrave|Uuml|Yacute|aacute|acirc|acute|aelig|agrave|amp|aring|atilde|auml|'
  + 'brvbar|ccedil|cedil|cent|copy|curren|deg|divide|eacute|ecirc|egrave|eth|euml|frac12|frac14|frac34|gt|iacute|icirc|iexcl|igrave|iquest|iuml|'
  + 'laquo|lt|macr|micro|middot|nbsp|not|ntilde|oacute|ocirc|ograve|ordf|ordm|oslash|otilde|ouml|para|plusmn|pound|quot|raquo|reg|sect|shy|sup1|'
  + 'sup2|sup3|szlig|thorn|times|uacute|ucirc|ugrave|uml|uuml|yacute|yen|yuml';
// The codes of the quote, the one character words between quotes cannot hold as it is: it would close them.
const QUOTE_CODE = /^(?:#|&#?)(?:quot|34);?$/i;

/** What a refusal says of `code`, the code of a character: what to write for the character, and for the signs, as in `issue #94;`. */
function codeSaid(code) {
  const character = QUOTE_CODE.test(code) ? '\' or “ ”, since words between quotes cannot hold the quote itself' : 'the character itself';
  const signs = code.startsWith('#') ? `"${code.slice(0, -1)}" with no ";" stuck to it` : `a space after "${/^&#?/.exec(code)[0]}"`;
  return `Mermaid reads "${code}" as one character, where holo would write its signs: write ${character}, or, to show the signs, ${signs}`;
}
// The code of a character as Mermaid writes it, which it reads in every block, and as HTML does.
const CODE = [/#\w+;/, codeSaid];
const HTML_CODE = [new RegExp(`&(?:#\\d+;?|#[xX][0-9a-fA-F]+;?|[A-Za-z][A-Za-z0-9]+;|${BARE_CODES})`), codeSaid];

const SPACE_KEEPS_IT = 'write the words without it, or a space after "<" to show it';
// Mermaid looks for a directive, `%%{init: …}%%`, in the whole text of a block, before it reads the block.
const DIRECTIVE = [/%%\{/, (opening) => `Mermaid reads "${opening}" as the start of a directive, and does not show it: write a space after "%%"`];
const FORMULA = [/\$\$.*?\$\$/, (formula) => `Mermaid draws "${formula}" as a formula, where holo would write its signs: write it without "$$"`];
const WHOLE_TAG = /<\/?[a-z][^>]*>/i;
const ANYWHERE = [
  HTML_CODE, // before the other, which is the end of a `&#35;`
  CODE,
  [/<(?:[a-z!?]|\/.)\S*/i, (opening) => `Mermaid reads "${opening}" as the start of a tag, and does not show it: write a space after "<"`],
  [/fa[bklrs]?:fa-[\w-]+/, (icon) => `Mermaid draws "${icon}" as an icon, which holo does not have: write the words without it`],
  FORMULA,
  DIRECTIVE,
];
const IN_FLOWCHART = [
  [WHOLE_TAG, () => `a label holds words, <br> and a final <small> corner word; no other tag: ${SPACE_KEEPS_IT}`],
  ...ANYWHERE,
  [/\\n/, () => 'Mermaid breaks the line at "\\n": write <br> for a new line, or the words without it'],
];

const ESCAPE = [/\\[!-/:-@[-`{-~]/, (escaped) => `Mermaid reads "${escaped}" as Markdown, and shows only "${escaped[1]}": write the words without that "\\"`];
// What Markdown leaves as it is written, whatever it holds.
const NOT_MARKDOWN = /`[^`]*`|\bhttps?:\/\/\S+/g;

const IN_STATE = [[WHOLE_TAG, (tag) => `holo reads no tag in a state diagram, as Mermaid does with "${tag}": ${SPACE_KEEPS_IT}`], ...ANYWHERE];

const IN_SEQUENCE = [
  FORMULA,
  DIRECTIVE,
  [/^:?(?:no)?wrap:/, (sign) => `Mermaid takes "${sign}" away from the start of the words, and does not show it: write the words without it, or a space before its last ":"`],
];

// A chart shows as they are written the codes with "&", the icons, the formulas and the signs of Markdown. Words with a "<" pass
// through what cleans HTML: Mermaid shows `a < b` as `a &lt; b`.
const IN_CHART = [
  CODE,
  [WHOLE_TAG, (tag) => `holo reads no tag in a chart: write the words without "${tag}"`],
  [/</, () => 'Mermaid does not show "<" as it is written in a chart: write the words without it'],
  [/^%%/, () => 'Mermaid does not read words of a chart that start with "%%": write them without it'],
  DIRECTIVE,
];

const IN_TIMELINE = [
  CODE,
  [/</, () => 'holo reads no tag and no "<" in a timeline: write the words without it'],
  DIRECTIVE,
];
const IN_MOMENT = [
  [/^(?:%(?!\{)|[^}]%%)/, (start) => `Mermaid takes a moment that starts with "${start}" for a comment, and does not show it: write its words without "%" there`],
  [/#/, () => 'Mermaid reads a "#" in a moment as the start of a comment or of the code of a character, and does not show it: write the words without it'],
  ...IN_TIMELINE,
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

/** What is wrong with a whole `line` of a block of any type, its names and its words together. */
export const problemInLine = (line) => problemOf(IN_LINE, line);

/** What is wrong with `words` of a flowchart, given without the tags holo reads in them: undefined when Mermaid shows them as they are. */
export const problemInFlowchart = (words) => problemOf(IN_FLOWCHART, words);

/** What is wrong with `words` Mermaid reads as Markdown, for the signs of Markdown alone. */
export function problemInMarkdown(words) {
  const read = words.replace(NOT_MARKDOWN, (written) => '.'.repeat(written.length));
  const sign = ['*', '_'].find((each) => hasEmphasis(each, read));
  return problemOf([ESCAPE], read)
    ?? (sign === undefined ? undefined : `Mermaid reads "${sign}" around words as Markdown, and does not show it: write the words without it`);
}

/** What is wrong with `words` of a state diagram: Mermaid reads all of them as Markdown. */
export const problemInState = (words) => problemOf(IN_STATE, words) ?? problemInMarkdown(words);

/** What is wrong with `words` of a sequence, beside the signs its reader refuses. */
export const problemInSequence = (words) => problemOf(IN_SEQUENCE, words);

/** What is wrong with `words` of a chart: its title, the title of an axis or a category. */
export const problemInChart = (words) => problemOf(IN_CHART, words);

/** What is wrong with `words` of a timeline, wherever they stand, or with a whole line of it. */
export const problemInTimeline = (words) => problemOf(IN_TIMELINE, words);

/** What is wrong with `words` of a timeline that are a moment. */
export const problemInMoment = (words) => problemOf(IN_MOMENT, words);

/** What is wrong with `words` a flowchart has between quotes, where a "`" at their start opens Markdown. */
export const problemOfQuoted = (words) => (words.startsWith('`')
  ? 'Mermaid reads words between quotes that start with "`" as Markdown, and does not show its signs: write them without that "`"' : undefined);

/**
 * `words` between quotes, as a refusal says to write them: with no sign that would close them there, or open Markdown, and with
 * a space for no words, since empty quotes are refused.
 */
export const betweenQuotes = (words) => `"${(words.startsWith('`') ? words.replaceAll('`', '') : words).replaceAll('"', '\'') || ' '}"`;
