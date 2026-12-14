// The fonts an SVG carries inside itself: only the files of the fonts its texts use, in base64, so the SVG shows the same on any machine.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VIRGIL_FAMILY = 1;
const HAND_FAMILY = 5;
const VENDOR_DIRECTORY = path.join(path.dirname(fileURLToPath(import.meta.url)), 'vendor');
const FONT_FAMILIES = { 1: 'Virgil, Excalifont, cursive', 2: 'Helvetica, Arial, sans-serif', 3: '"Cascadia Code", monospace', 5: 'Excalifont, Virgil, cursive' };
// Excalifont comes split by unicode range, as Excalidraw ships it (vendor/excalifont/<hash>.woff2).
const EXCALIFONT_RANGES = {
  a88b72a24fb54c9f94e3b5fdaa7481c9: 'U+20-7e,U+a0-a3,U+a5-a6,U+a8-ab,U+ad-b1,U+b4,U+b6-b8,U+ba-ff,U+131,U+152-153,U+2bc,U+2c6,U+2da,U+2dc,U+304,U+308,U+2013-2014,U+2018-201a,U+201c-201e,U+2020,U+2022,U+2024-2026,U+2030,U+2039-203a,U+20ac,U+2122,U+2212',
  be310b9bcd4f1a43f571c46df7809174: 'U+100-130,U+132-137,U+139-149,U+14c-151,U+154-17e,U+192,U+1fc-1ff,U+218-21b,U+237,U+1e80-1e85,U+1ef2-1ef3,U+2113',
  b9dcf9d2e50a1eaf42fc664b50a3fd0d: 'U+400-45f,U+490-491,U+2116',
  '41b173a47b57366892116a575a43e2b6': 'U+37e,U+384-38a,U+38c,U+38e-393,U+395-3a1,U+3a3-3a8,U+3aa-3cf,U+3d7',
  '3f2c5db56cc93c5a6873b1361d730c16': 'U+2c7,U+2d8-2d9,U+2db,U+2dd,U+302,U+306-307,U+30a-30c,U+326-328,U+212e,U+2211,U+fb01-fb02',
  '349fac6ca4700ffec595a7150a0d1e1d': 'U+462-463,U+472-475,U+4d8-4d9,U+4e2-4e3,U+4e6-4e9,U+4ee-4ef',
  '623ccf21b21ef6b3a0d87738f77eb071': 'U+300-301,U+303',
};

const GROUPS = Object.entries(EXCALIFONT_RANGES).map(([hash, range]) => ({
  hash,
  range,
  spans: range.split(',').map((span) => span.slice('U+'.length).split('-').map((hex) => parseInt(hex, 16))).map(([first, last = first]) => [first, last]),
}));

function groupOf(character) {
  const codePoint = character.codePointAt(0);
  return GROUPS.find(({ spans }) => spans.some(([first, last]) => codePoint >= first && codePoint <= last));
}

function fontFace(family, file, range) {
  const data = readFileSync(path.join(VENDOR_DIRECTORY, file)).toString('base64');
  return `@font-face { font-family: ${family};${range ? ` unicode-range: ${range};` : ''} src: url(data:font/woff2;base64,${data}) format("woff2"); }`;
}

/** The CSS `font-family` value of a text with Excalidraw's `fontFamily` number (the hand font when the number is not one it knows). */
export function cssFontFamily(fontFamily) {
  return FONT_FAMILIES[fontFamily] || FONT_FAMILIES[HAND_FAMILY];
}

/**
 * The @font-face rules a drawing needs, for its `texts` (elements with `text` and `fontFamily`): Virgil when a text asks for it,
 * and each file of the hand font that holds a character of a text drawn in Virgil or the hand font (one falls back on the other),
 * always in the order of the files in EXCALIFONT_RANGES, so the same drawing gives the same rules.
 * `{ css, uncovered }`: the rules, and `{ character, text }` for each character a text has that no file carries, once per text.
 */
export function embeddedFonts(texts) {
  const handTexts = texts.filter(({ fontFamily }) => cssFontFamily(fontFamily).includes('Excalifont'));
  const needed = new Set();
  const uncovered = [];
  for (const { text } of handTexts) {
    const characters = new Set(text.replaceAll('\n', ''));
    for (const character of characters) {
      const group = groupOf(character);
      if (group) needed.add(group.hash);
      else uncovered.push({ character, text });
    }
  }
  const virgil = texts.some(({ fontFamily }) => fontFamily === VIRGIL_FAMILY) ? [fontFace('Virgil', 'Virgil-Regular.woff2')] : [];
  const hand = GROUPS.filter(({ hash }) => needed.has(hash)).map(({ hash, range }) => fontFace('Excalifont', `excalifont/${hash}.woff2`, range));
  return { css: [...virgil, ...hand].join(''), uncovered };
}

/** The sentence that says a character of a text has no glyph in any font of the SVG. */
export function uncoveredSentence({ character, text }) {
  const code = `U+${character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
  return `no font file has "${character}" (${code}), in the text "${text}"`;
}
