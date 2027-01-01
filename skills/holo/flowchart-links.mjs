// The links a flowchart block can draw between two things, by the way each is written in Mermaid (its source at the tag
// mermaid@12.4.1, the catalogue of .scratch/holo-mermaid/research/01-catalogo-mermaid.md) and by the name Mermaid gives it:
// its stroke (solid, dotted, thick) and what stands at each of its two ends (nothing, an arrow, a cross).
//   a --> b   a -.-> b   a --- b   a <--> b   a --x b   a ==> b
// Each can carry its label between bars, `a -->|reads| b`, or written in line, `a -- reads --> b`: the `inline` of a row is
// what stands before and after the label of that link. Outside quotes, a label in line ends at the first writing that closes a
// link of its stroke, as in Mermaid: `a -- l --- c --> b` is a chain, not one link that says `l --- c`.
// Every other link of Mermaid (`--o`, `~~~`, `o--o`, `x--x`, `-.-`, `===`, `<==>`, the longer ones) is refused with the link as
// written, so a block is never drawn by half. A link is a row of a table, not a branch: a new one is a row (Strategy pattern).
// A label Mermaid does not read is refused too: with no words, never closed or, with no quotes around it, with a quote in it
// or a sign Mermaid takes for its own; and so is one in line that Mermaid closes at a sign holo does not read there.

import assert from 'node:assert/strict';
import { betweenQuotes } from './markdown-words.mjs';
import { labelPlaces, problemOfUnquoted } from './unquoted-words.mjs';

const escaped = (written) => written.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What holo reads, by the link as written: its name in Mermaid, its stroke, what stands at its start and its end (`null`, `'arrow'` or `'cross'`) and what stands around its label written in line. */
export const LINKS = {
  '-->': { mermaid: 'arrow', stroke: 'solid', start: null, end: 'arrow', inline: ['--', '-->'] },
  '-.->': { mermaid: 'dotted arrow', stroke: 'dotted', start: null, end: 'arrow', inline: ['-.', '.->'] },
  '---': { mermaid: 'open link', stroke: 'solid', start: null, end: null, inline: ['--', '---'] },
  '<-->': { mermaid: 'multi-directional arrow', stroke: 'solid', start: 'arrow', end: 'arrow', inline: ['<--', '-->'] },
  '--x': { mermaid: 'cross', stroke: 'solid', start: null, end: 'cross', inline: ['--', '--x'] },
  '==>': { mermaid: 'thick arrow', stroke: 'thick', start: null, end: 'arrow', inline: ['==', '==>'] },
};

// Of each stroke, the `sign` its links are made of, which Mermaid does not read in the words of a label written in line with no
// quotes, and what `closes` such a label there, whole, as the part of a regular expression: also a link holo does not read.
const STROKES = {
  solid: { sign: '--', closes: '<?--+[-xo>]' },
  dotted: { sign: '.', closes: '<?-?\\.+-[xo>]?' },
  thick: { sign: '=', closes: '<?==+[=xo>]' },
};

/** The links holo reads, as the part of a regular expression that matches any one of them. */
export const READ_LINK = Object.keys(LINKS).map(escaped).join('|');

/** What holo reads, by the name of each link as its reader says it, as the form of a line that has it (the proof asks each an example). */
export const LINK_READS = {
  ...Object.fromEntries(Object.keys(LINKS).map((written) => [`link ${written}`, new RegExp(`^[A-Za-z0-9_]+\\s*${escaped(written)}`)])),
  ...Object.fromEntries(Object.values(LINKS).map(({ inline: [open, close] }) => [`label in line ${open} … ${close}`, new RegExp(`^[A-Za-z0-9_]+\\s*${escaped(open)}\\s.*\\s${escaped(close)}`)])),
};

/** The signs a link starts with, after the head it may have there, as the part of a regular expression. */
export const LINK_BODY = '(?:--|==|-\\.|~{3})';
/**
 * What starts a link in a line of names, read or not, as the part of a regular expression. An `o` or `x` is the head of the
 * link only behind a name and a space: `a x--x b`; anywhere else it is a name, or the end of one.
 */
export const LINK_START = `(?:<|(?<=[^&\\s]\\s+)[ox])?${LINK_BODY}`;
// The two things that start so, in the order Mermaid tries them: a whole link, or what opens a label written in line.
const WHOLE_LINK = /^\s*([<ox]?(?:-{2,}[->ox]|={2,}[=>ox]|-\.+-[>ox]?|~{3,}))/;
const LABEL_OPENING = /^\s*([<ox]?(?:--|==|-\.))/;
const QUOTED = /^"([^"]*)"$/;

/** The first place in `text` with the form `pattern`, outside what stands between quotes, as the match of a regular expression; undefined with none. */
const firstOutsideQuotes = (text, pattern) => [...text.matchAll(new RegExp(`"[^"]*"|(${pattern})`, 'g'))].find(([, found]) => found !== undefined);

/** The problem to say of a link holo does not read: the link as written, and the ones it reads with their names in Mermaid. */
export const problemOfUnreadLink = (written) => `holo does not read the link "${written}": it reads `
  + Object.entries(LINKS).map(([link, { mermaid }]) => `"${link}" (${mermaid})`).join(', ').replace(/, ([^,]*)$/, ' and $1');

const emptyLabelSaid = (written) => `Mermaid does not read a label with no words: write "${written}" alone`;
const innerQuotesSaid = (words) => `Mermaid does not read quotes inside words with none around them: write them as ${betweenQuotes(words.trim().replace(QUOTED, '$1'))}`;

/** What Mermaid does not read in `words` with no quotes around them, written in line in the link `written`. */
function problemOfLineWords(written, words) {
  const { sign } = STROKES[LINKS[written].stroke];
  return words.includes('"') ? innerQuotesSaid(words)
    : words.includes(sign) ? `Mermaid does not read "${sign}" in the words of a "${written}" link: write them as ${betweenQuotes(words)}`
      : undefined;
}

/** What Mermaid does not read in `words` with no quotes around them, written between the bars of a link. */
const problemOfBarsWords = (words) => (words.includes('"') ? innerQuotesSaid(words) : problemOfUnquoted(words.trim()));

/**
 * The label of the link `written` whose words, the quotes they may have included, are `words`: `{ label, places, problem }`, its
 * words without the quotes, undefined for only spaces, their places (`labelPlaces`) and what Mermaid does not read in them,
 * `problemOfBare(words)` when they have no quotes.
 */
function labelOf(written, words, problemOfBare) {
  const quoted = QUOTED.exec(words)?.[1];
  const label = quoted ?? words.trim();
  const places = labelPlaces(quoted !== undefined, problemOfBare);
  return { label: label || undefined, places, problem: words === '' || quoted === '' ? emptyLabelSaid(written) : places[0].problemThere(label) };
}

/**
 * What to say of the `sign` that closes a label in line whose words are `isQuoted`, when holo does not read it there: a link it
 * has not, one it has but not with that `opening`, which `close` closes, or one `isStuck` to the words.
 */
function problemOfClosing(sign, { opening, close, isStuck, isQuoted }) {
  const partOfWords = `if "${sign}" is part of the words, write the words between quotes`;
  return isStuck ? `Mermaid closes a label written in line at "${sign}", which holo reads only after a space${isQuoted ? '' : `: ${partOfWords}`}`
    : isQuoted ? (sign in LINKS ? `holo does not read "${sign}" after a label that "${opening}" opens: write "${close}" there` : problemOfUnreadLink(sign))
      : `Mermaid closes a label written in line at "${sign}", which holo does not read there: ${partOfWords}`;
}

/** The link with its label in line that `opening` starts, `text` being what follows the opening: as `linkAt` says it, with the `length` it takes of `text`. */
function lineLabelled(opening, text) {
  const forms = Object.entries(LINKS).filter(([, { inline: [open] }]) => open === opening);
  const [[whole, { stroke, inline: [, close] }]] = forms;
  const { 0: sign = '', index } = firstOutsideQuotes(text, STROKES[stroke].closes) ?? {};
  const spaced = text.slice(0, index);
  const words = spaced.trim();
  const [written] = forms.find(([, { inline }]) => inline[1] === sign) ?? [];
  const isStuck = !/\s$/.test(spaced);
  // Right before what follows it, a sign with no words before it is as much the start of the words: `-- --xml -->`.
  const mayStartWords = words === '' && /^\S/.test(text.slice(spaced.length + sign.length));
  const isClosed = written !== undefined && !isStuck && !mayStartWords;
  const { label, places, problem: problemOfWords } = isClosed ? labelOf(written, words, (bare) => problemOfLineWords(written, bare)) : { label: words };
  const problem = sign === '' ? `the label that "${opening}" opens is never closed: write "${close}" after its words, or "${whole}" in place of "${opening}" if it has none`
    : !/^\s/.test(spaced) ? `Mermaid reads what is stuck after "${opening}" as a label, which holo reads only after a space`
      : isClosed ? problemOfWords
        : problemOfClosing(sign, { opening, close, isStuck: written !== undefined && isStuck, isQuoted: QUOTED.test(words) });
  return { written, sign, label, places, length: spaced.length + sign.length, problem };
}

/** The label between bars of the link `written`, `text` being what follows the first bar: as `labelOf` says it, with the `length` it takes of `text`. */
function barsLabelled(written, text) {
  const { 0: bar = '', index } = firstOutsideQuotes(text, '\\|') ?? {};
  const words = text.slice(0, index);
  const { problem, ...label } = labelOf(written, words, problemOfBarsWords);
  return { ...label, length: words.length + bar.length, problem: bar === '' ? 'the label that "|" opens is never closed: write "|" after its words' : problem };
}

/** The link `text` starts with, before any label between bars: as `linkAt` says it, with the `length` it takes of `text`. */
function linkBeforeBars(text) {
  const whole = WHOLE_LINK.exec(text);
  const [spaced, sign] = whole ?? LABEL_OPENING.exec(text) ?? [];
  assert.ok(sign !== undefined, `"${text}" starts with a link`);
  const opensLabel = whole === null && Object.values(LINKS).some(({ inline: [open] }) => open === sign);
  const { length, ...link } = opensLabel ? lineLabelled(sign, text.slice(spaced.length))
    : { written: sign, sign, length: 0, problem: sign in LINKS ? undefined : problemOfUnreadLink(sign) };
  return { ...link, length: spaced.length + length };
}

/**
 * The link that starts at `start` in `text`, where `LINK_START` stands, read from left to right as Mermaid does:
 * `{ written, sign, label, places, labelledTwice, end, problem }`, with `written` its row in the table, `sign` the writing it
 * ends with, before its bars, `label` its label, from the bars or in line, without the quotes it may have, `places` those of
 * its words (`labelPlaces`), `labelledTwice` when it has both, and `end` where what follows starts. A `problem` is the first
 * thing in it that holo, or Mermaid, does not read: a link with one in its `sign` ends right after that sign.
 */
export function linkAt(text, start) {
  const rest = text.slice(start);
  const link = linkBeforeBars(rest);
  const [bar = ''] = (link.problem === undefined ? /^\s*\|/.exec(rest.slice(link.length)) : null) ?? [];
  const bars = bar === '' ? { length: 0 } : barsLabelled(link.written, rest.slice(link.length + bar.length));
  return {
    written: link.written,
    sign: link.sign,
    label: link.label ?? bars.label,
    places: link.places ?? bars.places,
    labelledTwice: link.label !== undefined && bars.label !== undefined,
    end: start + link.length + bar.length + bars.length,
    problem: link.problem ?? bars.problem,
  };
}
