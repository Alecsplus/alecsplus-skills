// The forms a node of a flowchart block can take after its name, by the name Mermaid gives each (its source at the tag
// mermaid@12.4.1, the catalogue of .scratch/holo-mermaid/research/01-catalogo-mermaid.md), and what each makes of the thing:
//   name["words"] name[words]            a card; with only spaces for words, a segment (flowchart-text.mjs)
//   name{"words"}                        a card with the shape of a diamond: a choice
//   name[("words")]                      a database, a figure with its name under it
//   name@{ shape: <short name>, label: "words" }   the shape named: diam; the figure Mermaid gives that short name (figures.mjs); or
//                                        person and text, which make the thing a person and a note, as `:::persona` and `:::text` do
// A figure Mermaid has no shape for is a class of holo after the node, `name["words"]:::clock` (figures.mjs).
// Nothing between the brackets, not even a space, is refused: Mermaid does not read it; nor does it read a class after `@{ … }`.
// Every other form of Mermaid is refused with its name, so a block is never drawn by half. A form is a row of a table, not a
// branch: a new one is a row (Strategy pattern).
import { FIGURES } from './figures.mjs';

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
].sort((one, other) => other.brackets[0].length - one.brackets[0].length)
  .map((row) => ({ ...row, form: new RegExp(`^${escaped(row.brackets[0])}(?:"([^"]*)"|([^"]*))${escaped(row.brackets[1])}$`) }));

const EXTENDED = /^@\{\s*shape:\s*([\w-]+)\s*,\s*label:\s*"([^"]*)"\s*\}$/;

/** What a line of a block with a node says it reads: the forms, in the words of the problem. */
const READ_SAID = `[ ], { }, [( )] and @{ shape: ${Object.keys(NODE_SHAPES).join(', ')}, label: "…" }`;

/** What holo reads, by the name of each construct as its reader says it, as the form of a line that has it (the proof asks each an example). */
export const NODE_READS = Object.fromEntries(Object.entries(NODE_SHAPES).flatMap(([short, { brackets }]) => [
  ...(brackets ? [[`node ${short} ${brackets[0]} ${brackets[1]}`, new RegExp(`^${NAME}\\s*${escaped(brackets[0])}`)]] : []),
  [`node ${short} @{ shape: ${short} }`, new RegExp(`^${NAME}\\s*@\\{\\s*shape:\\s*${short}\\s*,`)],
]));

/**
 * What a written node says, from its `name`, its `tail` (what follows the name, but the class) and the `className` of its `:::`, if any:
 * `{ words, shape, kind, figureName }`, its words with its tags as written, the `shape` of the card it makes, or the `kind` of thing it makes
 * instead and, for a figure, the name of the figure, none of them for a plain card; or `{ problem }`, what to say of the `line` it is written in
 * when holo does not read it.
 */
export function nodeOf({ name, tail, className }, line) {
  const bracketed = BRACKETED.find(({ form }) => form.test(tail));
  const [, quoted, plain] = bracketed?.form.exec(tail) ?? [];
  const [, shapeName, label] = EXTENDED.exec(tail) ?? [];
  const named = Object.entries(NODE_SHAPES).find(([short, { aliases }]) => short === shapeName || aliases.includes(shapeName));
  const refusedName = bracketed?.refused ?? (shapeName !== undefined && named === undefined ? shapeName : undefined);
  const aliased = named !== undefined && named[0] !== shapeName;
  const problem = aliased ? `holo reads the shape "${shapeName}" as "${named[0]}": write @{ shape: ${named[0]}, label: "…" }`
    : refusedName !== undefined ? `holo does not read the shape "${refusedName}" in "${line}": it reads ${READ_SAID}`
      : bracketed === undefined && named === undefined ? `holo does not read "${line}"`
        : (quoted ?? plain) === '' ? `Mermaid does not read "${line}", with nothing between its brackets: a segment, a card with no words, is written [" "]`
          : named !== undefined && className !== undefined ? `Mermaid does not read a class after @{ … }, as in "${line}": write "class ${name} ${className}" on its own line, outside every subgraph`
            : undefined;
  return problem === undefined ? { words: label ?? quoted ?? plain, ...(bracketed?.makes ?? named[1].makes) } : { problem };
}
