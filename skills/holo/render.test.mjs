import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { holo } from './holo.mjs';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderSvg, writePng } from './render.mjs';
import { Refusal } from './refusals.mjs';
import { named } from './things-for-tests.mjs';

const fontFaces = (svg) => svg.match(/@font-face \{ font-family: \w+;[^}]*\}/g) ?? [];
const newPage = () => holo({ says: 'the Patatine are one row in MySQL', sources: ['db/schema.sql:42'] });
const wordlessDrawing = () => {
  const page = newPage();
  page.line([0, 0], [100, 0]);
  return page.drawingFor('topic.svg');
};
const textDrawing = (text) => {
  const page = newPage();
  page.text(0, 0, text);
  return page.drawingFor('topic.svg');
};

test('a checked drawing becomes an SVG in the same process, sized to what it holds', () => {
  const page = newPage();
  page.card(0, 0, 300, 'MySQL row', { thing: named('A') });
  const { svg, width, height } = renderSvg(page.drawingFor('topic.svg'));
  assert.ok(svg.startsWith('<svg '), svg.slice(0, 40));
  assert.ok(svg.includes('>MySQL row</text>'));
  assert.deepEqual([width, height], [340, 95]);
});

// The viewBox of an SVG, and where its signature stands: its right end, its baseline and its size.
const boxOfSvg = (svg) => svg.match(/viewBox="([^"]*)"/)[1].split(' ').map(Number);
const signatureIn = (svg) => svg.match(/<text x="([^"]*)" y="([^"]*)" [^>]*font-size="(\d+)"[^>]*>holo · [^<]*<\/text><\/svg>$/).slice(1).map(Number);

test('a drawing of a text is signed at its bottom right, under everything: the page grows down by one tiny line and nothing moves', () => {
  const drawn = (textName) => {
    const page = holo({ says: 'the Patatine are one row in MySQL', sources: ['db/schema.sql:42'], signed: textName && { textName, drawn: 'a'.repeat(64) } });
    page.card(0, 0, 300, 'MySQL row', { thing: named('A') });
    return renderSvg(page.drawingFor('store.svg'));
  };
  const [plain, signed] = [drawn(), drawn('store.holo.md')];
  assert.ok(signed.svg.includes('>holo · store.holo.md · aaaa</text>'));
  const [anchor, baseline, size] = signatureIn(signed.svg);
  assert.equal(anchor, 300);
  // The card ends at 55: the line stands 8 under it.
  assert.ok(baseline - size / 2 > 55 + 8, `baseline ${baseline}, size ${size}`);
  // 8 of room and a line 7.5 high, and each page is rounded up to whole pixels.
  assert.equal(signed.width, plain.width);
  assert.ok(Math.abs(signed.height - plain.height - 15.5) < 1, `${plain.height} then ${signed.height}`);
  assert.ok(baseline < boxOfSvg(signed.svg)[1] + signed.height);
});

test('a signature wider than its drawing makes the page wider on the left, so it is read whole', () => {
  const page = holo({ says: 'the Patatine are one row in MySQL', sources: ['db/schema.sql:42'], signed: { textName: 'where-the-orders-of-the-till-go-at-night.holo.md', drawn: 'a'.repeat(64) } });
  page.line([0, 0], [100, 0]);
  const { svg, width } = renderSvg(page.drawingFor('topic.svg'));
  const [left] = boxOfSvg(svg);
  const [anchor, , size] = signatureIn(svg);
  assert.equal(anchor, 100);
  assert.ok(left < anchor - 50 * size * 0.55 && left + width > anchor, `left ${left}, width ${width}`);
});

test('a name of a text with a letter the hand font has not is signed with nothing said: the signature is not written by hand', () => {
  const page = holo({ says: 'the Patatine are one row in MySQL', sources: ['db/schema.sql:42'], signed: { textName: 'パン.holo.md', drawn: 'a'.repeat(64) } });
  page.line([0, 0], [100, 0]);
  const said = [];
  const { svg } = renderSvg(page.drawingFor('topic.svg'), { stderr: (text) => said.push(text) });
  assert.ok(svg.includes('>holo · パン.holo.md · aaaa</text>'));
  assert.deepEqual([said, fontFaces(svg)], [[], []]);
});

test('a drawing of Latin letters carries the one Latin file of the hand font, and its text asks for it', () => {
  const { svg } = renderSvg(textDrawing('Ciò che è già così'));
  const faces = fontFaces(svg);
  assert.equal(faces.length, 1, faces.map((face) => face.slice(0, 60)).join('\n'));
  assert.ok(faces[0].startsWith('@font-face { font-family: Excalifont; unicode-range: U+20-7e'));
  assert.ok(svg.includes("font-family='Excalifont, Virgil, cursive'"));
});

test('a drawing with no text carries no font', () => {
  assert.deepEqual(fontFaces(renderSvg(wordlessDrawing()).svg), []);
});

test('a drawing with no element stops, with an error that is not a refusal', () => {
  assert.throws(() => renderSvg(newPage().drawingFor('topic.svg')), (error) => !(error instanceof Refusal) && error.message.includes('no element'));
});

test('a letter of another group brings the file of that group, in the same order whatever the text order', () => {
  const greekThenLatin = fontFaces(renderSvg(textDrawing('αβ ab')).svg);
  const latinThenGreek = fontFaces(renderSvg(textDrawing('ab αβ')).svg);
  assert.equal(greekThenLatin.length, 2);
  assert.deepEqual(greekThenLatin, latinThenGreek);
});

test('a character no font file has is said with the character and its text, and the drawing is still written', () => {
  const written = mock.method(process.stderr, 'write', () => true);
  const { svg } = renderSvg(textDrawing('smile 😀 here'));
  written.mock.restore();
  const said = written.mock.calls.map((call) => call.arguments[0]).join('');
  assert.ok(said.includes('😀') && said.includes('U+1F600') && said.includes('smile 😀 here'), said);
  assert.ok(svg.includes('>smile 😀 here</text>'));
});

test('a card with a shape renders filled with its colour, as a card does, and a line of the page is not filled', () => {
  const filledWith = (options) => {
    const page = newPage();
    page.card(0, 0, 200, 'db', { ...options, thing: named('A') });
    return renderSvg(page.drawingFor('topic.svg')).svg.includes('fill="#5e2a4b"');
  };
  assert.equal(filledWith({ color: '#5e2a4b' }), true);
  for (const shape of ['diamond']) assert.equal(filledWith({ color: '#5e2a4b', shape }), true, shape);
  const page = newPage();
  page.line([0, 0], [100, 0], { color: '#5e2a4b' });
  assert.equal(renderSvg(page.drawingFor('topic.svg')).svg.includes('fill="#5e2a4b"'), false);
});

test('an element of a type holo does not draw stops the drawing and says the type, with an error that is not a refusal', () => {
  const drawing = textDrawing('ab');
  drawing.elements[0].type = 'diamond';
  assert.throws(() => renderSvg(drawing), (error) => !(error instanceof Refusal) && error.message.includes('"diamond"'));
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
  writePng(renderSvg(wordlessDrawing()), pngPath, { directory, environment: { HOLO_BROWSER: browserPath, PATH: '' }, stdout: (text) => said.push(text), stderr: () => {} });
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
