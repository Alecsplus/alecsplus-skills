import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positionsMarkup, readJsonLines, readPositions } from './positions.mjs';
import { Refusal } from './refusals.mjs';

const svgWith = (metadata) => `<svg xmlns="http://www.w3.org/2000/svg"><metadata>${metadata}</metadata><rect/></svg>`;
const placesWith = (...lines) => `<holo-places version="1">\n${lines.map((line) => `${line}\n`).join('')}</holo-places>`;

test('lines of JSON are read whatever keys they carry, blank lines skipped; a line that is not JSON is a problem by its number', () => {
  const lines = ['{"name":"A","kind":"card","x":1,"y":2,"width":3,"height":4}', '', '{"block":"store","anything":[1,2]}', '{"name":"B","kind":"card","x":1'];
  const { lines: read, problems } = readJsonLines(lines);
  assert.deepEqual(read.slice(0, 2), [{ name: 'A', kind: 'card', x: 1, y: 2, width: 3, height: 4 }, { block: 'store', anything: [1, 2] }]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^line 3 of the positions: it is not JSON/);
});

test('the lines a drawer gives are written in the SVG and read back as given, none of their keys checked, also with < and & in their words', () => {
  const lines = [{ name: 'A', kind: 'card', x: 20, y: 20, width: 185, height: 58 }, { kind: 'arrow', from: 'A', to: 'F', label: 'x <-> y & z', bends: [[300, 40]] }, { whatever: 'a drawer saved' }];
  const markup = positionsMarkup(lines);
  assert.doesNotMatch(markup.slice('<holo-places version="1">'.length, -'</holo-places>'.length), /[<&]/);
  assert.deepEqual(readPositions(svgWith(markup), 'topic.svg'), lines);
});

test('an SVG without positions, of another version, or with a line that is not JSON is refused, saying why, line by line', () => {
  const refused = (svg, expected) => assert.throws(() => readPositions(svg, 'topic.svg'), (error) => error instanceof Refusal && expected.test(error.message));
  refused('<svg><rect/></svg>', /holo did not draw over topic\.svg, .*\n- it carries no positions: draw\.mjs did not draw it/);
  refused(svgWith('<holo-places version="2">\n</holo-places>'), /- its positions are of version "2", draw\.mjs reads version 1/);
  refused(svgWith(placesWith('{"name":"A","kind":"card","x":1,"y":2,"width":3}', '{"name":"B","kind":"card","x":1')),
    /:\n- line 2 of the positions: it is not JSON [^\n]*\nmove it away/);
});
