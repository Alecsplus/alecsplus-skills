// The words Mermaid takes for its own where a flowchart writes a name, and where it takes each: a block that has one there is
// not read, or loses part of what it says (tried on Mermaid 11.17.2, 12.2.0 and 12.4.1). Digits before a word do not hide it (`1end`).

// Each row: its words and, from what the block writes `after` the name and whether the name opens a subgraph, whether Mermaid
// takes it there.
const MERMAID_WORDS = [
  // What opens a subgraph is read as words, so these are read as a name there.
  ['graph|flowchart|subgraph|style|linkStyle|classDef|class', (after, namesSubgraph) => !namesSubgraph],
  // A subgraph can take it only with its words in brackets.
  ['end', (after, namesSubgraph) => !(namesSubgraph && /^\s*\[/.test(after))],
  ['interpolate|_self|_blank|_parent|_top', () => true],
  ['click|href|call', (after) => /^(\s|$)/.test(after)],
  ['default', (after, namesSubgraph) => namesSubgraph],
  ['accDescr', (after) => /^\s*\{/.test(after)],
  // Read together with the direction that follows, on this line or on the next: the things on both are lost.
  ['.*direction', (after) => /^\s+(TB|BT|LR|RL)/.test(after)],
].map(([words, takes]) => ({ form: new RegExp(`^\\d*(?:${words})$`), takes }));

/** Whether Mermaid takes `name` for a word of its own, written with `after` behind it; `namesSubgraph` when it opens a subgraph. */
export const isTakenByMermaid = (name, after, namesSubgraph = false) => MERMAID_WORDS.some(({ form, takes }) => form.test(name) && takes(after, namesSubgraph));

/**
 * Whether Mermaid can take `name` for a word of its own as the name of a class, before any use of it is known: a use has
 * at worst a space behind it and a line that starts with a direction.
 */
export const isTakenAsClassName = (name) => isTakenByMermaid(name, ' TB');

/** What a refusal says of a `name` Mermaid takes where a line of a block writes it. */
export const takenSaid = (name) => `Mermaid reads "${name}" here as a word of its own, and would not read the block as written: give it another name`;

/** What a refusal says of a `name` Mermaid can take as a class, where the figure of that name is described. */
export const takenAsClassNameSaid = (name) => `Mermaid reads "${name}" as a word of its own, and would not read the block that uses it: give the figure another name`;
