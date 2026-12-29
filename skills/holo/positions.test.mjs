import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJsonLines, readSvgPositions } from './positions.mjs';
import { Refusal } from './refusals.mjs';

// An SVG of a holo drawn before the zone, carrying `lines` as draw.mjs wrote them then.
const svgWith = (metadata) => `<svg xmlns="http://www.w3.org/2000/svg"><metadata>${metadata}</metadata><rect/></svg>`;
const placesWith = (...lines) => `<holo-places version="1">\n${lines.map((line) => `${line}\n`).join('')}</holo-places>`;

test('lines of JSON are read whatever keys they carry, each with its number, blank lines skipped; a line that is not JSON is a problem by its number', () => {
  const lines = ['{"name":"A","kind":"card","x":1,"y":2,"width":3,"height":4}', '', '{"name":"B","kind":"card","x":1', '{"block":"store","anything":[1,2]}'];
  const { lines: read, problems } = readJsonLines(lines);
  assert.deepEqual(read, [{ number: 1, line: { name: 'A', kind: 'card', x: 1, y: 2, width: 3, height: 4 } }, { number: 3, line: { block: 'store', anything: [1, 2] } }]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^line 2 of the positions: it is not JSON/);
});

test('an SVG of a holo drawn before the zone gives the lines it carries, each read as JSON and none of its keys checked; a line that is not JSON is carried as a problem', () => {
  const lines = ['{"name":"A","kind":"card","x":20,"y":20,"width":185,"height":58}', '{"kind":"arrow","from":"A","to":"F","label":"becomes","bends":[[300,40]]}', '{"whatever":"a drawer saved"}'];
  assert.deepEqual(readSvgPositions(svgWith(placesWith(...lines)), 'topic.svg'), readJsonLines(lines));
  const { problems } = readSvgPositions(svgWith(placesWith('{"name":"A","kind":"card","x":1,"y":2,"width":3}', '{"name":"B","kind":"card","x":1')), 'topic.svg');
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^line 2 of the positions: it is not JSON/);
});

test('an SVG without positions, or of another version, is refused, saying why', () => {
  const refused = (svg, expected) => assert.throws(() => readSvgPositions(svg, 'topic.svg'), (error) => error instanceof Refusal && expected.test(error.message));
  refused('<svg><rect/></svg>', /holo did not draw over topic\.svg, .*\n- it carries no positions, and the text has no zone to take them from: the zone was taken away from the text, or another program than draw\.mjs drew it/);
  refused(svgWith('<holo-places version="2">\n</holo-places>'), /- its positions are of version "2", draw\.mjs reads version 1/);
});
