import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';
import { ROAD, diagramReaderSaying } from './texts-for-tests.mjs';

const readOf = diagramReaderSaying('a ticket goes down the strada', 'SKILL.md:9');

test('a sequence block says its participants in the order they first appear, each with its words and whether it is an actor, and its messages and notes in order', () => {
  const { diagram, problems } = readOf(...ROAD);
  assert.deepEqual(problems, []);
  assert.deepEqual(diagram.participants, [
    { name: 'A', text: 'Alessandro', human: true }, { name: 'S', text: 'la sessione', human: false }, { name: 'L', text: 'la lettura', human: false },
    { name: 'P', text: 'P', human: false }, { name: 'R', text: 'R', human: false },
  ]);
  assert.deepEqual(diagram.events.map(({ kind, ...rest }) => [kind, rest.arrow ?? rest.place, rest.number]), [
    ['message', '->>', 1], ['message', '->>', 2], ['note', 'right of', undefined], ['message', '-->>', 3], ['note', 'over', undefined],
    ['note', 'left of', undefined], ['message', '-)', 4], ['message', '->>', 5], ['message', '-->>', 6],
  ]);
  assert.deepEqual(diagram.events[0], { kind: 'message', from: 'A', to: 'S', arrow: '->>', text: '/implementa-ticket 04', number: 1 });
  assert.deepEqual(diagram.events[4], { kind: 'note', place: 'over', names: ['S', 'L'], text: 'una lettura sola' });
});

test('a participant a message names and nobody declared comes in where it first appears, and one declared after it keeps that place', () => {
  const { diagram, problems } = readOf('sequenceDiagram', 'one->>two: hello', 'participant three', 'participant two as the second', 'three->>one: back');
  assert.deepEqual(problems, []);
  assert.deepEqual(diagram.participants, [
    { name: 'one', text: 'one', human: false }, { name: 'two', text: 'the second', human: false }, { name: 'three', text: 'three', human: false },
  ]);
});

test('without autonumber the messages have no number, and the numbers start where the line is', () => {
  assert.deepEqual(readOf('sequenceDiagram', 'A->>B: one').diagram.events.map(({ number }) => number), [undefined]);
  assert.deepEqual(readOf('sequenceDiagram', 'A->>B: one', 'autonumber', 'B->>A: two', 'A->>B: three').diagram.events.map(({ number }) => number), [undefined, 1, 2]);
});

test('every name a block says is given as the page names it, with more blocks', () => {
  const { blocks: [{ diagram }] } = readHoloText(['Says: a', '', 'Sources:', '- b', '', '```mermaid', '---', 'title: road', '---', 'sequenceDiagram', 'A->>B: hello', 'Note over A,B: both', '```',
    '', '```mermaid', '---', 'title: other', '---', 'sequenceDiagram', 'A->>B: hello', '```', ''].join('\n'));
  assert.deepEqual(diagram.participants.map(({ name }) => name), ['road.A', 'road.B']);
  assert.deepEqual([diagram.events[0].from, diagram.events[0].to, diagram.events[1].names], ['road.A', 'road.B', ['road.A', 'road.B']]);
});

// What holo says of a line that is not read, by the line and the word the problem has to carry.
const REFUSED = [
  ['loop every minute', /groups of messages/], ['alt a case', /groups of messages/], ['else the other', /groups of messages/], ['opt maybe', /groups of messages/],
  ['par together', /groups of messages/], ['and the other', /groups of messages/], ['critical a thing', /groups of messages/], ['break out', /groups of messages/],
  ['rect rgb(0, 0, 0)', /groups of messages/], ['box Green', /groups of messages/], ['end', /groups of messages/],
  ['activate A', /activation/], ['deactivate A', /activation/], ['A->>+B: hello', /activation/], ['B-->>-A: hello', /activation/],
  ['create participant C', /created or destroyed/], ['destroy A', /created or destroyed/],
  ['A->B: hello', /the arrow -> is not drawn.*->>, -->> or -\)/], ['A-->B: hello', /the arrow --> is not drawn/], ['A-xB: hello', /the arrow -x is not drawn/],
  ['A--xB: hello', /the arrow --x is not drawn/], ['A--)B: hello', /the arrow --\) is not drawn/], ['A<<->>B: hello', /the arrow <<->> is not drawn/],
  ['A<<-->>B: hello', /the arrow <<-->> is not drawn/],
  ['A->>A: hello', /to itself/], ['A->>B:', /a message needs its words/], ['A->>B: one; B->>A: two', /holds no ";", "#" or "<"/],
  ['A->>B: <b>one</b>', /holds no ";", "#" or "<"/], ['participant A as one #59; two', /holds no ";", "#" or "<"/],
  ['Note right of A,B: both', /holo does not read "Note right of A,B: both"/], ['Note above A: x', /holo does not read/], ['autonumber 10 5', /autonumber alone/],
  ['autonumber off', /autonumber alone/], ['title the road', /holo does not read "title the road"/], ['participant A@{ "type": "boundary" }', /holo does not read/],
  ['participant two words', /holo does not read/], ['A ->> B hello', /holo does not read/],
];

test('every line of the grammar holo does not read is refused with its line and why', () => {
  for (const [line, problem] of REFUSED) {
    const { problems } = readOf('sequenceDiagram', 'participant A', 'participant B', line);
    assert.equal(problems.length, 1, `${line}: ${JSON.stringify(problems)}`);
    assert.match(problems[0], new RegExp(`^line 10: .*`), line);
    assert.match(problems[0], problem, line);
  }
});

test('the problems of a block of the whole page are said with the line they are on: a block that does not open with sequenceDiagram, one with no participant, a name declared twice and a second autonumber', () => {
  assert.deepEqual(readOf('sequenceDiagram TB', 'A->>B: x').problems, ['line 7: holo does not read "sequenceDiagram TB": the block opens with sequenceDiagram alone']);
  assert.deepEqual(readOf('sequenceDiagram', 'autonumber').problems, ['line 7: the sequence has no participant: participant A, or a message A->>B: hello']);
  assert.deepEqual(readOf('sequenceDiagram', 'participant A', 'actor A as someone', 'A->>B: x').problems, ['line 9: "A" is declared twice: the first is on line 8']);
  assert.deepEqual(readOf('sequenceDiagram', 'autonumber', 'A->>B: x', 'autonumber').problems, ['line 10: a second autonumber: the first is on line 8']);
});

test('a participant with only participant lines and no message is read, with no event', () => {
  const { diagram, problems } = readOf('sequenceDiagram', 'participant A');
  assert.deepEqual([problems, diagram.events], [[], []]);
});

// Each way of writing the name `n` in a line: those in which it speaks or is declared, and those in which a message or a note reaches it.
const SPOKEN = [(n) => `participant ${n}`, (n) => `actor ${n} as words`, (n) => `${n}->>b: ciao`];
const REACHED = [(n) => `b->>${n}: ciao`, (n) => `Note over ${n}: ciao`, (n) => `Note right of ${n}: ciao`, (n) => `Note left of ${n}: ciao`, (n) => `Note over b,${n}: ciao`];
// What the line `written` of a block gives, after the participant b.
const problemsOfLine = (written) => readOf('sequenceDiagram', 'participant b', written).problems;
const taken = (name) => [`line 9: Mermaid reads "${name}" here as a word of its own, and would not read the block as written: give it another name, and keep the word with participant e as ${name}`];

test('a name Mermaid keeps for itself in a sequence is refused with its line wherever it stands as a name, in any case', () => {
  const words = ['loop', 'alt', 'else', 'opt', 'par', 'par_over', 'and', 'critical', 'option', 'break', 'rect', 'box', 'end', 'note', 'over', 'create', 'destroy',
    'activate', 'deactivate', 'participant', 'actor', 'autonumber', 'off', 'sequenceDiagram', 'End', 'LOOP', 'Note'];
  for (const name of words) {
    for (const written of [...SPOKEN, ...REACHED]) assert.deepEqual(problemsOfLine(written(name)), taken(name), written(name));
  }
});

test('title, accTitle and accDescr are refused only where a message or a note reaches them', () => {
  for (const name of ['title', 'accTitle', 'accDescr', 'Title', 'ACCDESCR']) {
    for (const written of SPOKEN) assert.deepEqual(problemsOfLine(written(name)), [], written(name));
    for (const written of REACHED) assert.deepEqual(problemsOfLine(written(name)), taken(name), written(name));
  }
});

test('title is refused as who speaks with a space before the arrow, where Mermaid reads a title and loses the message; accTitle and accDescr are read there', () => {
  for (const name of ['title', 'Title', 'TITLE']) {
    for (const arrow of ['->>', '-->>', '-)']) {
      for (const line of [`${name} ${arrow} b: ciao`, `${name} ${arrow}b: ciao`, `${name}\t${arrow} b: ciao`]) assert.deepEqual(problemsOfLine(line), taken(name), line);
      assert.deepEqual(problemsOfLine(`${name}${arrow} b: ciao`), []);
    }
  }
  for (const name of ['accTitle', 'accDescr', 'titled']) assert.deepEqual(problemsOfLine(`${name} ->> b: ciao`), [], name);
});

test('a name that only begins with a word Mermaid keeps, or one it reads, is read', () => {
  for (const name of ['altro', 'parent', 'notes', '1end', '1loop', 'endpoint', 'offer', 'titled', 'as', 'links']) {
    for (const written of [...SPOKEN, ...REACHED]) assert.deepEqual(problemsOfLine(written(name)), [], written(name));
  }
});

test('a line refused for its name is the only problem of the block, also with spaces around the arrow and with no other participant', () => {
  assert.deepEqual(problemsOfLine('loop ->> b: ciao'), taken('loop'));
  assert.deepEqual(readOf('sequenceDiagram', 'participant end').problems, taken('end').map((problem) => problem.replace('line 9', 'line 8')));
});

test('a formula, which Mermaid draws in place of its signs, is refused in the words of a participant, of a message and of a note', () => {
  for (const line of ['participant e as the $$x$$', 'b->>c: the $$x$$', 'Note over b: the $$x$$']) {
    assert.deepEqual(problemsOfLine(line), ['line 9: Mermaid draws "$$x$$" as a formula, where holo would write its signs: write it without "$$"'], line);
  }
  assert.deepEqual(problemsOfLine('b->>c: $5, `x`, **x** & y'), []);
});

test('words Mermaid shows other than as they are written are refused in the words of a participant, of a message and of a note', () => {
  for (const [words, said] of [
    ['a&region', 'Mermaid reads "&reg" as one character, where holo would write its signs: write the character itself, or, to show the signs, a space after "&"'],
    ['x &amp; y', 'Mermaid reads "&amp;" as one character, where holo would write its signs: write the character itself, or, to show the signs, a space after "&" and no ";"'],
    ['x %%{y}', 'Mermaid reads "%%{" as the start of a directive, and does not show it: write a space after "%%"'],
    ['wrap: ciao', 'Mermaid takes "wrap:" away from the start of the words, and does not show it: write the words without it, or a space before its last ":"'],
  ]) for (const line of [`participant e as ${words}`, `b->>c: ${words}`, `Note over b: ${words}`]) assert.deepEqual(problemsOfLine(line), [`line 9: ${said}`], line);
  for (const words of ['100%% {y}', 'wrap : ciao', 'the wrap: ciao', 'a & region']) assert.deepEqual(problemsOfLine(`b->>c: ${words}`), [], words);
});
