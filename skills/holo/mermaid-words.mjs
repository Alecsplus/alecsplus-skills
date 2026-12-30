// The words Mermaid takes for its own where a flowchart writes a name, and where it takes each: a block that has one there is
// not read, or loses part of what it says (tried on Mermaid 11.17.2, 12.2.0 and 12.4.1; the names of every object on 12.4.1).

// The form of a name that is one of `words`, also with digits before it, which do not hide it from Mermaid (`1end`).
const behindDigits = (words) => new RegExp(`^\\d*(?:${words})$`);

// Each row: the form of its words and, from what the block writes `after` the name and whether the name opens a subgraph,
// whether Mermaid takes it there.
const FLOWCHART_WORDS = [
  // What opens a subgraph is read as words, so these are read as a name there.
  [behindDigits('graph|flowchart|subgraph|style|linkStyle|classDef|class'), (after, namesSubgraph) => !namesSubgraph],
  // A subgraph can take it only with its words in brackets.
  [behindDigits('end'), (after, namesSubgraph) => !(namesSubgraph && /^\s*\[/.test(after))],
  [behindDigits('interpolate|_self|_blank|_parent|_top'), () => true],
  [behindDigits('click|href|call'), (after) => /^(\s|$)/.test(after)],
  [behindDigits('default'), (after, namesSubgraph) => namesSubgraph],
  [behindDigits('accDescr'), (after) => /^\s*\{/.test(after)],
  // Read together with the direction that follows, on this line or on the next: the things on both are lost.
  [behindDigits('.*direction'), (after) => /^\s+(TB|BT|LR|RL)/.test(after)],
  // What every JavaScript object has already, Mermaid's own too: a block with a subgraph named so is read and not drawn.
  [new RegExp(`^(?:${Object.getOwnPropertyNames(Object.prototype).join('|')})$`), (after, namesSubgraph) => namesSubgraph],
];

/** Whether Mermaid takes `name` for a word of its own in a flowchart, written with `after` behind it; `namesSubgraph` when it opens a subgraph. */
export const isTakenInFlowchart = (name, after, namesSubgraph = false) => FLOWCHART_WORDS.some(([form, takes]) => form.test(name) && takes(after, namesSubgraph));

/**
 * Whether Mermaid can take `name` for a word of its own as the name of a class, before any use of it is known: a use has
 * at worst a space behind it and a line that starts with a direction.
 */
export const isTakenAsClassName = (name) => isTakenInFlowchart(name, ' TB');

/** What a refusal says of a `name` Mermaid takes where a line of a block writes it. */
export const takenSaid = (name) => `Mermaid reads "${name}" here as a word of its own, and would not read the block as written: give it another name`;

/** What a refusal says of a `name` Mermaid can take as a class, where the figure of that name is described. */
export const takenAsClassNameSaid = (name) => `Mermaid reads "${name}" as a word of its own, and would not read the block that uses it: give the figure another name`;
