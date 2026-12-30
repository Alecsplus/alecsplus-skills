// A line of links of a flowchart block, read as Mermaid writes it: a row of groups of names (one name, or several joined by
// `&`) with a link between each two, `a --> b --> c` or `a & b --> c & d`, each link with its label between bars or in line
// (flowchart-links.mjs). A single link between two names is the shortest row. The reader (flowchart-text.mjs) turns the steps
// of a row into the arrows of the block; this file only says what a row is made of.
// A row is read from left to right, a group and a link at a time, as Mermaid does, and the reading stops at the first thing
// that holo, or Mermaid, does not read: the refusal is about that thing, and guesses nothing of what follows it.
// A thing declared in a row, `a["x"] --> b`, which Mermaid reads, is one of these: a line with a link outside the words of its
// things is a row, whatever stands before the link, and a row of holo has only names.

import { piecesOutsideWords } from './bracketed-words.mjs';
import { LINK_START, READ_LINK, linkAt } from './flowchart-links.mjs';

const NAME = '[A-Za-z0-9_]+';
const ONE_NAME = new RegExp(`^${NAME}$`);
const SEVERAL_NAMES = new RegExp(`^${NAME}(?:\\s*&\\s*${NAME})+$`);
// A name with a bracket, or `@{`, after it.
const DECLARED_THING = new RegExp(`^(${NAME})\\s*[\\[({>@]`);

/** What a row holds that a single link between two names does not, as the form of a line that has it (the proof gives each an example). */
export const CHAIN_READS = {
  'chain a --> b --> c': new RegExp(`(?:${READ_LINK})\\s*${NAME}\\s*(?:${READ_LINK})`),
  'group a & b': new RegExp(`^${NAME}\\s*&|&\\s*${NAME}$`),
};

// The `row` as it is to be written with a space at `index`.
const spacedAt = (row, index) => `${row.slice(0, index)} ${row.slice(index)}`;

/** What is wrong with the names of `group`, the first of them that holo, or Mermaid, does not read; `before` is the writing of the link they follow, undefined at the start of the row. */
function problemOfNames(group, before) {
  const written = group.trim();
  const unread = piecesOutsideWords(written, '\\s+&\\s+').find((name) => !ONE_NAME.test(name));
  const [, declared] = DECLARED_THING.exec(unread ?? '') ?? [];
  const where = before === undefined ? 'at the start of the line' : `after "${before}"`;
  return unread === undefined ? undefined
    : SEVERAL_NAMES.test(unread) ? `Mermaid reads "&" only with a space on each side: write ${written.replace(/\s*&\s*/g, ' & ')}`
      : unread === '' ? `there is no name ${where}`
        : declared !== undefined ? `holo does not read "${unread}" ${where}: a row of links has only names: write "${declared}" there, and declare the thing on a line of its own`
          : `holo does not read "${unread}" ${where}: a name there has only letters, digits and "_"`;
}

/** The group of names that starts at `start` in `row`, up to the next link: `{ start, end, names, problem }`. */
function groupAt(row, start, before) {
  const [group] = piecesOutsideWords(row.slice(start), LINK_START);
  return { start, end: start + group.length, names: group.split('&').map((name) => name.trim()), problem: problemOfNames(group, before) };
}

// Mermaid takes an `o` or `x` stuck before `--`, `==` or `-.` for the head of the link: with only digits before it, what is left
// of the name is another name, or none.
function problemOfNameBeforeLink(row, { start, end }) {
  const name = /(?<![A-Za-z0-9_])\d*[ox]$/.exec(row.slice(start, end))?.[0];
  return name !== undefined && /^[-=]/.test(row.slice(end))
    ? `Mermaid does not read the link as leaving "${name}" when they are stuck together: write ${spacedAt(row, end)}` : undefined;
}

// Mermaid reads an `o` or `x` stuck after `---` as the head of the link, where the row means it as a name, or the start of one.
function problemOfNameAfterLink(row, { sign, end }) {
  const isName = /^---[ox]$/.test(sign) && !/^(?:\s*\||\s+\w)/.test(row.slice(end));
  return isName ? `Mermaid reads "${sign}" as one link, not "---" and a name: write ${spacedAt(row, end - 1)}` : undefined;
}

/**
 * What the row of links `text` says, undefined when no link stands in it outside the words of a thing: `{ steps, groups, problem }`.
 * The `steps`, left to right, are `{ from, to, written, label, labelledTwice }`, with `from` and `to` the names of the two groups
 * each joins and the rest as `linkAt` gives it; `groups` says where each group stands in `text`, as `[start, end]`. `problem` is
 * what to say of the first thing holo, or Mermaid, does not read, or Mermaid reads as something else; the row is good only when it
 * is undefined.
 */
export function rowOf(text) {
  const groups = [];
  const links = [];
  let link;
  let problem;
  do {
    const group = groupAt(text, link?.end ?? 0, link?.sign);
    link = group.end < text.length ? linkAt(text, group.end) : undefined;
    problem = group.problem ?? (link && (problemOfNameBeforeLink(text, group) ?? problemOfNameAfterLink(text, link) ?? link.problem));
    groups.push(group);
    if (link !== undefined) links.push(link);
  } while (link !== undefined && problem === undefined);
  const steps = links.slice(0, groups.length - 1)
    .map(({ written, label, labelledTwice }, index) => ({ from: groups[index].names, to: groups[index + 1].names, written, label, labelledTwice }));
  return links.length === 0 ? undefined : { steps, groups: groups.map(({ start, end }) => [start, end]), problem };
}
