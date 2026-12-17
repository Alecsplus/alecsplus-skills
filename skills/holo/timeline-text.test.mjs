import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';

// A holo text whose one block is the lines `block`; the first of them is on line 7 of the text.
const pageOf = (...block) => ['Says: the plugin went out in two months', '', 'Sources:', '- .claude-plugin/plugin.json:3', '', '```mermaid', ...block, '```', ''].join('\n');
const readOf = (...block) => {
  const { blocks: [{ diagram }], problems } = readHoloText(pageOf(...block));
  return { diagram, problems };
};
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
  ['19 ott : one; two', /holds no ";", "#" or "<"/], ['19 ott : <b>one</b>', /holds no ";", "#" or "<"/], ['19 #ott : one', /holds no ";", "#" or "<"/],
  ['title the <b>road</b>', /holds no ";", "#" or "<"/], ['section a;b', /holds no ";", "#" or "<"/],
  ['3.5 : one', /holds a "\."/], ['2 : x : y : : z', /an event needs its words/],
];

test('every line of the grammar holo does not read is refused with its line and why', () => {
  for (const [line, problem] of REFUSED) {
    const { problems } = readOf('timeline', 'section first', 'a : b', line);
    assert.equal(problems.length, 1, `${line}: ${JSON.stringify(problems)}`);
    assert.match(problems[0], /^line 10: /, line);
    assert.match(problems[0], problem, line);
  }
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
