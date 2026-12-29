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
