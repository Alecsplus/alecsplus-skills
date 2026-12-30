// The links a flowchart block can draw between two things, by the way each is written in Mermaid (its source at the tag
// mermaid@12.4.1, the catalogue of .scratch/holo-mermaid/research/01-catalogo-mermaid.md) and by the name Mermaid gives it:
// its stroke (solid, dotted, thick) and what stands at each of its two ends (nothing, an arrow, a cross).
//   a --> b   a -.-> b   a --- b   a <--> b   a --x b   a ==> b
// Each can carry its label between bars, `a -->|reads| b`, or written in line, `a -- reads --> b`: the `inline` of a row is
// what stands before and after the label of that link. Outside quotes, a label in line ends at the first writing that closes a
// link of its stroke, as in Mermaid: `a -- l --- c --> b` is a chain, not one link that says `l --- c`.
// Every other link of Mermaid (`--o`, `~~~`, `o--o`, `x--x`, `-.-`, `===`, `<==>`, the longer ones) is refused with the link as
// written, so a block is never drawn by half. A link is a row of a table, not a branch: a new one is a row (Strategy pattern).
// A label in line that Mermaid does not read is refused too: with no words or, with no quotes around it, with a quote in it
// or the sign the link is made of; and so is one that Mermaid closes where holo does not read a link.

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
  solid: { sign: '--', closes: '--+[-xo>]' },
  dotted: { sign: '.', closes: '-?\\.+-[xo>]?' },
  thick: { sign: '=', closes: '==+[=xo>]' },
};

// The words of a label in line of a link of `stroke`, as the part of a regular expression: a quoted piece is taken only whole,
// so many quotes in a row do not multiply the ways to read it.
const lineWords = (stroke) => `(?:"[^"]*"|(?!"[^"]*"|${STROKES[stroke].closes}).)+?`;

/** The link written in line with its label, as the part of a regular expression: what opens it, the `label` pattern, what closes it. */
const inlineForm = ([open, close], label) => `${escaped(open)}\\s+${label}\\s+${escaped(close)}`;
const INLINE_FORMS = Object.entries(LINKS).map(([written, { stroke, inline }]) => [written, new RegExp(`^${inlineForm(inline, `(${lineWords(stroke)})`)}$`)]);

/** The links holo reads written in line with their label, as the part of a regular expression that matches any one of them. */
export const INLINE_LINK = Object.values(LINKS).map(({ stroke, inline }) => inlineForm(inline, lineWords(stroke))).join('|');

// A label in line as Mermaid takes it, by each way holo has to open one: its words, the sign that closes it and what follows.
const OPENED_LABELS = Object.values(LINKS).map(({ stroke, inline: [open] }) => ({
  open,
  form: new RegExp(`^\\s*${escaped(open)}(\\s+(?:${lineWords(stroke)})?)(${STROKES[stroke].closes})(.*)$`),
  closesAgain: new RegExp(`^(?:${lineWords(stroke)})?${STROKES[stroke].closes}`),
}));

/**
 * What to say of the label in line that starts `text`, a piece of a row holo does not read from there on, when Mermaid closes
 * its words at a sign holo does not read there: a link it has not, one stuck to the words, or one after which the words seem
 * to go on, since they are closed again. Undefined when that is not why holo does not read it, and for words between quotes.
 */
export function problemOfClosing(text) {
  const { open, form, closesAgain } = OPENED_LABELS.find((opened) => opened.form.test(text)) ?? {};
  const [, words, sign, rest] = form?.exec(text) ?? [];
  const isRead = Object.values(LINKS).some(({ inline }) => inline[0] === open && inline[1] === sign) && /\s$/.test(words);
  const isQuoted = /^\s*"[^"]*"\s*$/.test(words);
  return sign !== undefined && !isQuoted && (!isRead || closesAgain.test(rest))
    ? `Mermaid closes a label written in line at "${sign}", which holo does not read there: if "${sign}" is part of the words, write the words between quotes` : undefined;
}

/** What a refusal says of a label with no words on the link `written`. */
export const emptyLabelSaid = (written) => `Mermaid does not read a label with no words: write "${written}" alone`;

/** What Mermaid does not read in `words` written in line in the link `written`, as they stand, quotes included. */
function problemOfLineWords(written, words) {
  const { sign } = STROKES[LINKS[written].stroke];
  const isQuoted = /^"[^"]*"$/.test(words);
  return words.trim() === '' || words === '""' ? emptyLabelSaid(written)
    : isQuoted ? undefined
      : words.includes('"') ? `Mermaid does not read quotes inside words with none around them: write them as "${words.replaceAll('"', '\'')}"`
        : words.includes(sign) ? `Mermaid does not read "${sign}" in the words of a "${written}" link: write them as "${words}"`
          : undefined;
}

/**
 * The link a piece of text says, by its row in the table: `{ written, label, problem }` for what holo reads (`label` set when
 * it is written in line, without the quotes it may have, and `problem` when Mermaid does not read it), `{ written }` as it
 * stands for what holo does not read.
 */
export function linkOf(piece) {
  const [written, form] = INLINE_FORMS.find(([, inline]) => inline.test(piece)) ?? [piece];
  const words = form?.exec(piece)[1];
  return { written, label: words?.replace(/^"([^"]*)"$/, '$1'), problem: words === undefined ? undefined : problemOfLineWords(written, words) };
}

/** The links holo reads, as the part of a regular expression that matches any one of them. */
export const READ_LINK = Object.keys(LINKS).map(escaped).join('|');

/** Every link written the way Mermaid writes one, read or not: what holo refuses is what this matches and `READ_LINK` does not. */
export const ANY_LINK = '[<xo]?(?:-{2,}|={2,}|~{3,}|-\\.+-)[>xo]?';

/** What holo reads, by the name of each link as its reader says it, as the form of a line that has it (the proof asks each an example). */
export const LINK_READS = {
  ...Object.fromEntries(Object.keys(LINKS).map((written) => [`link ${written}`, new RegExp(`^[A-Za-z0-9_]+\\s*${escaped(written)}`)])),
  ...Object.fromEntries(Object.values(LINKS).map(({ stroke, inline }) => [`label in line ${inline.join(' … ')}`, new RegExp(`^[A-Za-z0-9_]+\\s*${inlineForm(inline, lineWords(stroke))}`)])),
};

/** The problem to say of a link holo does not read: the link as written, and the ones it reads with their names in Mermaid. */
export const problemOfUnreadLink = (written) => `holo does not read the link "${written}": it reads `
  + Object.entries(LINKS).map(([link, { mermaid }]) => `"${link}" (${mermaid})`).join(', ').replace(/, ([^,]*)$/, ' and $1');
