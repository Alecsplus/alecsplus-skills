import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { positionLines, positionsOf } from './flowchart-positions.mjs';
import { Refusal } from './refusals.mjs';
import { textOf } from './texts-for-tests.mjs';
import { isZoneOfSvg, isZoneOfText, readZone, withZone } from './zone.mjs';
import { OPENING, sha256 } from './zone-for-tests.mjs';

const block = ['A["MySQL row"]', 'B["Mongo document"]', 'k["plum: the store"]:::legend', 'A -->|"x --> y"| B'];
const diagram = readHoloText(textOf(...block)).blocks[0].diagram;
const lines = positionLines(positionsOf(placeThings(diagram), diagram.things, [{ ...diagram.arrows[0], bends: [[300, 40]] }]));
// The lines `written` as a zone gives them back: each with its number among the lines of the positions.
const numbered = (written) => written.map((line, index) => ({ number: index + 1, line }));
const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';

test('the zone is written at the bottom of the text, opening with its line, and read back: every other byte of the text as it was, the lines as written', () => {
  [textOf(...block), `${textOf(...block)}\nProse at the end, with no line break after it.`, ''].forEach((text) => {
    const written = withZone(text, svg, lines);
    assert.ok(written.startsWith(text));
    const [, stamp, opening] = written.slice(text.length).split('\n');
    assert.equal(stamp, `stamp ${readZone(written, 'store.holo.md').zone.drawn.slice(0, 4)}`);
    assert.equal(opening, OPENING);
    assert.ok(written.endsWith('\n-->\n'));
    assert.deepEqual(readZone(written, 'store.holo.md'), { text, zone: { stamp, drawn: readZone(written, 'store.holo.md').zone.drawn, svg: sha256(svg), lines: numbered(lines), problems: [] } });
  });
});

test('the lines of a zone are read whatever keys they carry: what they say is the drawer\'s; with no lines the zone carries only the imprints', () => {
  const anyLines = [{ block: 'store', anything: [1, 2] }, { said: 'x --> y' }];
  assert.deepEqual(readZone(withZone(textOf(...block), svg, anyLines), 'store.holo.md').zone.lines, numbered(anyLines));
  const bare = withZone(textOf(...block), svg, []);
  assert.equal(bare.slice(textOf(...block).length).split('\n').length, 6);
  assert.deepEqual(readZone(bare, 'store.holo.md').zone.lines, []);
});

test('of two zones in a text, the last is read, the one draw.mjs wrote at the bottom; the other stays in the text as written', () => {
  const older = withZone(textOf(...block), svg, [{ name: 'older' }]);
  const markdown = withZone(older, svg, lines);
  const { stamp, drawn } = readZone(markdown, 'store.holo.md').zone;
  assert.deepEqual(readZone(markdown, 'store.holo.md'), { text: older, zone: { stamp, drawn, svg: sha256(svg), lines: numbered(lines), problems: [] } });
});

test('a text with no zone is read as it is, with no zone', () => {
  assert.deepEqual(readZone(textOf(...block), 'store.holo.md'), { text: textOf(...block), zone: undefined });
});

test('what Claude writes after the zone stays, and the zone is written again at the bottom', () => {
  const after = 'A line written after the zone.\n';
  const { text } = readZone(`${withZone(textOf(...block), svg, lines)}${after}`, 'store.holo.md');
  assert.equal(text, `${textOf(...block)}${after}`);
});

test('what Claude writes after the zone of a text that ended with no line break starts on a line of its own, not joined to the last line of the prose', () => {
  const prose = textOf(...block).replace(/\n$/, '');
  const { text } = readZone(`${withZone(prose, svg, lines)}Written after the zone.`, 'store.holo.md');
  assert.equal(text, `${prose}\nWritten after the zone.`);
  assert.equal(readZone(withZone(prose, svg, lines), 'store.holo.md').text, prose);
});

test('the zone is of an SVG when its imprint is of every byte of it: one byte changed, or one invalid byte for another, is not', () => {
  const { zone } = readZone(withZone(textOf(...block), Buffer.from([0x3c, 0xff]), lines), 'store.holo.md');
  assert.equal(isZoneOfSvg(zone, Buffer.from([0x3c, 0xff])), true);
  assert.equal(isZoneOfSvg(zone, Buffer.from([0x3c, 0xfe])), false);
  assert.equal(isZoneOfSvg(zone, Buffer.from([0x3c, 0xff, 0x20])), false);
});

test('a label with --> in it never closes the zone: the only line that closes it is the last, and the label reads back the same', () => {
  const zone = withZone(textOf(...block), svg, lines).slice(textOf(...block).length);
  assert.deepEqual(zone.split('\n').filter((line) => line.includes('>')), ['-->']);
  assert.equal(readZone(textOf(...block) + zone, 'store.holo.md').zone.lines.find(({ line }) => line.kind === 'arrow').line.label, 'x --> y');
});

test('the imprint of what was drawn changes with the sentence, a source or a character of a block, not with the prose around them', () => {
  const drawnOf = (text) => readZone(withZone(text, svg, lines), 'store.holo.md').zone.drawn;
  const text = textOf(...block);
  const same = [text.replace('```mermaid', 'Prose for Claude.\n\n```mermaid'), `${text}\nMore prose.\n`];
  const changed = [text.replace('one row', 'two rows'), text.replace('schema.sql:42', 'schema.sql:43'), text.replace('MySQL row', 'MySQL rows'), text.replace('A -->', 'A  -->')];
  same.forEach((other) => assert.equal(drawnOf(other), drawnOf(text), other));
  changed.forEach((other) => assert.notEqual(drawnOf(other), drawnOf(text), other));
});

test('a zone whose imprints do not read is refused, naming the text and each line that does not read; a line that is not JSON is carried, to be refused with the lines the drawers do not read', () => {
  const zoneWith = (...lines) => `${textOf(...block)}\n${[OPENING, ...lines, '-->'].join('\n')}\n`;
  const imprints = JSON.stringify({ drawn: sha256('a'), svg: sha256(svg) });
  const refused = (markdown, expected) => assert.throws(() => readZone(markdown, 'store.holo.md'), (error) => error instanceof Refusal && expected.test(error.message));
  refused(zoneWith('{"drawn":1}', '{"name":"A","kind":"card","x":1,"y":2,"width":3,"height":4}'),
    /^holo did not draw store\.holo\.md again, so no place given in the command is lost: its zone does not read:\n- its first line is not the imprints draw\.mjs writes\n/);
  refused(zoneWith('{"drawn":1}', '{"name":"A","kind":"card","x":1'), /:\n- its first line is not the imprints draw\.mjs writes\n- line 1 of the positions: it is not JSON .*\nfix the zone/);
  const { zone } = readZone(zoneWith(imprints, '{"name":"A","kind":"card","x":1', '{"name":"B"}'), 'store.holo.md');
  assert.deepEqual(zone.lines, [{ number: 2, line: { name: 'B' } }]);
  assert.equal(zone.problems.length, 1);
  assert.match(zone.problems[0], /^line 1 of the positions: it is not JSON/);
});

test('a zone is of the text it was written for, whatever its prose says, and of no text whose head or blocks changed', () => {
  const text = `${textOf(...block)}\nProse.`;
  const { zone } = readZone(withZone(text, svg, lines), 'store.holo.md');
  assert.equal(isZoneOfText(zone, text), true);
  assert.equal(isZoneOfText(zone, text.replace('Prose.', 'Other prose.')), true);
  assert.equal(isZoneOfText(zone, text.replace('MySQL row', 'MySQL key')), false);
});
