// Where what holo reads of a holo text is, and what of it is drawn. It imports nothing, so that whoever only asks whether a
// drawing is still its text (`--check`, check.mjs) reads the text without loading what draws it; what the lines say, and
// what does not read in them, is `readHoloText` (holo-text.mjs).

/** The line that opens the box of a figure (described-figures.mjs), with what it gives for a name. */
export const FIGURE_OPENING = /^```figure(?:\s+(.*?))?\s*$/;

/** The lines of a holo text, each without what ends it, a line break as Windows writes it or as the rest does. */
export const linesOf = (markdown) => markdown.split(/\r?\n/);

/** The sentence and the sources the text says above its first block `first` (all of it, with no block). */
export function headOf(lines, first) {
  const above = first ? lines.slice(0, first.first) : lines;
  const says = above.map((line) => /^Says:\s*(.*)$/.exec(line)?.[1]).find((sentence) => sentence !== undefined);
  const sourcesAt = above.findIndex((line) => /^Sources:\s*$/.test(line));
  const listed = sourcesAt < 0 ? [] : above.slice(sourcesAt + 1).map((line) => /^- (.*)$/.exec(line)?.[1]);
  const end = listed.indexOf(undefined);
  return { says, sources: sourcesAt < 0 ? undefined : listed.slice(0, end < 0 ? listed.length : end) };
}

// What holo reads between ``` and ```, by the line that opens it.
const OPENINGS = { mermaid: /^```mermaid\s*$/, figure: FIGURE_OPENING };
const CLOSING = /^```\s*$/;
const ANY_FENCE = /^```/;

/**
 * Where what holo reads of `lines` is, `{ mermaid, figure }`, in the order of the text: for each the line that opens it, its first and last line
 * inside, counted from 0, and whether it closes. A figure holds strokes alone, so one that does not close ends where the next ``` opens; a
 * mermaid block that does not close goes to the end of the text.
 */
export function boxesOf(lines) {
  const boxes = { mermaid: [], figure: [] };
  let open;
  const end = (index, isClosed) => {
    boxes[open.kind].push({ opening: open.opening, first: open.opening + 1, last: index - 1, isClosed });
    open = undefined;
  };
  lines.forEach((line, index) => {
    const isClosing = CLOSING.test(line);
    if (open !== undefined && (isClosing || (open.kind === 'figure' && ANY_FENCE.test(line)))) end(index, isClosing);
    const kind = Object.keys(OPENINGS).find((each) => OPENINGS[each].test(line));
    if (open === undefined && kind !== undefined) open = { kind, opening: index };
  });
  if (open !== undefined) end(lines.length, false);
  return boxes;
}

/** Whether the box `box`, as `boxesOf` gives it, has its closing line. */
export const isClosed = (box) => box.isClosed;

/**
 * What of a holo text is drawn, as one string: its sentence, its sources, every mermaid block and every figure it describes
 * as written, so it changes with any character of them and with no word of the prose around them (the imprint `drawn`,
 * zone.mjs). A text that describes no figure has no word of figures in it, so the imprint of every holo drawn before there
 * were any is still its own. What does not read is said by `readHoloText`, not here.
 */
export function drawnPartOf(markdown) {
  const lines = linesOf(markdown);
  const { mermaid, figure } = boxesOf(lines);
  const blocks = mermaid.filter(isClosed);
  const { says, sources } = headOf(lines, blocks[0]);
  const written = (from, { last }) => lines.slice(from, last + 1).join('\n');
  const figures = figure.map((box) => written(box.opening, box));
  return JSON.stringify({ says, sources, blocks: blocks.map((block) => written(block.first, block)), ...(figures.length > 0 ? { figures } : {}) });
}
