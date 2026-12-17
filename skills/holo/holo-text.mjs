// Reads a holo text, `<name>.holo.md`: markdown whose head says the drawing's sentence (`Says: …`) and its sources
// (`Sources:` and one `- …` line each), and whose one ```mermaid block says what is drawn. The type of the block is its
// first word; the drawer of that type (drawers.mjs) reads the block. The prose around the block is for Claude and is
// not drawn. Every Mermaid comment (%%) is skipped. Every line a drawer does not read is a problem with its line
// number in the file, so nothing is drawn by half.

import { drawerFor } from './drawers.mjs';
import { at } from './problem-at.mjs';

/** The sentence and the sources the text says above its first block `first` (all of it, with no block). */
function headOf(lines, first) {
  const above = first ? lines.slice(0, first.first) : lines;
  const says = above.map((line) => /^Says:\s*(.*)$/.exec(line)?.[1]).find((sentence) => sentence !== undefined);
  const sourcesAt = above.findIndex((line) => /^Sources:\s*$/.test(line));
  const listed = sourcesAt < 0 ? [] : above.slice(sourcesAt + 1).map((line) => /^- (.*)$/.exec(line)?.[1]);
  const end = listed.indexOf(undefined);
  return { says, sources: sourcesAt < 0 ? undefined : listed.slice(0, end < 0 ? listed.length : end) };
}

/** Where the mermaid blocks are: the line that opens each, and its first and last line inside, counted from 0. */
function blocksOf(lines, problems) {
  const blocks = [];
  let open;
  lines.forEach((line, index) => {
    if (open === undefined && /^```mermaid\s*$/.test(line)) open = index;
    else if (open !== undefined && /^```\s*$/.test(line)) {
      blocks.push({ opening: open, first: open + 1, last: index - 1 });
      open = undefined;
    }
  });
  if (open !== undefined) problems.push(at(open + 1, 'the mermaid block has no closing ```'));
  if (blocks.length === 0 && open === undefined) problems.push('no ```mermaid block: the drawing is written in one');
  blocks.slice(1).forEach(({ opening }) => problems.push(at(opening + 1, 'a second mermaid block: one text draws one holo, a second idea is a second text (ONE_HOLO)')));
  return blocks;
}


/** What a block says, by the drawer of its type, from its lines as they are written, with no blank line and no comment. */
function readBlock(lines, { opening, first, last }) {
  const written = lines.slice(first, last + 1).map((text, offset) => ({ line: first + offset + 1, text: text.trim() }))
    .filter(({ text }) => text !== '' && !text.startsWith('%%'));
  const type = written[0]?.text.split(/\s+/)[0];
  const { problems, ...diagram } = drawerFor(type).read(written);
  return { block: { type, line: opening + 1, diagram }, problems };
}

/**
 * What a holo text says: `{ says, sources, blocks, problems }`. A block is `{ type, line, diagram }`: its type, the line of the
 * text that opens it, and what its drawer reads (for a flowchart, `{ things, arrows }`, as `readFlowchart` gives them).
 * The text is drawn only when `problems` is empty: each says the line to fix.
 */
export function readHoloText(markdown) {
  const lines = markdown.split('\n');
  const problems = [];
  const [first] = blocksOf(lines, problems);
  const { says, sources } = headOf(lines, first);
  const { block, problems: blockProblems } = first ? readBlock(lines, first) : { block: undefined, problems: [] };
  return { says, sources, blocks: block ? [block] : [], problems: [...problems, ...blockProblems] };
}

/**
 * What of a holo text is drawn, as one string: its sentence, its sources and every mermaid block as written, so it
 * changes with any character of them and with no word of the prose around them (the imprint `drawn`, zone.mjs). What
 * does not read is said by `readHoloText`, not here.
 */
export function drawnPartOf(markdown) {
  const lines = markdown.split('\n');
  const blocks = blocksOf(lines, []);
  const { says, sources } = headOf(lines, blocks[0]);
  return JSON.stringify({ says, sources, blocks: blocks.map(({ first, last }) => lines.slice(first, last + 1).join('\n')) });
}
