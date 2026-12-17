// The links a flowchart block can draw between two things, by the way each is written in Mermaid (its source at the tag
// mermaid@12.4.1, the catalogue of .scratch/holo-mermaid/research/01-catalogo-mermaid.md) and by the name Mermaid gives it:
// its stroke (solid, dotted, thick) and what stands at each of its two ends (nothing, an arrow, a cross).
//   a --> b   a -.-> b   a --- b   a <--> b   a --x b   a ==> b
// Every other link of Mermaid (`--o`, `~~~`, `o--o`, `x--x`, `-.-`, `===`, `<==>`, the longer ones) is refused with the link as
// written, so a block is never drawn by half. A link is a row of a table, not a branch: a new one is a row (Strategy pattern).

const escaped = (written) => written.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What holo reads, by the link as written: its name in Mermaid, its stroke and what stands at its start and its end (`null`, `'arrow'` or `'cross'`). */
export const LINKS = {
  '-->': { mermaid: 'arrow', stroke: 'solid', start: null, end: 'arrow' },
  '-.->': { mermaid: 'dotted arrow', stroke: 'dotted', start: null, end: 'arrow' },
  '---': { mermaid: 'open link', stroke: 'solid', start: null, end: null },
  '<-->': { mermaid: 'multi-directional arrow', stroke: 'solid', start: 'arrow', end: 'arrow' },
  '--x': { mermaid: 'cross', stroke: 'solid', start: null, end: 'cross' },
  '==>': { mermaid: 'thick arrow', stroke: 'thick', start: null, end: 'arrow' },
};

/** The links holo reads, as the part of a regular expression that matches any one of them. */
export const READ_LINK = Object.keys(LINKS).map(escaped).join('|');

/** Every link written the way Mermaid writes one, read or not: what holo refuses is what this matches and `READ_LINK` does not. */
export const ANY_LINK = '[<xo]?(?:-{2,}|={2,}|~{3,}|-\\.+-)[>xo]?';

/** What holo reads, by the name of each link as its reader says it, as the form of a line that has it (the proof asks each an example). */
export const LINK_READS = Object.fromEntries(Object.keys(LINKS).map((written) => [`link ${written}`, new RegExp(`^[A-Za-z0-9_]+\\s*${escaped(written)}`)]));

/** The problem to say of a link holo does not read: the link as written, and the ones it reads with their names in Mermaid. */
export const problemOfUnreadLink = (written) => `holo does not read the link "${written}": it reads `
  + Object.entries(LINKS).map(([link, { mermaid }]) => `"${link}" (${mermaid})`).join(', ').replace(/, ([^,]*)$/, ' and $1');
