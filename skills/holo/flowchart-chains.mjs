// A line of links of a flowchart block, read as Mermaid writes it: a row of groups of names (one name, or several joined by
// `&`) with a link between each two, `a --> b --> c` or `a & b --> c & d`, each link with its label between bars or in line
// (flowchart-links.mjs). A single link between two names is the shortest row. The reader (flowchart-text.mjs) turns the steps
// of a row into the arrows of the block; this file only says what a row is made of.

import assert from 'node:assert/strict';
import { ANY_LINK, INLINE_LINK, READ_LINK, linkOf } from './flowchart-links.mjs';

const NAME = '[A-Za-z0-9_]+';
const GROUP = `${NAME}(?:\\s*&\\s*${NAME})*`;
const BARS = '(?:\\|(?:"[^"]*"|[^|"]*)\\|)?';
const followedBy = (link) => `\\s*(?:${INLINE_LINK}|${link})\\s*${BARS}\\s*${GROUP}`;
const rowOf = (link, from) => new RegExp(`^${GROUP}(?:${followedBy(link)}){${from},}$`);

/** The form of a row whose links holo reads, and of a row with a link it does not: the second also matches the first. */
export const READ_ROW = rowOf(READ_LINK, 1);
export const ANY_ROW = rowOf(ANY_LINK, 1);

/** What a row holds that a single link between two names does not (the proof gives each an example). */
export const CHAIN_READS = {
  'chain a --> b --> c': rowOf(READ_LINK, 2),
  'group a & b': new RegExp(`^${NAME}\\s*&|&\\s*${NAME}$`),
};

const GROUP_AT = new RegExp(GROUP, 'y');
// A step is followed by what the rest of the row says, so the regular expression takes the link the whole row needs (`a --o b` is
// the link `--o`, not `--` and a name `o` after it) exactly as the form of the row does.
const STEP_AT = new RegExp(`\\s*(${INLINE_LINK}|${ANY_LINK})\\s*(?:\\|(?:"([^"]*)"|([^|"]*))\\|)?\\s*(?=${GROUP}(?:${followedBy(ANY_LINK)})*$)`, 'y');

/** The link a step of a row says, with its label from the bars or in line. */
function linkOfStep([, piece, quoted, plain]) {
  const { written, label: inLine } = linkOf(piece);
  const betweenBars = quoted ?? plain?.trim();
  return { written, label: inLine ?? (betweenBars || undefined), labelledTwice: inLine !== undefined && Boolean(betweenBars) };
}

// A row taken apart, left to right: where each of its groups stands, as `[start, end]`, and the link between each two.
function partsOf(row) {
  const spans = [];
  const links = [];
  let position = 0;
  let step = null;
  do {
    GROUP_AT.lastIndex = position;
    const [group] = GROUP_AT.exec(row);
    spans.push([position, position + group.length]);
    STEP_AT.lastIndex = position + group.length;
    step = STEP_AT.exec(row);
    position += group.length + (step?.[0].length ?? 0);
    if (step !== null) links.push(linkOfStep(step));
  } while (step !== null);
  assert.equal(position, row.length, `"${row}" is a row of links`);
  return { spans, links };
}

/** Where the groups of names of a `row` of links stand in it, left to right, each as `[start, end]`. */
export const groupSpansOf = (row) => partsOf(row).spans;

/**
 * The steps of a `row` that has the form `READ_ROW` or `ANY_ROW`, left to right: `{ from, to, written, label, labelledTwice }`,
 * with `from` and `to` the names of the two groups it joins, `written` the link as written (the row of the table it is, if
 * holo reads it), `label` its label, from the bars or in line, and `labelledTwice` when it has both.
 */
export function chainOf(row) {
  const { spans, links } = partsOf(row);
  const groups = spans.map(([start, end]) => row.slice(start, end).split('&').map((name) => name.trim()));
  return links.map((link, index) => ({ ...link, from: groups[index], to: groups[index + 1] }));
}
