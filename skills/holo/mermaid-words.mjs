// The words Mermaid takes for its own where a block writes a name, a table for each type of block, and what a refusal says
// of one: a block that has one there is not read, or loses part of what it says (the flowchart's tried on Mermaid 11.17.2,
// 12.2.0 and 12.4.1; the names of every object, the sequence's, the state diagram's, the chart's and the timeline's on 12.4.1).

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

// Each row: the form of its words, in any case, and, from whether a message or a note has `reached` the name and whether it
// speaks `apart` from its arrow, with a space between them, whether Mermaid takes it there.
const SEQUENCE_WORDS = [
  // Mermaid reads a bare `participant end`, and then no message or note that names it: refused where it is declared too.
  [/^(?:loop|alt|else|opt|par|par_over|and|critical|option|break|rect|box|end|note|over|create|destroy|activate|deactivate|participant|actor|autonumber|off|sequenceDiagram)$/i, () => true],
  // Before the ":" of the words of a message or of a note, or before a space, Mermaid reads a title or a description from there on.
  [/^title$/i, ({ reached, apart }) => reached || apart],
  [/^(?:accTitle|accDescr)$/i, ({ reached }) => reached],
];

/** Whether Mermaid takes `name` for a word of its own in a sequence; `reached` when a message or a note names it, `apart` when it speaks with a space before its arrow. */
export const isTakenInSequence = (name, { reached = false, apart = false } = {}) => SEQUENCE_WORDS.some(([form, takes]) => form.test(name) && takes({ reached, apart }));

// Not "end": a state diagram reads it as a name.
const STATE_WORDS = /^(?:style|click|href|default|class|classDef|state|scale|note|stateDiagram)$/i;

/** Whether Mermaid takes `name` for a word of its own as the name of a state. */
export const isTakenInState = (name) => STATE_WORDS.test(name);

// Mermaid finds them where a run of letters starts, also behind a digit or a sign; the first ones only as a whole word.
const CHART_WORDS = /(?<![A-Za-z])(?:(?:title|bar|line|[xy]-axis|xychart)\b|vertical|horizontal)/i;

/** Whether Mermaid finds a word of its own in `category`, a category of a chart written without quotes. */
export const isTakenInChart = (category) => CHART_WORDS.test(category);

/** Whether Mermaid takes the start of `moment`, the words of a moment of a timeline, for a word of its own. */
export const isTakenInTimeline = (moment) => /^timeline\b/i.test(moment);

/** What a refusal says of a `moment` Mermaid takes in a timeline. */
export const takenInTimelineSaid = (moment) => `Mermaid reads "timeline" at the start of a moment as a word of its own, and would not read the block as written: write a word before it, "the ${moment}"`;

/** What a refusal says of a `name` Mermaid takes where a line of a block writes it. */
export const takenSaid = (name) => `Mermaid reads "${name}" here as a word of its own, and would not read the block as written: give it another name`;

/** What a refusal says of a `name` Mermaid takes in a sequence, and in a state diagram: also how the word stays on the page. */
export const takenInSequenceSaid = (name) => `${takenSaid(name)}, and keep the word with participant e as ${name}`;
export const takenInStateSaid = (name) => `${takenSaid(name)}, and keep the word with state "${name}" as n`;

/** What a refusal says of a `name` Mermaid can take as a class, where the figure of that name is described. */
export const takenAsClassNameSaid = (name) => `Mermaid reads "${name}" as a word of its own, and would not read the block that uses it: give the figure another name`;
