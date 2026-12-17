// The links a flowchart block can draw between two things, by the way each is written in Mermaid (its source at the tag
// mermaid@12.4.1, the catalogue of .scratch/holo-mermaid/research/01-catalogo-mermaid.md) and by the name Mermaid gives it:
// its stroke (solid, dotted, thick) and what stands at each of its two ends (nothing, an arrow, a cross).
//   a --> b   a -.-> b   a --- b   a <--> b   a --x b   a ==> b
// Each can carry its label between bars, `a -->|reads| b`, or written in line, `a -- reads --> b`: the `inline` of a row is
// what stands before and after the label of that link.
// Every other link of Mermaid (`--o`, `~~~`, `o--o`, `x--x`, `-.-`, `===`, `<==>`, the longer ones) is refused with the link as
// written, so a block is never drawn by half. A link is a row of a table, not a branch: a new one is a row (Strategy pattern).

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

/** The link written in line with its label, as the part of a regular expression: what opens it, the `label` pattern, what closes it. */
const inlineForm = ([open, close], label) => `${escaped(open)}\\s+${label}\\s+${escaped(close)}`;
const INLINE_FORMS = Object.entries(LINKS).map(([written, { inline }]) => [written, new RegExp(`^${inlineForm(inline, '(.+?)')}$`)]);

/** The links holo reads written in line with their label, as the part of a regular expression that matches any one of them. */
export const INLINE_LINK = Object.values(LINKS).map(({ inline }) => inlineForm(inline, '.+?')).join('|');

/**
 * The link a piece of text says, by its row in the table: `{ written, label }` for what holo reads (`label` set when it is
 * written in line, without the quotes it may have), `{ written }` as it stands for what holo does not read.
 */
export function linkOf(piece) {
  const [written, form] = INLINE_FORMS.find(([, inline]) => inline.test(piece)) ?? [piece];
  const label = form?.exec(piece)[1];
  return { written, label: label?.replace(/^"([^"]*)"$/, '$1') };
}

/** The links holo reads, as the part of a regular expression that matches any one of them. */
export const READ_LINK = Object.keys(LINKS).map(escaped).join('|');

/** Every link written the way Mermaid writes one, read or not: what holo refuses is what this matches and `READ_LINK` does not. */
export const ANY_LINK = '[<xo]?(?:-{2,}|={2,}|~{3,}|-\\.+-)[>xo]?';

/** What holo reads, by the name of each link as its reader says it, as the form of a line that has it (the proof asks each an example). */
export const LINK_READS = {
  ...Object.fromEntries(Object.keys(LINKS).map((written) => [`link ${written}`, new RegExp(`^[A-Za-z0-9_]+\\s*${escaped(written)}`)])),
  ...Object.fromEntries(Object.values(LINKS).map(({ inline: [open, close] }) => [`label in line ${open} … ${close}`, new RegExp(`^[A-Za-z0-9_]+\\s*${inlineForm([open, close], '.+?')}`)])),
};

/** The problem to say of a link holo does not read: the link as written, and the ones it reads with their names in Mermaid. */
export const problemOfUnreadLink = (written) => `holo does not read the link "${written}": it reads `
  + Object.entries(LINKS).map(([link, { mermaid }]) => `"${link}" (${mermaid})`).join(', ').replace(/, ([^,]*)$/, ' and $1');
