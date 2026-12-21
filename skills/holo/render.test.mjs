import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { holo } from './holo.mjs';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderSvg, writePng } from './render.mjs';

const fontFaces = (svg) => svg.match(/@font-face \{ font-family: \w+;[^}]*\}/g) ?? [];
const textDrawing = (text, fontFamily) => ({
  elements: [{ id: 't', type: 'text', text, fontFamily, x: 0, y: 0, width: 100, height: 25, strokeColor: '#000000' }],
});

test('a checked drawing becomes an SVG in the same process, sized to what it holds', () => {
  const page = holo({ says: 'the Patatine are one row in MySQL', sources: ['db/schema.sql:42'] });
  page.card(0, 0, 300, 'MySQL row');
  const { svg, width, height } = renderSvg(page.drawingFor('topic.svg'));
  assert.ok(svg.startsWith('<svg '), svg.slice(0, 40));
  assert.ok(svg.includes('>MySQL row</text>'));
  assert.deepEqual([width, height], [340, 95]);
});

test('a drawing of Latin letters in the hand font carries the one Latin file of it and no Virgil', () => {
  const { svg } = renderSvg(textDrawing('Ciò che è già così', 5));
  const faces = fontFaces(svg);
  assert.equal(faces.length, 1, faces.map((face) => face.slice(0, 60)).join('\n'));
  assert.ok(faces[0].startsWith('@font-face { font-family: Excalifont; unicode-range: U+20-7e'));
});

test('a text asking for Virgil brings Virgil in', () => {
  const { svg } = renderSvg(textDrawing('ab', 1));
  assert.deepEqual(fontFaces(svg).map((face) => face.match(/font-family: (\w+)/)[1]), ['Virgil', 'Excalifont']);
});

test('a drawing with no text and a text in a font of the machine carry no font', () => {
  assert.deepEqual(fontFaces(renderSvg({ elements: [] }).svg), []);
  assert.deepEqual(fontFaces(renderSvg(textDrawing('ab', 3)).svg), []);
});

test('a letter of another group brings the file of that group, in the same order whatever the text order', () => {
  const greekThenLatin = fontFaces(renderSvg(textDrawing('αβ ab', 5)).svg);
  const latinThenGreek = fontFaces(renderSvg(textDrawing('ab αβ', 5)).svg);
  assert.equal(greekThenLatin.length, 2);
  assert.deepEqual(greekThenLatin, latinThenGreek);
});

test('a character no font file has is said with the character and its text, and the drawing is still written', () => {
  const written = mock.method(process.stderr, 'write', () => true);
  const { svg } = renderSvg(textDrawing('smile 😀 here', 5));
  written.mock.restore();
  const said = written.mock.calls.map((call) => call.arguments[0]).join('');
  assert.ok(said.includes('😀') && said.includes('U+1F600') && said.includes('smile 😀 here'), said);
  assert.ok(svg.includes('>smile 😀 here</text>'));
});

test('a card with a shape renders filled with its colour, as a card does, and a line of the page is not filled', () => {
  const filledWith = (options) => {
    const page = holo({ says: 'the Patatine are one row in MySQL', sources: ['db/schema.sql:42'] });
    page.card(0, 0, 200, 'db', options);
    return renderSvg(page.drawingFor('topic.svg')).svg.includes('fill="#5e2a4b"');
  };
  assert.equal(filledWith({ color: '#5e2a4b' }), true);
  for (const shape of ['diamond', 'cylinder', 'document', 'cloud']) assert.equal(filledWith({ color: '#5e2a4b', shape }), true, shape);
  const page = holo({ says: 'the Patatine are one row in MySQL', sources: ['db/schema.sql:42'] });
  page.line([0, 0], [100, 0], { color: '#5e2a4b' });
  assert.equal(renderSvg(page.drawingFor('topic.svg')).svg.includes('fill="#5e2a4b"'), false);
});

// A Chrome that is a script: it writes a 1x1 PNG where `--screenshot=` says, from where it runs, or ends with `exitCode`.
function fakeBrowser(directory, exitCode) {
  const browserPath = join(directory, 'fake-chrome');
  const tinyPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const body = exitCode === 0
    ? `require('node:fs').writeFileSync(process.argv.find((argument) => argument.startsWith('--screenshot=')).slice(13), Buffer.from('${tinyPng}', 'base64'));`
    : `process.exit(${exitCode});`;
  writeFileSync(browserPath, `#!${process.execPath}\n${body}\n`, { mode: 0o755 });
  return browserPath;
}

function writePngIn(directory, browserPath, pngPath) {
  const said = [];
  writePng(renderSvg({ elements: [] }), pngPath, { directory, environment: { HOLO_BROWSER: browserPath, PATH: '' }, stdout: (text) => said.push(text), stderr: () => {} });
  return said.join('');
}

test('when Chrome fails the line says the PNG as it was written on the command line, not its absolute path', () => {
  const directory = mkdtempSync(join(tmpdir(), 'holo-render-'));
  try {
    const said = writePngIn(directory, fakeBrowser(directory, 3), 'evolvo.png');
    assert.match(said, /^PNG not written: .*fake-chrome failed \(Command failed: .*fake-chrome .* --screenshot=evolvo\.png file:\/\/\S+\)\n$/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('the PNG is written in the directory the command is given, not in that of the process', () => {
  const directory = mkdtempSync(join(tmpdir(), 'holo-render-'));
  try {
    assert.equal(writePngIn(directory, fakeBrowser(directory, 0), 'evolvo.png'), 'evolvo.png\n');
    assert.ok(existsSync(join(directory, 'evolvo.png')));
    assert.ok(!existsSync(join(process.cwd(), 'evolvo.png')));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
