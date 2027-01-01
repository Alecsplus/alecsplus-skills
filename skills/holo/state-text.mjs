// The reader of a state diagram block of a holo text: from the lines of the block it gives its states, its start and its
// end as things and its transitions as arrows, in the form `readFlowchart` gives them (flowchart-text.mjs), and its
// problems; the drawer (state.mjs) is the flowchart's, which places and draws what it gives.
//
// What the part of Mermaid a holo draws of a state diagram can say (its source at the tag mermaid@12.4.1, the catalogue of
// .scratch/holo-mermaid/research/01-catalogo-mermaid.md), one statement per line, after `stateDiagram-v2` or `stateDiagram`:
//   s1                            a state, a card with its name
//   state "words" as s1           a state, a card with its words
//   s1 --> s2, s1 --> s2 : label  a transition, an arrow, with its label; each state it names is a card
//   [*] --> s1, s1 --> [*]        the start and the end: every [*] at the left of a transition is the one start, every [*]
//                                 at its right the one end, as Mermaid draws them in a diagram
// In the words of a state and in a label, a "\" before a sign of punctuation is read as that sign (markdown-words.mjs).
// A composite state, a fork, a join, a choice, a note, concurrent states, a direction, colours, a description under a state
// and every other line of the block are a problem with its line number in the file, so nothing is drawn by half; the forms
// refused by name are a row each of `REFUSED`, until a holo asks for one (Strategy pattern). So is a state named by a word
// Mermaid takes for its own (mermaid-words.mjs), words it shows other than as they are written (interpreted-words.mjs), a name
// shown as words too (markdown-words.mjs), and what it does not read, or reads as something else: empty words, and a ";", a
// "::" or a ":" at the end in a label.

import { LINKS } from './flowchart-links.mjs';
import { IN_QUOTES, problemInState, problemInTransitionLabel } from './interpreted-words.mjs';
import { problemInStateMarkdown, shownInState } from './markdown-words.mjs';
import { isTakenInState, takenInStateSaid } from './mermaid-words.mjs';
import { at } from './problem-at.mjs';

const NAME = '[A-Za-z0-9_]+';
const STARTS_OR_ENDS = '[*]';
// One side of a transition: a state or a [*].
const SIDE = `(${NAME}|\\[\\*\\])`;
const HEADER = /^stateDiagram(?:-v2)?$/;
const STATEMENTS = {
  state: new RegExp(`^(${NAME})$`),
  words: new RegExp(`^state\\s+"([^"]*)"\\s+as\\s+(${NAME})$`),
  transition: new RegExp(`^${SIDE}\\s*-->\\s*${SIDE}(?:\\s*:\\s*(\\S.*))?$`),
};
// The groups of a match in `STATEMENTS` that name a state, or a [*].
const NAMED = { state: [1], words: [2], transition: [1, 2] };
// What Mermaid draws of a state diagram and holo does not, by its form, with why, in the order they are tried: colours first,
// since `s1:::hot` is written as a description is.
const coloursSaid = () => 'holo does not colour states: it does not read classDef, class or :::';
const REFUSED = [
  [/:::|^classDef\s|^class\s/, coloursSaid],
  [new RegExp(`^(${NAME})\\s*:`), ([, name]) => (isTakenInState(name) ? takenInStateSaid(name)
    : `holo does not draw the description of a state: give the state its words with state "words" as ${name}`)],
  [/^direction\s/, () => 'holo draws a state diagram top to bottom: it does not read "direction"'],
  [/^state\s.*\{$|^\}$/, () => 'holo does not draw a composite state yet'],
  [new RegExp(`^state\\s+${NAME}\\s+<<(choice|fork|join)>>$`), ([, form]) => `holo does not draw a <<${form}>> yet`],
  [/^--$/, () => 'holo does not draw concurrent states ("--") yet'],
  [/^(?:end\s+)?note\b/, () => 'holo does not draw a note yet'],
];
// The place (interpreted-words.mjs) of the words of a state: a ":::" is refused in its whole line.
const WORDS_PLACE = { ...IN_QUOTES, problemThere: (words) => (words.includes(':::') ? coloursSaid() : undefined) };
// The names holo gives the start and the end, Mermaid's own: the things a --move names.
const ENDS = { start: 'root_start', end: 'root_end' };

/** What this reader reads, by the name of the construct, as the form of a line of it (the proof gives each an example). */
export const STATE_READS = {
  'statement header': HEADER,
  'statement state': STATEMENTS.state,
  'state with its words': STATEMENTS.words,
  'statement transition': STATEMENTS.transition,
  'transition with a label': new RegExp(`^${SIDE}\\s*-->\\s*${SIDE}\\s*:\\s*\\S`),
  'start [*]': /^\[\*\]\s*-->/,
  'end [*]': /-->\s*\[\*\](?:\s*:|$)/,
};


// A transition is drawn as a flowchart draws `-->`: its stroke and what stands at its two ends.
const TRANSITION = { stroke: LINKS['-->'].stroke, start: LINKS['-->'].start, end: LINKS['-->'].end };

/**
 * What a state diagram block says, from its `written` lines (`{ line, text }`: the line in the file and its trimmed words,
 * with no blank line and no comment), each name as `named` calls it: `{ things, arrows, direction, problems }`, as
 * `readFlowchart` gives them. A thing is `{ name, kind, text, parent, style }` in the order the block first names it: a
 * state is a `card` with its words, or its name when it has none; the start is a thing of kind `start` named `root_start`,
 * the end one of kind `end` named `root_end`, both with `[*]` for words; none stands in a fence and none has a style. An
 * arrow is `{ from, to, stroke, start, end, label }`, a transition drawn as a flowchart draws `-->`, in the order written.
 * `direction` is TB. A block with no state and no other problem is one itself. The block is drawn only when `problems` is
 * empty: each says the line to fix.
 */
export function readState(written, named = (name) => name) {
  const [opening, ...rest] = written;
  const problems = [];
  const problem = (line, words) => problems.push(at(line, words));
  if (!HEADER.test(opening.text)) problem(opening.line, `holo does not read "${opening.text}": the block opens with stateDiagram-v2 or stateDiagram alone`);
  const things = new Map();
  const words = new Map();
  const arrows = [];
  // The name of the thing `written` names on `line`, a state or a [*]; a [*] is the start or the end, as `ends` says, by the
  // side of the transition it stands on. The thing is added the first time it is named.
  const thingOf = (written, line, ends) => {
    const name = written === STARTS_OR_ENDS ? ENDS[ends] : written;
    const taken = Object.entries(ENDS).find(([, own]) => own === written);
    if (taken !== undefined) problem(line, `"${written}" is the name holo gives the ${taken[0]}, [*]: name the state otherwise`);
    if (!things.has(name)) things.set(name, { name, kind: written === STARTS_OR_ENDS ? ends : 'card', line });
    return name;
  };
  const READ = {
    state: ([, name], line) => thingOf(name, line),
    words: ([, text, name], line) => {
      thingOf(name, line);
      const before = words.get(name);
      const interpreted = problemInState(text, WORDS_PLACE);
      const shown = shownInState(text);
      if (before === undefined) words.set(name, { text: shown, line });
      if (text.trim() === '') problem(line, `Mermaid does not keep empty words for a state: give it words, or write ${name} alone`);
      else if (interpreted !== undefined) problem(line, interpreted);
      else if (before !== undefined && before.text !== shown) problem(line, `"${name}" is given its words again, differently from line ${before.line}: one name, one state`);
    },
    transition: ([, from, to, label], line) => {
      const arrow = { from: thingOf(from, line, 'start'), to: thingOf(to, line, 'end'), ...TRANSITION, label: label && shownInState(label) };
      const wrong = from === to && from !== STARTS_OR_ENDS ? `an arrow from "${from}" to itself cannot be drawn straight` : problemInTransitionLabel(label ?? '');
      if (wrong !== undefined) problem(line, wrong);
      else arrows.push(arrow);
    },
  };
  for (const { line, text } of rest) {
    const [refused, why] = REFUSED.find(([form]) => form.test(text)) ?? [];
    const [kind, match] = Object.entries(STATEMENTS).map(([name, form]) => [name, form.exec(text)]).find(([, found]) => found) ?? [];
    // Before the forms holo refuses: `note --> b` names a state, and writes no note.
    const taken = NAMED[kind]?.map((group) => match[group]).find(isTakenInState);
    if (taken !== undefined) problem(line, takenInStateSaid(taken));
    else if (refused !== undefined) problem(line, why(refused.exec(text)));
    else if (kind === undefined) problem(line, `holo does not read "${text}"`);
    else READ[kind](match, line);
  }
  // A state with no words shows its name, and Mermaid reads the words of a state as Markdown.
  for (const { name, line } of [...things.values()].filter(({ kind, name }) => kind === 'card' && !words.has(name))) {
    const interpreted = problemInStateMarkdown(name, (escaped) => `state "${escaped}" as ${name}`);
    if (interpreted !== undefined) problem(line, interpreted);
  }
  // Only with no other problem: a line already refused may be the state the block writes.
  if (things.size === 0 && problems.length === 0) problem(opening.line, 'the state diagram has no state: s1, or a transition [*] --> s1');
  return {
    things: [...things.values()].map(({ name, kind }) => ({
      name: named(name), kind, text: kind === 'card' ? words.get(name)?.text ?? name : STARTS_OR_ENDS, parent: null, style: {},
    })),
    arrows: arrows.map((arrow) => ({ ...arrow, from: named(arrow.from), to: named(arrow.to) })),
    direction: 'TB',
    problems,
  };
}
