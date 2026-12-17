// Reads a holo text, `<name>.holo.md`: markdown whose head says the drawing's sentence (`Says: …`) and its sources
// (`Sources:` and one `- …` line each), and whose ```mermaid blocks say what is drawn, one below the other on one page.
// A block may open with Mermaid's frontmatter, `---`, `title: …`, `---`: its title is the name of the block, which a page
// of more blocks needs, one for each. The type of a block is its first word after the frontmatter; the drawer of that
// type (drawers.mjs) reads the block. The prose around the blocks is for Claude and is not drawn. Every Mermaid comment
// (%%) is skipped. Every line a drawer does not read is a problem with its line number in the file, so nothing is
// drawn by half.

import { drawerFor, drawnTypes } from './drawers.mjs';
import { at } from './problem-at.mjs';

const FENCE = '---';
const TITLE = /^title:\s*(.*)$/;
const COMMENT = /^%%/;

/** What holo reads in every block, whatever its type, by the name of the construct, as the form of a line of it. */
export const BLOCK_READS = { comment: COMMENT, 'frontmatter title': TITLE };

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
  return blocks;
}

/**
 * How the things of a block titled `title` are named on a page of `count` blocks: as the block writes them with one
 * block, `<title>.<name>` with more, so that no name says two things (UNIVOCO_globale).
 */
export const namingOf = (title, count) => (count > 1 ? (name) => titledName(title, name) : (name) => name);

const TITLE_SEPARATOR = '.';

/** The name of the thing `name` of the block titled `title` on a page of more blocks. */
const titledName = (title, name) => `${title}${TITLE_SEPARATOR}${name}`;

/**
 * How a block titled `title`, on a page of `count` blocks, names now a name its lines of the drawing before say, saved on
 * a page of one block (the name alone) or of more (`<title>.<name>`, as `namingOf` gives it): one of its own as
 * `namingOf` names it now, a whole one of another block as it is, since that block's thing keeps its name. A name of a
 * thing holds no dot, so a name alone is never taken for a whole one.
 */
export const savedNamingOf = (title, count) => {
  const named = namingOf(title, count);
  const ofTitle = titledName(title, '');
  return (name) => {
    const inBlock = title !== undefined && name.startsWith(ofTitle) ? name.slice(ofTitle.length) : name;
    const ofAnotherBlock = inBlock.includes(TITLE_SEPARATOR);
    return ofAnotherBlock ? inBlock : named(inBlock);
  };
};

/**
 * The frontmatter at the top of the `written` lines of a block, when they open with `---`: `{ title, rest, problems }`,
 * the title it gives (undefined with none), the lines after it (undefined when it does not close: none is read), and
 * the problems of what holo does not read in it.
 */
function frontmatterOf(written) {
  const opens = written[0]?.text === FENCE;
  const closing = written.findIndex(({ text }, index) => index > 0 && text === FENCE);
  const closed = opens && closing > 0;
  const inside = closed ? written.slice(1, closing) : [];
  const titles = inside.map(({ text }) => TITLE.exec(text)?.[1].trim());
  return {
    title: titles.find((title) => title !== undefined && title !== ''),
    rest: !opens ? written : closed ? written.slice(closing + 1) : undefined,
    problems: [
      ...(opens && !closed ? [at(written[0].line, 'the frontmatter has no closing "---"')] : []),
      ...inside.filter((_, index) => titles[index] === undefined).map(({ line, text }) => at(line, `holo does not read "${text}" in the frontmatter: it reads the title`)),
    ],
  };
}

/**
 * What the `written` lines of a block after its frontmatter say, `{ type, diagram, problems }`: its type, its first word,
 * and what the drawer of that type reads, the names of its things as `named` calls them; a type holo does not draw is a
 * problem, said on the line of the type or, in an empty block, on the line `opening` that opens it.
 */
function diagramOf(written, opening, named) {
  const type = written[0]?.text.split(/\s+/)[0];
  const drawer = drawerFor(type);
  const types = drawnTypes.join(', ');
  const { problems, ...diagram } = drawer === undefined ? { problems: [] } : drawer.read(written, named);
  const typeProblem = type === undefined ? [at(opening, `the block is empty: holo draws ${types}`)]
    : drawer === undefined ? [at(written[0].line, `holo does not draw "${type}": it draws ${types}`)] : [];
  return { type, diagram, problems: [...typeProblem, ...problems] };
}

/** What a block says, by the drawer of its type, from its lines as they are written, with no blank line and no comment. */
function readBlock(lines, { opening, first, last }, count) {
  const written = lines.slice(first, last + 1).map((text, offset) => ({ line: first + offset + 1, text: text.trim() }))
    .filter(({ text }) => text !== '' && !COMMENT.test(text));
  const { title, rest, problems: frontmatterProblems } = frontmatterOf(written);
  const { type, diagram, problems } = rest === undefined ? { problems: [] } : diagramOf(rest, opening + 1, namingOf(title, count));
  return { block: { title, type, line: opening + 1, diagram }, problems: [...frontmatterProblems, ...problems] };
}

/** The problems of the titles of `blocks` on a page of more than one: each needs its own, said on the line of the block. */
function titleProblems(blocks) {
  const titled = blocks.length > 1;
  return blocks.flatMap(({ title, line }, index) => {
    const first = blocks.findIndex((other) => other.title === title);
    return !titled ? []
      : title === undefined ? [at(line, 'a page of more blocks names each by its title, in a frontmatter that opens the block: ---, title: …, ---')]
        : first < index ? [at(line, `"${title}" is also the title of the block at line ${blocks[first].line}: one title, one block`)] : [];
  });
}

/**
 * What a holo text says: `{ says, sources, blocks, problems }`. A block is `{ title, type, line, diagram }`, in the order
 * of the text: the title its frontmatter gives (undefined with none), its type, the line of the text that opens it, and
 * what its drawer reads (for a flowchart, `{ things, arrows }`, as `readFlowchart` gives them), its names as `namingOf`
 * gives them. The text is drawn only when `problems` is empty: each says the line to fix.
 */
export function readHoloText(markdown) {
  const lines = markdown.split('\n');
  const problems = [];
  const found = blocksOf(lines, problems);
  const { says, sources } = headOf(lines, found[0]);
  const read = found.map((block) => readBlock(lines, block, found.length));
  const blocks = read.map(({ block }) => block);
  return { says, sources, blocks, problems: [...problems, ...read.flatMap((each) => each.problems), ...titleProblems(blocks)] };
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
