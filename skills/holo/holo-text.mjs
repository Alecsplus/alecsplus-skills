// Reads a holo text, `<name>.holo.md`: markdown whose head says the drawing's sentence (`Says: …`) and its sources
// (`Sources:` and one `- …` line each), and whose ```mermaid blocks say what is drawn, one below the other on one page.
// A block may open with Mermaid's frontmatter, `---`, `title: …`, `---`: its title is the name of the block, which a page
// of more blocks needs, one for each, and a `subtitle: …` in it is the sentence written under that name. The words of the
// two may be quoted, and must be to hold ": ", as Mermaid asks. The type of a block is its first word after the frontmatter; the drawer of that
// type (drawers.mjs) reads the block. A ```figure box, outside the blocks, describes a figure they use (described-figures.mjs).
// The prose around them is for Claude and is not drawn. Every Mermaid comment (%%) is skipped. Every line a drawer does not
// read is a problem with its line number in the file, so nothing is drawn by half.

import { FIGURE_OPENING, describedSaid, readDescribedFigures, unusedProblems } from './described-figures.mjs';
import { drawerFor, drawnTypes } from './drawers.mjs';
import { at } from './problem-at.mjs';

const FENCE = '---';
/** The keys holo reads in a frontmatter, each the form of its line. */
const FRONTMATTER_KEYS = { title: /^title:\s*(.*)$/, subtitle: /^subtitle:\s*(.*)$/ };
/** Words in quotes, double or single, as the frontmatter takes them. */
const QUOTED = /^(["'])(.*)\1$/;
const COMMENT = /^%%/;

/** What holo reads in every block, whatever its type, by the name of the construct, as the form of a line of it. */
export const BLOCK_READS = { comment: COMMENT, 'frontmatter title': FRONTMATTER_KEYS.title, 'frontmatter subtitle': FRONTMATTER_KEYS.subtitle };

/** The sentence and the sources the text says above its first block `first` (all of it, with no block). */
function headOf(lines, first) {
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
function boxesOf(lines) {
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

const isClosed = (box) => box.isClosed;

/** What is wrong with where the `mermaid` blocks of a text are: each closes, and there is one at least. */
const blockProblems = (mermaid) => (mermaid.length === 0 ? ['no ```mermaid block: the drawing is written in one']
  : mermaid.filter((block) => !isClosed(block)).map(({ opening }) => at(opening + 1, 'the mermaid block has no closing ```')));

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
 * What the line `{ line, text }` of a frontmatter says, `{ key, words, problem }`: the key it gives (undefined when holo
 * does not read the line), its words without the quotes round them, and what is wrong with it, if anything.
 */
function frontmatterLine({ line, text }) {
  const key = Object.keys(FRONTMATTER_KEYS).find((each) => FRONTMATTER_KEYS[each].test(text));
  const value = key === undefined ? '' : FRONTMATTER_KEYS[key].exec(text)[1].trim();
  const quoted = QUOTED.exec(value)?.[2];
  const problem = key === undefined ? `holo does not read "${text}" in the frontmatter: it reads the ${Object.keys(FRONTMATTER_KEYS).join(' and the ')}`
    : quoted === undefined && value.includes(': ') ? `Mermaid refuses ": " in a ${key} with no quotes: write ${key}: "${value}"` : undefined;
  return { key, words: quoted ?? value, problem: problem && at(line, problem) };
}

/**
 * The frontmatter at the top of the `written` lines of a block, when they open with `---`: `{ title, subtitle, rest, problems }`,
 * the title and the subtitle it gives (each undefined with none), the lines after it (undefined when it does not close: none
 * is read), and the problems of its lines.
 */
function frontmatterOf(written) {
  const opens = written[0]?.text === FENCE;
  const closing = written.findIndex(({ text }, index) => index > 0 && text === FENCE);
  const closed = opens && closing > 0;
  const inside = closed ? written.slice(1, closing) : [];
  const said = inside.map(frontmatterLine);
  const wordsOf = (key) => said.find((each) => each.key === key && each.words !== '')?.words;
  return {
    title: wordsOf('title'),
    subtitle: wordsOf('subtitle'),
    rest: !opens ? written : closed ? written.slice(closing + 1) : undefined,
    problems: [
      ...(opens && !closed ? [at(written[0].line, 'the frontmatter has no closing "---"')] : []),
      ...said.flatMap(({ problem }) => problem ?? []),
    ],
  };
}

/**
 * What the `written` lines of a block after its frontmatter say, `{ type, diagram, problems }`: its type, its first word,
 * and what the drawer of that type reads, the names of its things as `named` calls them, with the figures `described` in the
 * text; a type holo does not draw is a problem, said on the line of the type or, in an empty block, on the line `opening`
 * that opens it.
 */
function diagramOf(written, opening, named, described) {
  const type = written[0]?.text.split(/\s+/)[0];
  const drawer = drawerFor(type);
  const types = drawnTypes.join(', ');
  const { problems, ...diagram } = drawer === undefined ? { problems: [] } : drawer.read(written, named, described);
  const typeProblem = type === undefined ? [at(opening, `the block is empty: holo draws ${types}`)]
    : drawer === undefined ? [at(written[0].line, `holo does not draw "${type}": it draws ${types}`)] : [];
  return { type, diagram, problems: [...typeProblem, ...problems] };
}

/** What a block says, by the drawer of its type, from its lines as they are written, with no blank line and no comment. */
function readBlock(lines, { opening, first, last }, count, described) {
  const written = lines.slice(first, last + 1).map((text, offset) => ({ line: first + offset + 1, text: text.trim() }))
    .filter(({ text }) => text !== '' && !COMMENT.test(text));
  const { title, subtitle, rest, problems: frontmatterProblems } = frontmatterOf(written);
  const { type, diagram, problems } = rest === undefined ? { problems: [] } : diagramOf(rest, opening + 1, namingOf(title, count), described);
  return { block: { title, subtitle, type, line: opening + 1, diagram }, problems: [...frontmatterProblems, ...problems] };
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
 * What a holo text says: `{ says, sources, blocks, saying, problems }`. A block is `{ title, subtitle, type, line, diagram }`, in the order
 * of the text: the title and the subtitle its frontmatter gives (each undefined with none), its type, the line of the text that opens it, and
 * what its drawer reads (for a flowchart, `{ things, arrows }`, as `readFlowchart` gives them), its names as `namingOf`
 * gives them. `saying` is the lines the command says of the text whenever it draws it. The text is drawn only when
 * `problems` is empty: each says the line to fix.
 */
export function readHoloText(markdown) {
  const lines = markdown.split('\n');
  const { mermaid, figure } = boxesOf(lines);
  const found = mermaid.filter(isClosed);
  const { says, sources } = headOf(lines, found[0]);
  const { figures, problems: figureProblems } = readDescribedFigures(lines, figure);
  const described = new Map(figures.map(({ name, strokes }) => [name, strokes]));
  const read = found.map((block) => readBlock(lines, block, found.length, described));
  const blocks = read.map(({ block }) => block);
  const problems = [...blockProblems(mermaid), ...figureProblems, ...read.flatMap((each) => each.problems), ...titleProblems(blocks)];
  // Only with no other problem: a line already refused may be the one that uses the figure.
  const unused = problems.length > 0 ? [] : unusedProblems(figures, blocks.flatMap(({ diagram }) => diagram.things ?? []));
  return { says, sources, blocks, saying: describedSaid(figures), problems: [...problems, ...unused] };
}

/**
 * What of a holo text is drawn, as one string: its sentence, its sources, every mermaid block and every figure it describes
 * as written, so it changes with any character of them and with no word of the prose around them (the imprint `drawn`,
 * zone.mjs). A text that describes no figure has no word of figures in it, so the imprint of every holo drawn before there
 * were any is still its own. What does not read is said by `readHoloText`, not here.
 */
export function drawnPartOf(markdown) {
  const lines = markdown.split('\n');
  const { mermaid, figure } = boxesOf(lines);
  const blocks = mermaid.filter(isClosed);
  const { says, sources } = headOf(lines, blocks[0]);
  const written = (from, { last }) => lines.slice(from, last + 1).join('\n');
  const figures = figure.map((box) => written(box.opening, box));
  return JSON.stringify({ says, sources, blocks: blocks.map((block) => written(block.first, block)), ...(figures.length > 0 ? { figures } : {}) });
}
