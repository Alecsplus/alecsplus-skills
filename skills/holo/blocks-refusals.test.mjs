// A thing or a title of a block under what another block draws is refused, saying which command or which position to fix; so are the
// positions that do not read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPage } from './blocks.mjs';
import { blockTitleRoom, holo } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { Refusal } from './refusals.mjs';
import { assertZoneReads, readZone, withZone } from './zone.mjs';
import { bottom, titledFlowchart } from './blocks-for-tests.mjs';
import { NOTHING_GIVEN, drawn, placeOf, wordNamed } from './pages-for-tests.mjs';
import { stradaPageText as textOf } from './texts-for-tests.mjs';

test('a mark of a block over a mark of another is refused as two cards that overlap, by the --move that brought it', () => {
  const markdown = textOf(titledFlowchart('la strada', 'A["ticket"]'), titledFlowchart('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const { x, y } = placeOf({ positions }, 'la strada.A');
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'W', x, y, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && /fix --move "quanto aspetti\.W" [\d.]+ [\d.]+, not the check:\n- cards "ticket" and "one week" overlap/.test(error.message));
});

test('the title of a block is a mark of its block: a thing of another under it is refused as two cards that overlap', () => {
  const markdown = textOf(titledFlowchart('in cima', 'A["one"]'), titledFlowchart('la strada', 'C["ticket"]', 'D["piece"]', 'C --> D'));
  const { positions } = drawn(markdown);
  const a = placeOf({ positions }, 'in cima.A');
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'la strada.C', x: a.x, y: bottom(a) + 5, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && /\n- title "la strada" and card "one" overlap/.test(error.message));
});

test('a title covered because a --move of this launch moved things of its block is refused by that --move, not by the text', () => {
  const markdown = textOf(titledFlowchart('in cima', 'A["one"]'), titledFlowchart('la strada', 'C["ticket"]', 'D["piece"]', 'C --> D'));
  const { positions } = drawn(markdown);
  const a = placeOf({ positions }, 'in cima.A');
  const [x, y] = [a.x, bottom(a) + 5];
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'la strada.C', x, y, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && error.message.startsWith(`holo did not save t.svg; fix --move "la strada.C" ${x} ${y}, not the check:\n- title "la strada" and card "one" overlap`), 'no refusal by the --move');
});

test('a thing put by a --move over the caption of a person alone is refused as over the person, by that --move', () => {
  const markdown = textOf(['flowchart TB', 'P["padrone"]:::persona', 'F["pompiere"]', 'P --> F']);
  const { positions } = drawn(markdown);
  const person = placeOf({ positions }, 'P');
  const [x, y] = [person.x + 40, person.y];
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'F', x, y, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && new RegExp(`; fix --move F ${x} ${y}, not the check:\\n- (person "padrone" and card "pompiere"|card "pompiere" and person "padrone") overlap$`).test(error.message));
});

test('a block moved over another, its person under the title of that one, is refused by that --move, naming the person, not the text', () => {
  const markdown = textOf(titledFlowchart('quanto aspetti', 'W["one week"]'), titledFlowchart('la strada', 'T["tu"]:::persona', 'C["ticket"]', 'T --> C'));
  const { positions } = drawn(markdown);
  const week = placeOf({ positions }, 'quanto aspetti.W');
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'la strada', x: week.x, y: week.y - 60, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && /fix --move "la strada" [\d.]+ -?[\d.]+, not the check:\n(- [^\n]*\n)*- title "quanto aspetti" and person "tu" overlap\n/.test(error.message)
    && !/title "quanto aspetti" and text "tu"/.test(error.message));
});

test('a title crossed by an arrow of a block moved over it is refused by that --move, not by the text', () => {
  const markdown = textOf(['---', 'title: la strada', '---', 'flowchart LR', 'T["tu"]', 'C["ticket"]', 'T -->|goes a long way across| C'], titledFlowchart('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const [week, tu] = [placeOf({ positions }, 'quanto aspetti.W'), placeOf({ positions }, 'la strada.T')];
  const [x, y] = [week.x - tu.width - 8, week.y - 33 - blockTitleRoom('la strada')];
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'la strada', x, y, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && /fix --move "la strada" -?[\d.]+ -?[\d.]+, not the check:\n(- [^\n]*\n)*- arrow from "la strada\.T" to "la strada\.C" labelled "goes a long way across" passes over title "quanto aspetti"/.test(error.message));
});

test('a title covered because a --bend of this launch widened its block is refused by that --bend, not by the text', () => {
  const markdown = textOf(titledFlowchart('in cima', 'A["one"]'), titledFlowchart('la strada', 'C["ticket"]', 'D["piece"]', 'C --> D'));
  const { positions } = drawn(markdown);
  const [c, d] = ['la strada.C', 'la strada.D'].map((name) => placeOf({ positions }, name));
  // Up beside "one", then down clear of C, the card it leaves: the title is all it covers.
  const beside = c.x + c.width + 60;
  const bends = [{ from: 'la strada.C', to: 'la strada.D', label: undefined, points: [[beside, c.y - 100], [beside, d.y + d.height / 2]] }];
  assert.throws(() => drawn(markdown, positions, { moves: [], bends }), (error) => error instanceof Refusal
    && error.message.startsWith('holo did not save t.svg; fix the bends of the arrow (--bend "la strada.C" "la strada.D" <x>,<y> ...), not the check:\n- title "la strada" and card "one" overlap'));
});

test('a refusal that comes from positions saved says the --move to give with the whole name in quotes, as it can be pasted', () => {
  const markdown = textOf(titledFlowchart('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titledFlowchart('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const a = placeOf({ positions }, 'la strada.A');
  const overlapped = positions.map((line) => (line.name === 'la strada.B' ? { ...line, x: a.x, y: a.y } : line));
  assert.throws(() => drawn(markdown, overlapped), (error) => error instanceof Refusal
    && error.message.startsWith('holo did not save t.svg; fix the position of la strada.A (--move "la strada.A" <x> <y>) or the position of la strada.B (--move "la strada.B" <x> <y>), not the check:\n'));
});

test('an arrow of a block bent over the title of another is refused, by the bend that brought it', () => {
  const markdown = textOf(titledFlowchart('in cima', 'A["one"]', 'E["two"]', 'A --> E'), titledFlowchart('la strada', 'C["ticket"]'));
  const { drawing, positions } = drawn(markdown);
  const title = wordNamed(drawing, 'la strada');
  const over = [placeOf({ positions }, 'in cima.A').x + 10, title.y + title.height / 2];
  assert.throws(() => drawn(markdown, positions, { moves: [], bends: [{ from: 'in cima.A', to: 'in cima.E', label: undefined, points: [over] }] }), (error) => error instanceof Refusal
    && /fix the bends of the arrow \(--bend "in cima\.A" "in cima\.E" [^\n]*, not the check:\n- arrow from "in cima\.A" to "in cima\.E" passes over title "la strada"/.test(error.message));
});

test('an arrow over a thing of another block, said and saved, is the same crossing the next time: a --move that leaves the page as it is, is not refused for it', () => {
  const markdown = textOf(titledFlowchart('in cima', 'A["one"]', 'E["two"]'), titledFlowchart('la strada', 'C["ticket"]', 'D["piece"]', 'C --> D'));
  const { positions } = drawn(markdown);
  const [c, d, e] = ['la strada.C', 'la strada.D', 'in cima.E'].map((name) => placeOf({ positions }, name));
  const across = { x: c.x + (c.width - e.width) / 2, y: (bottom(c) + d.y - e.height) / 2 };
  const overArrow = positions.map((line) => (line.name === 'in cima.E' ? { ...line, ...across }
    : line.block === 'in cima' && line.name === undefined ? { ...line, height: across.y + e.height - line.y } : line));
  const crosses = ['crosses: arrow la strada.C → la strada.D over in cima.E'];
  const said = drawn(markdown, overArrow);
  assert.deepEqual(said.saying, crosses);
  const { x, y } = placeOf(said, 'in cima.A');
  assert.deepEqual(drawn(markdown, said.positions, { moves: [{ name: 'in cima.A', x, y, size: [] }], bends: [] }).saying, crosses);
});

test('lines of the positions that do not read, in more blocks and not JSON, are refused at once, each by its number in the zone', () => {
  const markdown = textOf(titledFlowchart('la strada', 'A["ticket"]'), titledFlowchart('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const zone = withZone('', '<svg/>', positions.map(({ height, ...line }) => line)).replace('-->', '{"not json\n-->');
  const read = readHoloText(markdown);
  const { lines, problems } = readZone(zone).zone;
  assert.throws(() => drawPage(read, {
    newPage: () => holo({ says: read.says, sources: read.sources }), before: { lines, problems }, refuseBefore: (all) => assertZoneReads('t.holo.md', all), given: NOTHING_GIVEN, svgPath: 't.svg',
  }), (error) => error instanceof Refusal && new RegExp([
    'its zone does not read:', '- its positions are not the ones draw\\.mjs wrote', '- line 5 of the positions: it is not JSON [^\\n]*',
    ...[1, 2, 3, 4].map((number) => `- line ${number} of the positions: it needs "x", "y", "width" and "height" as numbers`), 'fix the zone',
  ].join('\\n')).test(error.message));
});
