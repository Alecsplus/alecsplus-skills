// The reader of a sequenceDiagram block of a holo text: from the lines of the block it gives its participants, in the
// order they first appear, and its messages and notes in the order written, and its problems; the drawer (sequence.mjs)
// places and draws what it gives.
//
// A sequence is the participants side by side with a lifeline each, and the messages one under the other. Every other line
// of the block is a problem with its line number in the file, so nothing is drawn by half.
//
// What the block can say, one statement per line:
//   participant A [as words]   a participant, a card; actor A [as words], one drawn as a person; both with the words it shows
//   A->>B: words               a message from A to B: ->> a line, -->> a dotted line (a reply), -) a line with an open head
//   Note right of A: words    a note beside the lifeline of A, Note left of A: words, Note over A: words, Note over A,B: words
//   autonumber                 numbers the messages that come after it, from 1
// A participant a message or a note names and no line declares comes in as Mermaid does: where it first appears.
// The groups of messages (loop, alt, opt, par, critical, break, rect, box), activation, the creation or end of a participant
// and every other arrow are refused, each with the line and why, until a holo of ours asks for one. So is a name Mermaid
// takes for a word of its own (mermaid-words.mjs).

import { problemInSequence } from './interpreted-words.mjs';
import { isTakenInSequence, takenInSequenceSaid } from './mermaid-words.mjs';
import { at } from './problem-at.mjs';

const NAME = '[A-Za-z0-9_]+';
const HEADER = /^sequenceDiagram$/;
const ARROWS = ['->>', '-->>', '-)'];
const ANY_ARROW = '<<-->>|<<->>|-->>|->>|--x|-x|--\\)|-\\)|-->|->';

const ACTIVATION = 'activation (activate, deactivate, + and - before a name) is not drawn';
const REFUSED_WORDS = [
  [/^(loop|alt|else|opt|par|and|critical|option|break|rect|box|end)(?=\s|$)/, 'groups of messages (loop, alt, opt, par, critical, break, rect, box) are not drawn: write the messages one after the other'],
  [/^(activate|deactivate)(?=\s|$)/, ACTIVATION],
  [/^(create|destroy)(?=\s|$)/, 'a participant created or destroyed along the way is not drawn: declare it at the top'],
];
const STATEMENTS = {
  participant: new RegExp(`^(participant|actor)\\s+(${NAME})(?:\\s+as\\s+(.+))?$`),
  sidedNote: new RegExp(`^Note\\s+(right of|left of)\\s+(${NAME})\\s*:\\s*(.*)$`),
  overNote: new RegExp(`^Note\\s+(over)\\s+(${NAME})(?:\\s*,\\s*(${NAME}))?\\s*:\\s*(.*)$`),
  autonumber: /^autonumber$/,
  message: new RegExp(`^(${NAME})\\s*(${ANY_ARROW})\\s*([+-]?)(${NAME})\\s*:\\s*(.*)$`),
};
// The names a statement writes, from its match in `STATEMENTS`, each with whether a message or a note has `reached` it, and
// whether it speaks `apart` from its arrow.
const NAMES = {
  participant: ([, , name]) => [{ name }],
  message: ([line, from, , , to]) => [{ name: from, apart: /^\w+\s/.test(line) }, { name: to, reached: true }],
  sidedNote: ([, , name]) => [{ name, reached: true }],
  overNote: ([, , first, second]) => [first, second].filter((name) => name !== undefined).map((name) => ({ name, reached: true })),
};

/** What this reader reads, by the name of the construct, as the form of a line of it (the proof gives each an example). */
export const SEQUENCE_READS = {
  'statement header': HEADER,
  'statement participant': /^participant\s/,
  'statement actor': /^actor\s/,
  'participant alias': /^(participant|actor)\s+\S+\s+as\s/,
  'participant named by a message': new RegExp(`^${NAME}\\s*->>`),
  'message ->>': new RegExp(`^${NAME}\\s*->>`),
  'message -->>': new RegExp(`^${NAME}\\s*-->>`),
  'message -)': new RegExp(`^${NAME}\\s*-\\)`),
  'note right of': /^Note\s+right of\s/,
  'note left of': /^Note\s+left of\s/,
  'note over one': new RegExp(`^Note\\s+over\\s+${NAME}\\s*:`),
  'note over two': new RegExp(`^Note\\s+over\\s+${NAME}\\s*,`),
  'statement autonumber': STATEMENTS.autonumber,
};

// The words of a statement end at ";" and "#" in Mermaid, and holo reads no tag in them.
const FORBIDDEN_IN_WORDS = /[;#<]/;
const HOLDS_NO = 'a text holds no ";", "#" or "<": Mermaid ends a statement at ";" and "#", and holo reads no tag';
const forbiddenWordsProblem = (words) => (FORBIDDEN_IN_WORDS.test(words) ? HOLDS_NO : undefined);

/** The problem of the words `words` a participant shows, or a statement has: none for words that are read. */
const shownWordsProblem = (words) => forbiddenWordsProblem(words) ?? problemInSequence(words);
/** The problem of the words `words` of a statement: none for words that are read. */
const wordsProblem = (words) => (words === '' ? 'a message needs its words' : shownWordsProblem(words));
/** The words of a note, and their problem. */
const noteWordsProblem = (words) => (words === '' ? 'a note needs its words' : wordsProblem(words));

/** What the problem of a message line `match` is, from the match of `STATEMENTS.message`: undefined for one that is read. */
function messageProblem([, from, arrow, sign, to, words]) {
  return !ARROWS.includes(arrow) ? `the arrow ${arrow} is not drawn: a message is written ->>, -->> or -)`
    : sign !== '' ? ACTIVATION
      : from === to ? 'a message from a participant to itself is not drawn'
        : wordsProblem(words);
}

/**
 * What a sequence block says, from its `written` lines (`{ line, text }`: the line in the file and its trimmed words, with no
 * blank line and no comment), each name as `named` gives it: `{ participants, events, problems }`. A participant is
 * `{ name, text, human }`, in the order it first appears; an event is a message `{ kind: 'message', from, to, arrow, text, number }`
 * (a `number` from 1 for the messages after `autonumber`, none before it) or a note `{ kind: 'note', place, names, text }`,
 * `place` being 'right of', 'left of' or 'over'. The block is drawn only when `problems` is empty: each says the line to fix.
 */
export function readSequence(written, named) {
  const [opening, ...rest] = written;
  const problems = HEADER.test(opening.text) ? [] : [at(opening.line, `holo does not read "${opening.text}": the block opens with sequenceDiagram alone`)];
  const declared = new Map();
  const order = [];
  const events = [];
  let autonumberAt;
  const appear = (id) => {
    if (!order.includes(id)) order.push(id);
    return named(id);
  };
  for (const { line, text } of rest) {
    const [kind, match] = Object.entries(STATEMENTS).map(([name, form]) => [name, form.exec(text)]).find(([, found]) => found) ?? [];
    const refusedWords = REFUSED_WORDS.find(([form]) => form.test(text));
    const taken = NAMES[kind]?.(match).find(({ name, ...place }) => isTakenInSequence(name, place));
    let problem;
    if (taken !== undefined) {
      problem = takenInSequenceSaid(taken.name);
    } else if (kind === 'participant') {
      const [, word, id, alias] = match;
      problem = (alias !== undefined ? shownWordsProblem(alias) : undefined)
        ?? (declared.has(id) ? `"${id}" is declared twice: the first is on line ${declared.get(id).line}` : undefined);
      if (problem === undefined) {
        appear(id);
        declared.set(id, { line, text: alias ?? id, human: word === 'actor' });
      }
    } else if (kind === 'message') {
      problem = messageProblem(match);
      if (problem === undefined) {
        const number = autonumberAt === undefined ? undefined : events.filter((event) => event.number !== undefined).length + 1;
        events.push({ kind: 'message', from: appear(match[1]), to: appear(match[4]), arrow: match[2], text: match[5], number });
      }
    } else if (kind === 'sidedNote' || kind === 'overNote') {
      const [place, ...ids] = match.slice(1, kind === 'sidedNote' ? 3 : 4);
      const words = match.at(-1);
      problem = noteWordsProblem(words);
      if (problem === undefined) events.push({ kind: 'note', place, names: ids.filter((id) => id !== undefined).map(appear), text: words });
    } else if (kind === 'autonumber') {
      problem = autonumberAt === undefined ? undefined : `a second autonumber: the first is on line ${autonumberAt}`;
      autonumberAt ??= line;
    } else if (refusedWords) {
      problem = refusedWords[1];
    } else if (/^autonumber(?=\s)/.test(text)) {
      problem = 'holo reads autonumber alone: the numbers start at 1 and go up by 1';
    } else {
      problem = `holo does not read "${text}"`;
    }
    if (problem !== undefined) problems.push(at(line, problem));
  }
  const participants = order.map((id) => ({ name: named(id), text: declared.get(id)?.text ?? id, human: declared.get(id)?.human ?? false }));
  // Only with no other problem: a line already refused may be the one that names a participant.
  if (order.length === 0 && problems.length === 0) problems.push(at(opening.line, 'the sequence has no participant: participant A, or a message A->>B: hello'));
  return { participants, events, problems };
}
