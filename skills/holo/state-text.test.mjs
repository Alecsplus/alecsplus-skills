import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readState } from './state-text.mjs';

// The lines of a block as the reader is given them, numbered from 10, the line of the text the block starts on.
const written = (...texts) => texts.map((text, index) => ({ line: 10 + index, text }));
const TICKET = [
  'stateDiagram-v2',
  'state "aperto, nessuno l\'ha letto" as new',
  '[*] --> new',
  'new --> waiting : la lettura ha domande',
  'new --> ready : la lettura non ha domande',
  'waiting --> ready : Alessandro risponde',
  'ready --> done : unito',
  'done --> closed : pubblicato',
  'closed --> [*]',
];
const state = (name, text = name) => ({ name, kind: 'card', text, parent: null, style: {} });
const arrow = (from, to, label) => ({ from, to, stroke: 'solid', start: null, end: 'arrow', label });

test('a state diagram with no state is refused with the line of the block', () => {
  assert.deepEqual(readState(written('stateDiagram-v2')).problems, ['line 10: the state diagram has no state: s1, or a transition [*] --> s1']);
});

test('a state diagram gives its states as cards, the start and the end as things of their own, and its transitions as arrows with their labels, in the order written', () => {
  const { things, arrows, direction, problems } = readState(written(...TICKET));
  assert.deepEqual(problems, []);
  assert.equal(direction, 'TB');
  assert.deepEqual(things, [
    state('new', "aperto, nessuno l'ha letto"),
    { name: 'root_start', kind: 'start', text: '[*]', parent: null, style: {} },
    state('waiting'), state('ready'), state('done'), state('closed'),
    { name: 'root_end', kind: 'end', text: '[*]', parent: null, style: {} },
  ]);
  assert.deepEqual(arrows, [
    arrow('root_start', 'new'), arrow('new', 'waiting', 'la lettura ha domande'), arrow('new', 'ready', 'la lettura non ha domande'),
    arrow('waiting', 'ready', 'Alessandro risponde'), arrow('ready', 'done', 'unito'), arrow('done', 'closed', 'pubblicato'), arrow('closed', 'root_end'),
  ]);
});

test('stateDiagram opens the same block as stateDiagram-v2; a state written alone is a card with its name, and every [*] is the one start or the one end', () => {
  const read = readState(written('stateDiagram', 'idle', '[*] --> idle', '[*] --> busy', 'idle --> [*]', 'busy --> [*]'), (name) => `road.${name}`);
  assert.deepEqual(read.problems, []);
  assert.deepEqual(read.things.map(({ name, kind }) => [name, kind]), [['road.idle', 'card'], ['road.root_start', 'start'], ['road.busy', 'card'], ['road.root_end', 'end']]);
  assert.deepEqual(read.arrows.map(({ from, to }) => [from, to]), [
    ['road.root_start', 'road.idle'], ['road.root_start', 'road.busy'], ['road.idle', 'road.root_end'], ['road.busy', 'road.root_end'],
  ]);
});

test('what holo does not draw of a state diagram is refused with its line and why, and nothing is drawn by half', () => {
  const { problems } = readState(written(
    'stateDiagram-v2',
    'idle : waiting for work',
    'direction LR',
    'classDef hot fill:#f00',
    'class idle hot',
    'busy:::hot',
    'state composite {',
    '}',
    'state pick <<choice>>',
    'state split <<fork>>',
    'state merge <<join>>',
    '--',
    'note right of idle : a note',
    'idle --> idle',
    'idle -> busy',
    'idle --> busy',
  ));
  assert.deepEqual(problems, [
    'line 11: holo does not draw the description of a state: give the state its words with state "words" as idle',
    'line 12: holo draws a state diagram top to bottom: it does not read "direction"',
    'line 13: holo does not colour states: it does not read classDef, class or :::',
    'line 14: holo does not colour states: it does not read classDef, class or :::',
    'line 15: holo does not colour states: it does not read classDef, class or :::',
    'line 16: holo does not draw a composite state yet',
    'line 17: holo does not draw a composite state yet',
    'line 18: holo does not draw a <<choice>> yet',
    'line 19: holo does not draw a <<fork>> yet',
    'line 20: holo does not draw a <<join>> yet',
    'line 21: holo does not draw concurrent states ("--") yet',
    'line 22: holo does not draw a note yet',
    'line 23: an arrow from "idle" to itself cannot be drawn straight',
    'line 24: holo does not read "idle -> busy"',
  ]);
});

test('a block that does not open with its type alone, a state given two different words, or one named as holo names the start or the end, is refused with its line', () => {
  assert.deepEqual(readState(written('stateDiagram-v2 LR', 'a --> b')).problems, [
    'line 10: holo does not read "stateDiagram-v2 LR": the block opens with stateDiagram-v2 or stateDiagram alone',
  ]);
  assert.deepEqual(readState(written('stateDiagram-v2', 'state "one" as a', 'state "two" as a', 'state "one" as a', 'a --> b')).problems, [
    'line 12: "a" is given its words again, differently from line 11: one name, one state',
  ]);
  assert.deepEqual(readState(written('stateDiagram-v2', '[*] --> root_start', 'root_end --> [*]')).problems, [
    'line 11: "root_start" is the name holo gives the start, [*]: name the state otherwise',
    'line 12: "root_end" is the name holo gives the end, [*]: name the state otherwise',
  ]);
});

// Each way of writing the name `n` in a line.
const NAMED_AS = [(n) => n, (n) => `${n} --> b`, (n) => `b --> ${n}`, (n) => `state "words" as ${n}`];
const problemsOfLine = (line) => readState(written('stateDiagram-v2', line)).problems;

test('a name Mermaid keeps for itself in a state diagram is refused with its line wherever it stands, in any case', () => {
  const words = ['style', 'click', 'href', 'default', 'class', 'classDef', 'state', 'scale', 'note', 'stateDiagram', 'Style', 'CLASS', 'Note', 'classdef'];
  for (const name of words) {
    const taken = `line 11: Mermaid reads "${name}" here as a word of its own, and would not read the block as written: give it another name, and keep the word with state "${name}" as n`;
    for (const write of NAMED_AS) assert.deepEqual(problemsOfLine(write(name)), [taken], write(name));
  }
});

test('end, a name that only begins with a word Mermaid keeps, or one it reads, is read as a state', () => {
  for (const name of ['end', 'End', 'styles', 'notes', 'states', '1style', 'title', 'as']) {
    for (const write of NAMED_AS) assert.deepEqual(problemsOfLine(write(name)), [], write(name));
  }
});

test('empty words of a state, and a ";" in the label of a transition, are refused since Mermaid reads something else', () => {
  for (const words of ['', ' ']) {
    assert.deepEqual(problemsOfLine(`state "${words}" as s1`), ['line 11: Mermaid does not keep empty words for a state: give it words, or write s1 alone']);
  }
  assert.deepEqual(problemsOfLine('s1 --> s2 : x; y'), ['line 11: Mermaid ends a statement at ";": write the label without it']);
  for (const line of ['s1 --> s2 : x # y', 's1 --> s2 : x: y', 'state "x; y" as s1']) assert.deepEqual(problemsOfLine(line), [], line);
});

test('words Mermaid shows other than as they are written are refused as the words of a state and as a label, with one refusal each', () => {
  for (const [words, said] of [
    ['x #35; y', 'Mermaid reads "#35;" as one character, where holo would write its signs: write the character itself, or, to show the signs, "#35" with no ";" stuck to it'],
    ['a <b', 'Mermaid reads "<b" as the start of a tag, and does not show it: write a space after "<"'],
    ['x<br>y', 'holo reads no tag in a state diagram, as Mermaid does with "<br>": write the words without it, or a space after "<" to show it'],
    ['x %%{y}', 'Mermaid reads "%%{" as the start of a directive, and does not show it: write a space after "%%"'],
    ['**x**', 'Mermaid reads "*" as Markdown, and does not show it: write \\*\\*x\\*\\*'],
  ]) for (const line of [`state "${words}" as s1`, `s1 --> s2 : ${words}`]) assert.deepEqual(problemsOfLine(line), [`line 11: ${said}`], line);
  // The label of a transition holds no ";": the signs of a code are written there without its own.
  for (const [line, signs] of [['state "x &amp; y" as s1', 'a space after "&"'], ['s1 --> s2 : x &amp; y', 'a space after "&" and no ";"']]) {
    assert.deepEqual(problemsOfLine(line), [`line 11: Mermaid reads "&amp;" as one character, where holo would write its signs: write the character itself, or, to show the signs, ${signs}`], line);
  }
  for (const words of ['a & b', 'a < b', 'a_b', 'src/\\*\\*/\\*.mjs', 'List< String>', '100%%', 'x %% {y}']) for (const line of [`state "${words}" as s1`, `s1 --> s2 : ${words}`]) assert.deepEqual(problemsOfLine(line), [], line);
});

test('a "\\" before a sign is read as that sign, in the words of a state and in a label', () => {
  const { things, arrows, problems } = readState(written('stateDiagram-v2', 'state "src/\\*\\*/\\*.mjs" as s1', 's1 --> s2 : \\_a\\_'));
  assert.deepEqual(problems, []);
  assert.deepEqual(things, [state('s1', 'src/**/*.mjs'), state('s2')]);
  assert.deepEqual(arrows, [arrow('s1', 's2', '_a_')]);
});

test('a name Mermaid would show without its "_" is refused where the state has no words, and read where it has', () => {
  const block = ['stateDiagram-v2', '[*] --> __init__', '__init__ --> b'];
  assert.deepEqual(readState(written(...block)).problems, [
    'line 11: Mermaid reads "_" as Markdown, and does not show it: write state "\\_\\_init\\_\\_" as __init__',
  ]);
  const { problems, things } = readState(written(...block, 'state "\\_\\_init\\_\\_" as __init__'));
  assert.deepEqual(problems, []);
  assert.deepEqual(things.find(({ name }) => name === '__init__'), state('__init__'));
});

test('"::" in the label of a transition is refused, which Mermaid does not read, and read in the words of a state', () => {
  assert.deepEqual(problemsOfLine('s1 --> s2 : Shop::open'), ['line 11: Mermaid does not read "::" in the label of a transition: write the label without it']);
  for (const line of ['s1 --> s2 : a:b', 'state "Shop::open" as s1']) assert.deepEqual(problemsOfLine(line), [], line);
});

test('a ":" at the end of the label of a transition is refused, which Mermaid does not read, and read anywhere else', () => {
  for (const label of ['x:', 'x :', ':', 'x:y:', 'x\\:']) {
    assert.deepEqual(problemsOfLine(`s1 --> s2 : ${label}`), ['line 11: Mermaid does not read a ":" at the end of the label of a transition: write the label without it'], label);
  }
  for (const line of ['s1 --> s2 : :x', 's1 --> s2 : x:.', 'state "x:" as s1']) assert.deepEqual(problemsOfLine(line), [], line);
});

test('the description of a state with a name Mermaid keeps is refused for its name, not saying to write it so', () => {
  for (const line of ['note : x', 'note: x', 'style : x']) {
    const name = /^\w+/.exec(line)[0];
    assert.deepEqual(problemsOfLine(line), [`line 11: Mermaid reads "${name}" here as a word of its own, and would not read the block as written: give it another name, and keep the word with state "${name}" as n`], line);
  }
  assert.deepEqual(problemsOfLine('s1 : x'), ['line 11: holo does not draw the description of a state: give the state its words with state "words" as s1']);
});
