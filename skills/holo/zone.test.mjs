import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { positionLines, positionsOf } from './flowchart-positions.mjs';
import { textOf } from './texts-for-tests.mjs';
import { isZoneOfSvg, isZoneOfText, readZone, withZone } from './zone.mjs';
import { OPENING, sha256 } from './zone-for-tests.mjs';

const block = ['A["MySQL row"]', 'B["Mongo document"]', 'k["plum: the store"]:::legend', 'A -->|"x --> y"| B'];
const diagram = readHoloText(textOf(...block)).blocks[0].diagram;
const lines = positionLines(positionsOf(placeThings(diagram), diagram.things, [{ ...diagram.arrows[0], bends: [[300, 40]] }]));
// The lines `written` as a zone gives them back: each with its number among the lines of the positions.
const numbered = (written) => written.map((line, index) => ({ number: index + 1, line }));
const imprintOfLines = sha256(lines.map((line) => JSON.stringify(line).replaceAll('>', '\\u003e')).join('\n'));
const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';

test('the zone is written at the bottom of the text, opening with its line, and read back: every other byte of the text as it was, the lines as written', () => {
  [textOf(...block), `${textOf(...block)}\nProse at the end, with no line break after it.`, ''].forEach((text) => {
    const written = withZone(text, svg, lines);
    assert.ok(written.startsWith(text));
    const [, stamp, opening] = written.slice(text.length).split('\n');
    assert.equal(stamp, `stamp ${readZone(written).zone.drawn.slice(0, 4)}`);
    assert.equal(opening, OPENING);
    assert.ok(written.endsWith('\n-->\n'));
    assert.deepEqual(readZone(written), { text, zone: { stamp, drawn: readZone(written).zone.drawn, svg: sha256(svg), positions: imprintOfLines, lines: numbered(lines), problems: [] } });
  });
});

test('the lines of a zone are read whatever keys they carry: what they say is the drawer\'s; with no lines the zone carries only the imprints', () => {
  const anyLines = [{ block: 'store', anything: [1, 2] }, { said: 'x --> y' }];
  assert.deepEqual(readZone(withZone(textOf(...block), svg, anyLines)).zone.lines, numbered(anyLines));
  const bare = withZone(textOf(...block), svg, []);
  assert.equal(bare.slice(textOf(...block).length).split('\n').length, 6);
  assert.deepEqual(readZone(bare).zone.lines, []);
});

test('of two zones in a text, the last is read, the one draw.mjs wrote at the bottom; the other stays in the text as written', () => {
  const older = withZone(textOf(...block), svg, [{ name: 'older' }]);
  const markdown = withZone(older, svg, lines);
  const { stamp, drawn } = readZone(markdown).zone;
  assert.deepEqual(readZone(markdown), { text: older, zone: { stamp, drawn, svg: sha256(svg), positions: imprintOfLines, lines: numbered(lines), problems: [] } });
});

test('a text with no zone is read as it is, with no zone', () => {
  assert.deepEqual(readZone(textOf(...block)), { text: textOf(...block), zone: undefined });
});

test('what Claude writes after the zone stays, and the zone is written again at the bottom', () => {
  const after = 'A line written after the zone.\n';
  const { text } = readZone(`${withZone(textOf(...block), svg, lines)}${after}`);
  assert.equal(text, `${textOf(...block)}${after}`);
});

test('what Claude writes after the zone of a text that ended with no line break starts on a line of its own, not joined to the last line of the prose', () => {
  const prose = textOf(...block).replace(/\n$/, '');
  const { text } = readZone(`${withZone(prose, svg, lines)}Written after the zone.`);
  assert.equal(text, `${prose}\nWritten after the zone.`);
  assert.equal(readZone(withZone(prose, svg, lines)).text, prose);
});

test('the zone is of an SVG when its imprint is of every byte of it: one byte changed, or one invalid byte for another, is not', () => {
  const { zone } = readZone(withZone(textOf(...block), Buffer.from([0x3c, 0xff]), lines));
  assert.equal(isZoneOfSvg(zone, Buffer.from([0x3c, 0xff])), true);
  assert.equal(isZoneOfSvg(zone, Buffer.from([0x3c, 0xfe])), false);
  assert.equal(isZoneOfSvg(zone, Buffer.from([0x3c, 0xff, 0x20])), false);
});

test('a label with --> in it never closes the zone: the only line that closes it is the last, and the label reads back the same', () => {
  const zone = withZone(textOf(...block), svg, lines).slice(textOf(...block).length);
  assert.deepEqual(zone.split('\n').filter((line) => line.includes('>')), ['-->']);
  assert.equal(readZone(textOf(...block) + zone).zone.lines.find(({ line }) => line.kind === 'arrow').line.label, 'x --> y');
});

test('the imprint of what was drawn changes with the sentence, a source or a character of a block, not with the prose around them', () => {
  const drawnOf = (text) => readZone(withZone(text, svg, lines)).zone.drawn;
  const text = textOf(...block);
  const same = [text.replace('```mermaid', 'Prose for Claude.\n\n```mermaid'), `${text}\nMore prose.\n`];
  const changed = [text.replace('one row', 'two rows'), text.replace('schema.sql:42', 'schema.sql:43'), text.replace('MySQL row', 'MySQL rows'), text.replace('A -->', 'A  -->')];
  same.forEach((other) => assert.equal(drawnOf(other), drawnOf(text), other));
  changed.forEach((other) => assert.notEqual(drawnOf(other), drawnOf(text), other));
});

test('a zone carries a problem for each line that does not read, its imprints first, to be refused with the lines the drawers do not read', () => {
  const zoneWith = (...lines) => `${textOf(...block)}\n${[OPENING, ...lines, '-->'].join('\n')}\n`;
  // As a zone saved before the positions had an imprint.
  const imprints = JSON.stringify({ drawn: sha256('a'), svg: sha256(svg) });
  const notImprints = 'its first line is not the imprints draw.mjs writes';
  assert.deepEqual(readZone(zoneWith(JSON.stringify({ drawn: sha256('a'), svg: sha256(svg), positions: null }))).zone.problems, [notImprints]);
  assert.deepEqual(readZone(zoneWith('{"drawn":1}', '{"name":"A"}')).zone.problems, [notImprints]);
  const [first, second, ...more] = readZone(zoneWith('damaged', '{"name":"A","kind":"card","x":1')).zone.problems;
  assert.equal(first, notImprints);
  assert.match(second, /^line 1 of the positions: it is not JSON/);
  assert.deepEqual(more, []);
  const { zone } = readZone(zoneWith(imprints, '{"name":"A","kind":"card","x":1', '{"name":"B"}'));
  assert.deepEqual(zone.lines, [{ number: 2, line: { name: 'B' } }]);
  assert.equal(zone.problems.length, 1);
  assert.match(zone.problems[0], /^line 1 of the positions: it is not JSON/);
});

test('a zone is of the text it was written for, whatever its prose says, and of no text whose head or blocks changed', () => {
  const text = `${textOf(...block)}\nProse.`;
  const { zone } = readZone(withZone(text, svg, lines));
  assert.equal(isZoneOfText(zone, text), true);
  assert.equal(isZoneOfText(zone, text.replace('Prose.', 'Other prose.')), true);
  assert.equal(isZoneOfText(zone, text.replace('MySQL row', 'MySQL key')), false);
});

test('a zone whose lines end as Windows ends them, or with blanks, is the one holo wrote; the text keeps its bytes, and a new zone ends its lines as the text does', () => {
  const windows = (written) => written.replaceAll('\n', '\r\n');
  const text = `${textOf(...block)}\nProse.\n`;
  const written = withZone(text, svg, lines);
  const { zone } = readZone(written);
  assert.deepEqual(readZone(windows(written)), { text: windows(text), zone });
  assert.equal(isZoneOfText(zone, windows(text)), true);
  assert.equal(withZone(windows(text), svg, lines), windows(written));
  // The zone starts after the line break that separates it from the text.
  const zoneStart = text.length + 1;
  const blanks = `${written.slice(0, zoneStart)}${written.slice(zoneStart).replaceAll('\n', ' \t\n')}`;
  assert.deepEqual(readZone(blanks), { text, zone });
});

test('a zone whose opening line was changed by hand is taken out of the text with the line of its stamp, alone or above the zone written after it', () => {
  const unix = `${textOf(...block)}\nProse.\n`;
  [unix, unix.replaceAll('\n', '\r\n')].forEach((text) => {
    const damaged = withZone(text, svg, lines).replace(OPENING, '<!-- written by draw.mjs');
    assert.deepEqual(readZone(damaged), { text, zone: undefined }, JSON.stringify(text));
    assert.equal(readZone(withZone(damaged, svg, lines)).text, text);
    assert.equal(readZone(`${damaged}After.`).text, `${text}After.`);
  });
});

test('a comment whose lines are not provably the ones draw.mjs wrote stays in the text: positions changed by hand, or no imprint of them', () => {
  const damaged = withZone(textOf(...block), svg, lines).replace(OPENING, '<!-- written');
  const unsure = [damaged.replace('"x":', '"across":'), damaged.replace(`,"positions":"${imprintOfLines}"`, ''), `${textOf(...block)}\n<!-- a note\n{"drawn":"a","svg":"b"}\n-->\n`];
  unsure.forEach((markdown) => assert.deepEqual(readZone(markdown), { text: markdown, zone: undefined }));
});
