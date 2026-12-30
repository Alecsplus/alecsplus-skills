import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';
import { diagramReaderSaying } from './texts-for-tests.mjs';

const readOf = diagramReaderSaying('the plugin went out in two months', '.claude-plugin/plugin.json:3');
const VERSIONS = [
  'timeline', 'title le versioni del plugin', 'section ottobre', '8 ott 2026 : 0.1.0, la prima', '19 ott : 1.0.0', ': 1.0.1',
  'section novembre', '3 nov : 1.2.0', '5 nov : 1.3.0 : 1.3.1', '17 nov : 1.4.1',
];

test('a timeline block says its title, its sections and its moments in the order written, each moment with its events, the ones on the line and the ones that continue it', () => {
  const { diagram, problems } = readOf(...VERSIONS);
  assert.deepEqual(problems, []);
  assert.equal(diagram.title, 'le versioni del plugin');
  assert.deepEqual(diagram.sections, [{ name: 'ottobre', text: 'ottobre' }, { name: 'novembre', text: 'novembre' }]);
  assert.deepEqual(diagram.moments.map(({ name, section, events }) => [name, section, events]), [
    ['8 ott 2026', 'ottobre', ['0.1.0, la prima']], ['19 ott', 'ottobre', ['1.0.0', '1.0.1']],
    ['3 nov', 'novembre', ['1.2.0']], ['5 nov', 'novembre', ['1.3.0', '1.3.1']], ['17 nov', 'novembre', ['1.4.1']],
  ]);
});

test('a timeline with no section and no title says none, and its moments are of no section', () => {
  const { diagram, problems } = readOf('timeline', '19 ott : 1.0.0 : 1.0.1', '3 nov : 1.2.0');
  assert.deepEqual(problems, []);
  assert.deepEqual([diagram.title, diagram.sections, diagram.moments.map(({ section }) => section)], [undefined, [], [undefined, undefined]]);
});

test('every name a block says is given as the page names it, with more blocks', () => {
  const { blocks: [{ diagram }] } = readHoloText(['Says: a', '', 'Sources:', '- b', '', '```mermaid', '---', 'title: road', '---', 'timeline', 'section one', 'a : b', '```',
    '', '```mermaid', '---', 'title: other', '---', 'timeline', 'a : b', '```', ''].join('\n'));
  assert.deepEqual([diagram.sections, diagram.moments.map(({ name, text, section }) => [name, text, section])], [[{ name: 'road.one', text: 'one' }], [['road.a', 'a', 'road.one']]]);
});

// What holo says of a line that is not read, by the line and the word the problem has to carry.
const REFUSED = [
  ['19 ott', /a moment needs an event/], ['19 ott :', /an event needs its words/], ['19 ott : one :', /an event needs its words/], ['19 ott : one : : two', /an event needs its words/],
  [':', /an event needs its words/], [': : one', /an event needs its words/],
  ['title', /title needs its words/], ['section', /section needs its words/],
  ['accTitle: the road', /accessibility words are not drawn/], ['accDescr: the road', /accessibility words are not drawn/],
  ['19 ott : <b>one</b>', /holo reads no tag/], ['title the <b>road</b>', /holo reads no tag/],
  ...['19 #ott : one', '#94 : one', '# note', '#35; : one'].map((line) => [line, /: Mermaid reads a "#" in a moment as the start of a comment or of the code of a character, and does not show it: write the words without it$/]),
  ...['title x #35;', 'section x #35;', '19 ott : x #35; y', '19 ott : one : #35;', ': #35;'].map((line) => [line, /: Mermaid reads "#35;" as one character, where holo would write its signs: write the character itself, or, to show the signs, "#35" with no ";" stuck to it$/]),
  ...['title style x:#b c;', '19 ott : style x:#b c;', 'style : x:#b : c;', ': style x:#b : c;'].map((line) => [line, /: Mermaid reads "style .*;" as a line of style, and does not show its last ";": write a space before the "#"$/]),
  ['3.5 : one', /holds a "\."/], ['2 : x : y : : z', /an event needs its words/],
  ...['10:30 : one', '19 ott:one', '19 ott :one', ':one', ':: one', '19 ott :%%one', 'section :one'].map((line) => [line, /holds a ":" with no space after it, which Mermaid does not read there: write a space after it where an event begins, or the moment without it$/]),
  ...['section a:b', 'section a: b', 'section a : b', 'Section a : b'].map((line) => [line, /: the name of a section holds no ":", which Mermaid does not read there: write the name without it$/]),
  ...['timeline', 'Timeline', 'TIMELINE 2026', 'timeline-x'].map((words) => [`${words} : one`, new RegExp(`: Mermaid reads "timeline" at the start of a moment as a word of its own, and would not read the block as written: write a word before it, "the ${words}"$`)]),
  ...[['%x : one', '%'], ['% x', '%'], ['x%%y : one', 'x%%']].map(([line, start]) => [line, new RegExp(`: Mermaid takes a moment that starts with "${start}" for a comment, and does not show it: write its words without "%" there$`)]),
  ...['title x %%{y}', 'section x %%{y}', 'x %%{y} : one', '19 ott : x %%{y}', '19 ott : one : x %%{y}', ': x %%{y}'].map((line) => [line, /: Mermaid reads "%%\{" as the start of a directive, and does not show it: write a space after "%%"$/]),
  ['Title', /title needs its words/], ['SECTION', /section needs its words/],
  ...['AccTitle: x', 'ACCDESCR : x', 'accDescr {', 'accTitle'].map((line) => [line, /accessibility words are not drawn/]),
];

test('every line of the grammar holo does not read is refused with its line and why', () => {
  for (const [line, problem] of REFUSED) {
    const { problems } = readOf('timeline', 'section first', 'a : b', line);
    assert.equal(problems.length, 1, `${line}: ${JSON.stringify(problems)}`);
    assert.match(problems[0], /^line 10: /, line);
    assert.match(problems[0], problem, line);
  }
});

/** What a timeline of the lines `lines` says as a list, each section with "§", each moment with "•", each event as it is; the problems when it has some. */
const saidOf = (...lines) => {
  const { diagram: { title, moments }, problems } = readOf('timeline', ...lines);
  return problems.length > 0 ? problems : [...(title === undefined ? [] : [title]), ...moments.flatMap(({ section, text, events }) => [...(section === undefined ? [] : [`§ ${section}`]), `• ${text}`, ...events])];
};

test('a ":" with no space after it is part of the words of an event and of the title, as Mermaid reads it, and one with a space begins another event', () => {
  assert.deepEqual(saidOf('title at 10:30: the shop', 'z : alle 10:30 : https://x.y/a', ': b :c'), ['at 10:30: the shop', '• z', 'alle 10:30', 'https://x.y/a', 'b :c']);
  assert.deepEqual(saidOf('z: y'), ['• z', 'y']);
});

test('a ";" is part of the words in every place of a timeline, as Mermaid reads it', () => {
  assert.deepEqual(saidOf('title a; b', 'section c; d', 'e;f : prima; poi', ': x &amp; y;'), ['a; b', '§ c; d', '• e;f', 'prima; poi', 'x &amp; y;']);
});

test('a "#" is part of the words of the title, of a section and of an event, as Mermaid reads it', () => {
  assert.deepEqual(saidOf('title #1', 'section C# e F#', 'z : issue #94 : #95, #96', ': #'), ['#1', '§ C# e F#', '• z', 'issue #94', '#95, #96', '#']);
});

test('title and section are read with any capital letters, and what follows them with a ":" is a moment, as Mermaid reads them', () => {
  assert.deepEqual(saidOf('Title T', 'SECTION S', 'a : b'), ['T', '§ S', '• a', 'b']);
  assert.deepEqual(saidOf('Title: x', 'Section : y', 'AccTitle z : w', 'accDescr z : w'), ['• Title', 'x', '• Section', 'y', '• AccTitle z', 'w', '• accDescr z', 'w']);
});

test('a moment that only looks like what Mermaid takes for its own is read', () => {
  for (const moment of ['timelines', 'the timeline', '50%', '100%%', '}%%', '%{x}', 'titled', 'sections']) assert.deepEqual(saidOf(`${moment} : one`), [`• ${moment}`, 'one']);
});

test('the moments above the first section, which Mermaid does not draw, are refused once, on the first of them', () => {
  const said = (line, moment) => `line ${line}: Mermaid does not draw the moments above the first section: write a section line above "${moment}"`;
  assert.deepEqual(saidOf('title T', 'z : y', ': w', 'x : w', 'section S', 'a : b', 'section R', 'c : d'), [said(9, 'z')]);
  assert.deepEqual(saidOf('section', 'z : y', 'section S', 'a : b'), ['line 8: section needs its words']);
});

test('a section with no moment, an event with no moment above it in its section, a second title, and a name said twice are refused with their line', () => {
  assert.deepEqual(readOf('timeline', 'section one', 'a : b', 'section two', ': c').problems, [
    'line 10: the section "two" has no moment: write one under it, or take it away', 'line 11: an event with no moment above it: write it after the moment it belongs to, in the same section',
  ]);
  assert.deepEqual(readOf('timeline', 'title one', 'a : b', 'title two').problems, ['line 10: a second title: the first is on line 8']);
  assert.deepEqual(readOf('timeline', 'a : b', 'a : c').problems, ['line 9: "a" is a moment twice: the first is on line 8']);
  assert.deepEqual(readOf('timeline', 'section a', 'a : b').problems, ['line 9: "a" is a section and a moment: the section is on line 8']);
  assert.deepEqual(readOf('timeline', 'section a', 'b : c', 'section a', 'd : e').problems, ['line 10: "a" is a section twice: the first is on line 8']);
});

test('an event that continues a moment with no moment above it, at the top of the block or right after a section line, is refused', () => {
  assert.match(readOf('timeline', ': one', 'a : b').problems.join('\n'), /^line 8: an event with no moment above it: write it after the moment it belongs to, in the same section$/);
  assert.match(readOf('timeline', 'section s', ': one : two', 'a : b').problems.join('\n'), /^line 9: an event with no moment above it: write it after the moment it belongs to, in the same section$/);
});

test('the problems of a block of the whole page are said with the line they are on: a block that does not open with timeline alone, and one with no moment', () => {
  assert.deepEqual(readOf('timeline LR', 'a : b').problems, ['line 7: holo does not read "timeline LR": the block opens with timeline alone']);
  assert.deepEqual(readOf('timeline', 'title one').problems, ['line 7: the timeline has no moment: 8 oct : what happened']);
});
