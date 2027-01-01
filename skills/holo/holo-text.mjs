// Reads a holo text, `<name>.holo.md`: markdown whose head says the drawing's sentence (`Says: …`) and its sources
// (`Sources:` and one `- …` line each), and whose ```mermaid blocks say what is drawn, one below the other on one page.
// A block may open with Mermaid's frontmatter, `---`, `title: …`, `---`: its title is the name of the block, which a page
// of more blocks needs, one for each, and a `subtitle: …` in it is the sentence written under that name. The words of the
// two may be quoted, and must be to hold ": ", as Mermaid asks. The type of a block is its first word after the frontmatter; the drawer of that
// type (drawers.mjs) reads the block. A ```figure box, outside the blocks, describes a figure they use (described-figures.mjs).
// The prose around them is for Claude and is not drawn. Every Mermaid comment (%%) is skipped. Every line a drawer does not
// read is a problem with its line number in the file, so nothing is drawn by half.

import { describedSaid, readDescribedFigures, unusedProblems } from './described-figures.mjs';
import { drawerFor, drawnTypes } from './drawers.mjs';
import { boxesOf, headOf, isClosed, linesOf } from './drawn-part.mjs';
import { problemInLine } from './interpreted-words.mjs';
import { at } from './problem-at.mjs';

const FENCE = '---';
/** The keys holo reads in a frontmatter, each the form of its line. */
const FRONTMATTER_KEYS = { title: /^title:\s*(.*)$/, subtitle: /^subtitle:\s*(.*)$/ };
/** Words in quotes, double or single, as the frontmatter takes them. */
const QUOTED = /^(["'])(.*)\1$/;
const COMMENT = /^%%/;

/** What holo reads in every block, whatever its type, by the name of the construct, as the form of a line of it. */
export const BLOCK_READS = { comment: COMMENT, 'frontmatter title': FRONTMATTER_KEYS.title, 'frontmatter subtitle': FRONTMATTER_KEYS.subtitle };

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

/** The problems of the `written` lines of a block as Mermaid looks at them before it reads the block, whatever its type. */
const lineProblems = (written) => written.map(({ line, text }) => ({ line, said: problemInLine(text) }))
  .filter(({ said }) => said !== undefined).map(({ line, said }) => at(line, said));

/**
 * What the `written` lines of a block after its frontmatter say, `{ type, diagram, problems, saying }`: its type, its first word,
 * and what the drawer of that type reads, the names of its things as `named` calls them, with the figures `described` in the
 * text; a type holo does not draw is a problem, said on the line of the type or, in an empty block, on the line `opening`
 * that opens it. A block its drawer reads whole is then looked at line by line (`lineProblems`).
 */
function diagramOf(written, opening, named, described) {
  const type = written[0]?.text.split(/\s+/)[0];
  const drawer = drawerFor(type);
  const types = drawnTypes.join(', ');
  const { problems, saying = [], ...diagram } = drawer === undefined ? { problems: [] } : drawer.read(written, named, described);
  const typeProblem = type === undefined ? [at(opening, `the block is empty: holo draws ${types}`)]
    : drawer === undefined ? [at(written[0].line, `holo does not draw "${type}": it draws ${types}`)] : [];
  const refused = [...typeProblem, ...problems];
  // Only with no other problem: the ";" of a line already refused may be in none of its words, as in `style a fill:#f00;`.
  return { type, diagram, problems: refused.length > 0 ? refused : lineProblems(written), saying };
}

/** What a block says, by the drawer of its type, from its lines as they are written, with no blank line and no comment. */
function readBlock(lines, { opening, first, last }, count, described) {
  const written = lines.slice(first, last + 1).map((text, offset) => ({ line: first + offset + 1, text: text.trim() }))
    .filter(({ text }) => text !== '' && !COMMENT.test(text));
  const { title, subtitle, rest, problems: frontmatterProblems } = frontmatterOf(written);
  const { type, diagram, problems, saying } = rest === undefined ? { problems: [], saying: [] } : diagramOf(rest, opening + 1, namingOf(title, count), described);
  return { block: { title, subtitle, type, line: opening + 1, diagram }, problems: [...frontmatterProblems, ...problems], saying };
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
  const lines = linesOf(markdown);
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
  const saying = [...describedSaid(figures), ...new Set(read.flatMap((each) => each.saying))];
  return { says, sources, blocks, saying, problems: [...problems, ...unused] };
}
