// The forms a node of a flowchart block can take after its name, by the name Mermaid gives each (its source at the tag
// mermaid@12.4.1, the catalogue of .scratch/holo-mermaid/research/01-catalogo-mermaid.md), and what each makes of the thing:
//   name["words"] name[words]            a card; with only spaces for words, a segment (flowchart-text.mjs)
//   name{"words"}                        a card with the shape of a diamond: a choice
//   name[("words")]                      a database, a figure with its name under it
//   name@{ shape: <short name>, label: "words" }   the shape named: diam; the figure Mermaid gives that short name (figures.mjs); or
//                                        person and text, which make the thing a person and a note, as `:::persona` and `:::text` do
// A figure Mermaid has no shape for is a class of holo after the node, `name["words"]:::clock` (figures.mjs), as is one the text describes
// (described-figures.mjs).
// Nothing between the brackets, not even a space, is refused: Mermaid does not read it; nor does it read a class after `@{ … }`,
// a space between the name and a bracket, or some signs in words with no quotes (unquoted-words.mjs). In the label of `@{ … }` it
// shows the name in place of empty words, takes a `\` for the start of a code and reads Markdown (markdown-words.mjs): that is
// refused too. A node is read from left to right, its words up to the bracket that closes them (bracketed-words.mjs), and refused
// for the first thing that is not read.
// Every other form of Mermaid is refused with its name, so a block is never drawn by half. A form is a row of a table, not a
// branch: a new one is a row (Strategy pattern).
import { FIGURES, holoFigureNamed } from './figures.mjs';
import { problemOfFollowing, wordsBetween } from './bracketed-words.mjs';
import { IN_QUOTES, problemInNodeLabel } from './interpreted-words.mjs';
import { betweenQuotes } from './markdown-words.mjs';

const NAME = '[A-Za-z0-9_]+';
const escaped = (written) => written.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What the figure `figureName` makes of the thing written as it says. */
export const figureMade = (figureName) => ({ kind: 'figure', figureName });

/** What holo reads, by the short name of the shape in Mermaid: its aliases there, its brackets when it has them, and what it makes of the thing (`shape` of a card, or `kind`, a figure with the name of its row). */
export const NODE_SHAPES = {
  diam: { aliases: ['decision', 'diamond', 'question'], brackets: ['{', '}'], makes: { shape: 'diamond' } },
  ...Object.fromEntries(Object.entries(FIGURES).filter(([, { node }]) => node !== undefined)
    .map(([name, { node: { short, ...written } }]) => [short, { ...written, makes: figureMade(name) }])),
  person: { aliases: [], makes: { kind: 'person' } },
  text: { aliases: [], makes: { kind: 'text' } },
};

/** What each class of a figure makes of the thing, by the name of the class. */
export const FIGURE_CLASSES = Object.fromEntries(Object.entries(FIGURES).filter(([, { className }]) => className !== undefined)
  .map(([name, { className }]) => [className, figureMade(name)]));

// The forms of Mermaid written with brackets that holo does not read, by the short name of their shape.
const REFUSED_BRACKETS = {
  'dbl-circ': ['(((', ')))'], circle: ['((', '))'], stadium: ['([', '])'], rounded: ['(', ')'], hex: ['{{', '}}'], 'fr-rect': ['[[', ']]'],
  'lean-r': ['[/', '/]'], 'lean-l': ['[\\', '\\]'], 'trap-b': ['[/', '\\]'], 'trap-t': ['[\\', '/]'], odd: ['>', ']'],
};

// Every form with brackets, the longer opening first so `[(` is a cylinder and not a card whose words begin with `(`.
const BRACKETED = [
  { brackets: ['[', ']'], makes: {} },
  ...Object.values(NODE_SHAPES).filter(({ brackets }) => brackets).map(({ brackets, makes }) => ({ brackets, makes })),
  ...Object.entries(REFUSED_BRACKETS).map(([refused, brackets]) => ({ brackets, refused })),
].sort((one, other) => other.brackets[0].length - one.brackets[0].length);

const EXTENDED = /^@\{\s*shape:\s*([\w-]+)\s*,\s*label:\s*"([^"]*)"\s*\}(.*)$/;
// The class a node may have right after its form, and what follows it.
const CLASS_AND_FOLLOWING = new RegExp(`^(?::::(${NAME}))?\\s*(.*)$`);

/** What a line of a block with a node says it reads: the forms, in the words of the problem. */
const READ_SAID = `[ ], { }, [( )] and @{ shape: ${Object.keys(NODE_SHAPES).join(', ')}, label: "…" }`;

const FIGURES_SAID = Object.entries(FIGURES).map(([name, { className, node }]) => `${name} (${className === undefined ? `@{ shape: ${node.short} }` : `:::${className}`})`).join(', ');

/** What a refusal says of a figure `name` holo has not: those it has, each with how it is written, and the box that describes it, as `boxName`. */
const missingFigureSaid = (name, boxName = name) => `holo has no figure "${name}": it has ${FIGURES_SAID}; describe it in a box \`\`\`figure ${boxName}, outside the mermaid blocks`;

/** How the figure of the row `figureName` is written for the thing `name` with its `words`. */
function figureWritten(figureName, name, words) {
  const { className, node } = FIGURES[figureName];
  return className === undefined ? `${name}@{ shape: ${node.short}, label: ${betweenQuotes(words)} }` : `${name}[${betweenQuotes(words)}]:::${className}`;
}

/** What a refusal says of the class `className` given to the thing `name`, when holo reads it as no mark and no `classDef` makes it a colour. */
export function unknownClassSaid(className, name) {
  const figureName = holoFigureNamed(className);
  return figureName === undefined ? `${missingFigureSaid(className)}, or give it a classDef if it is a colour`
    : `holo writes the figure "${figureName}" as ${figureWritten(figureName, name, '…')}`;
}

/** What a refusal says of the shape `shape` of Mermaid, `declared` so for the thing `name` with its `words`: how to write the figure holo has of it, or how to describe one. */
function unreadShapeSaid(shape, name, words, declared) {
  const wordlessName = Object.keys(FIGURES).find((row) => FIGURES[row].wordless?.includes(shape));
  const figureName = wordlessName ?? holoFigureNamed(shape);
  const className = shape.replace(/-/g, '_');
  const why = wordlessName !== undefined ? `Mermaid draws it without its words, and holo has it as the figure "${wordlessName}": `
    : figureName !== undefined ? ''
      : `it reads ${READ_SAID}; ${missingFigureSaid(shape, className)}, and `;
  const written = figureName === undefined ? `${name}[${betweenQuotes(words)}]:::${className}` : figureWritten(figureName, name, words);
  return `holo does not read the shape "${shape}" in "${declared}": ${why}write ${written}`;
}

/** What Mermaid shows otherwise of the `label` a thing `name` has in `@{ … }`. */
const problemOfLabel = (label, name) => (label === '' ? `Mermaid writes "${name}", the name of the thing, in place of empty words: write its words, or label: " " for none`
  : label.includes('\\') ? 'Mermaid reads "\\" in the label of @{ … } as the start of a code: write <br> for a new line, or the words without it'
    : problemInNodeLabel(label));

/** What holo reads, by the name of each construct as its reader says it, as the form of a line that has it (the proof asks each an example). */
export const NODE_READS = Object.fromEntries(Object.entries(NODE_SHAPES).flatMap(([short, { brackets }]) => [
  ...(brackets ? [[`node ${short} ${brackets[0]} ${brackets[1]}`, new RegExp(`^${NAME}\\s*${escaped(brackets[0])}`)]] : []),
  [`node ${short} @{ shape: ${short} }`, new RegExp(`^${NAME}\\s*@\\{\\s*shape:\\s*${short}\\s*,`)],
]));

/**
 * What a written node says, from its `name` and the `line` that starts with it: `{ words, places, shape, kind, figureName }`, its words with
 * its tags as written, their places (interpreted-words.mjs), the `shape` of the card it makes, or the `kind` of thing it makes instead and, for a figure, the name of the figure, none
 * of them for a plain card; or `{ problem }`, what to say of the first thing in the line that holo does not read.
 */
export function nodeOf(name, line) {
  const behindName = line.slice(name.length);
  const written = behindName.trimStart();
  const bracketed = BRACKETED.map((row) => ({ ...row, inside: wordsBetween(row.brackets, written) })).find(({ inside }) => inside !== undefined);
  const [, shapeName, label, afterLabel] = EXTENDED.exec(written) ?? [];
  const named = Object.entries(NODE_SHAPES).find(([short, { aliases }]) => short === shapeName || aliases.includes(shapeName));
  const refusedName = bracketed?.refused ?? (shapeName !== undefined && named === undefined ? shapeName : undefined);
  const words = label ?? bracketed?.inside.words;
  const [, className, following] = CLASS_AND_FOLLOWING.exec(afterLabel ?? bracketed?.inside.after ?? '');
  const declared = line.slice(0, line.length - following.length).trimEnd();
  const aliased = named !== undefined && named[0] !== shapeName;
  // Before `@{` Mermaid reads a space.
  const spaced = /^\s+[^@\s]/.test(behindName);
  const problem = aliased ? `holo reads the shape "${shapeName}" as "${named[0]}": write @{ shape: ${named[0]}, label: "…" }`
    : refusedName !== undefined ? unreadShapeSaid(refusedName, name, words, declared)
      : bracketed === undefined && named === undefined ? `holo does not read "${line}"`
        : bracketed?.inside.words === '' ? `Mermaid does not read "${declared}", with nothing between its brackets: a segment, a card with no words, is written [" "]`
          // The words before the space: what the refusal of the space says to write is read.
          : (label === undefined ? bracketed.inside.problem : problemOfLabel(label, name))
            ?? (spaced ? `Mermaid does not read a space between a name and its bracket: write ${name}${written}`
              : named !== undefined && className !== undefined ? `Mermaid does not read a class after @{ … }, as in "${declared}": write "class ${name} ${className}" on its own line, outside every subgraph`
                : problemOfFollowing(following, declared));
  const places = bracketed?.inside.places ?? [{ ...IN_QUOTES, problemThere: (each) => problemOfLabel(each, name) }];
  return problem === undefined ? { words, places, ...(bracketed?.makes ?? named[1].makes) } : { problem };
}
