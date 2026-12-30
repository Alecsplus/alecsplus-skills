// A line of links of a flowchart block, read as Mermaid writes it: a row of groups of names (one name, or several joined by
// `&`) with a link between each two, `a --> b --> c` or `a & b --> c & d`, each link with its label between bars or in line
// (flowchart-links.mjs). A single link between two names is the shortest row. The reader (flowchart-text.mjs) turns the steps
// of a row into the arrows of the block; this file only says what a row is made of, and what in the writing of one Mermaid
// would not read, or would read as something else: a `&` without a space on each side, a name `o` or `x` stuck to the link
// that leaves it, `---` stuck to a name that starts with `o` or `x`, a label it does not read or closes where holo does not.

import assert from 'node:assert/strict';
import { ANY_LINK, INLINE_LINK, READ_LINK, emptyLabelSaid, linkOf, problemOfClosing } from './flowchart-links.mjs';
import { problemOfUnquoted } from './unquoted-words.mjs';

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

// What a line has of a row holo reads, from its start: up to the last link whose group is followed by what Mermaid lets stand after a name.
const AFTER_NAME = '(?=\\s*(?:$|[[({>@:;]|[<xo]?(?:--|==|~~~|-\\.)))';
const READ_START = new RegExp(`^${GROUP}(?:${followedBy(READ_LINK)}${AFTER_NAME})*`);

/** What to say of a `line` that is no row holo reads when it stops being one at a label in line that Mermaid closes at a sign holo does not read there; undefined for any other line. */
export function problemOfLineLabel(line) {
  const start = READ_START.exec(line)?.[0];
  return start === undefined ? undefined : problemOfClosing(line.slice(start.length));
}

// What Mermaid does not read in a label between bars, as it stands there: nothing at all, or with no quotes a sign it takes for its own.
function problemOfBars(written, quoted, plain) {
  return quoted === '' || plain === '' ? emptyLabelSaid(written) : plain === undefined ? undefined : problemOfUnquoted(plain.trim());
}

/** The link a step of a row says, with its label from the bars or in line, and the `problem` of that label, if Mermaid does not read it. */
function linkOfStep([, piece, quoted, plain]) {
  const { written, label: inLine, problem } = linkOf(piece);
  const betweenBars = quoted ?? plain?.trim();
  return { written, label: inLine ?? (betweenBars || undefined), labelledTwice: inLine !== undefined && Boolean(betweenBars), problem: problemOfBars(written, quoted, plain) ?? problem };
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

// The `row` as it is to be written with a space at `index`.
const spacedAt = (row, index) => `${row.slice(0, index)} ${row.slice(index)}`;

function problemOfGroup(group) {
  return /\S&|&\S/.test(group) ? `Mermaid reads "&" only with a space on each side: write ${group.replace(/\s*&\s*/g, ' & ')}` : undefined;
}

// Mermaid takes an `o` or `x` stuck before `--`, `==` or `-.` for the head of the link: with only digits before it, what is left
// of the name is another name, or none.
function problemOfNameBeforeLink(row, [start, end]) {
  const name = /(?<![A-Za-z0-9_])\d*[ox]$/.exec(row.slice(start, end))?.[0];
  return name !== undefined && /^[-=]/.test(row.slice(end))
    ? `Mermaid does not read the link as leaving "${name}" when they are stuck together: write ${spacedAt(row, end)}` : undefined;
}

// Mermaid reads an `o` or `x` stuck after `---` as the head of the link. `end` is where the group before the link ends and
// `next` where the one after it starts: the form of a row may have taken that letter for the start of a name, or not.
function problemOfNameAfterLink(row, end, next) {
  const stuck = /---[ox](?=\w?$)/.exec(row.slice(end, next + 1));
  return stuck === null ? undefined
    : `Mermaid reads "${stuck[0]}" as one link, not "---" and a name: write ${spacedAt(row, end + stuck.index + '---'.length)}`;
}

/** What Mermaid would not read, or would read as something else, in how a `row` is written: the first of it, undefined when it reads it as holo does. */
export function problemOfRow(row) {
  const { spans, links } = partsOf(row);
  return [
    ...spans.map(([start, end]) => problemOfGroup(row.slice(start, end))),
    ...links.flatMap((link, index) => [problemOfNameBeforeLink(row, spans[index]), problemOfNameAfterLink(row, spans[index][1], spans[index + 1][0]), link.problem]),
  ].find((problem) => problem !== undefined);
}

/**
 * The steps of a `row` that has the form `READ_ROW` or `ANY_ROW`, left to right: `{ from, to, written, label, labelledTwice, problem }`,
 * with `from` and `to` the names of the two groups it joins, `written` the link as written (the row of the table it is, if
 * holo reads it), `label` its label, from the bars or in line, `labelledTwice` when it has both, and `problem` what Mermaid
 * does not read in that label.
 */
export function chainOf(row) {
  const { spans, links } = partsOf(row);
  const groups = spans.map(([start, end]) => row.slice(start, end).split('&').map((name) => name.trim()));
  return links.map((link, index) => ({ ...link, from: groups[index], to: groups[index + 1] }));
}
