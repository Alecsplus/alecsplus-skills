// What every drawing of holo shows of the text it is drawn from, under everything it holds, at its bottom right: its file
// name, so that whoever has only the drawing opens that text, and a small round stamp with the code of what it said then
// (stamp.mjs).
// HUMAN_LINE is for the drawing: the signature and the stamp are no part of it, and are written as a computer writes to say so.
import { SIGNATURE_GRAY } from './colors.mjs';
import { stampCode } from './stamp.mjs';
import { escapeXml } from './xml.mjs';

/** Fonts whoever looks already has: the SVG carries none of them, so which one is used changes with the machine. */
const COMPUTER_FONT_FAMILY = 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace';
/** How wide a letter is for a size of 1: a little more than in the widest of those fonts, where they go from 0.55 to 0.62. */
const LETTER_WIDTH = 0.65;
/** How far under the middle of its letters a line stands, for a size of 1: half a capital of those fonts. */
const BASELINE_DROP = 0.35;
const SIGNATURE_SIZE = 10;
const CODE_SIZE = 9;
const STAMP_RADIUS = 14;
const DRAWING_GAP = 8;
const STAMP_GAP = 6;

/** A line of `text`, its letters centred on the height `middle`, its `textAnchor` ('middle' or 'end') at `x`. */
const lineMarkup = (text, x, middle, size, textAnchor) => `<text x="${x}" y="${middle + BASELINE_DROP * size}" font-size="${size}" `
  + `text-anchor="${textAnchor}" xml:space="preserve">${escapeXml(text)}</text>`;

/**
 * What signs and stamps a drawing with the text `{ textName, drawn }`, its file name and the imprint of what it draws: its
 * SVG `markup` and the box `{ x, y, width, height }` it takes, under the box `[left, top, right, bottom]` of what the drawing
 * holds, the stamp ending at its right side.
 */
export function signatureUnder([, , right, bottom], { textName, drawn }) {
  const signature = `holo · ${textName}`;
  const y = bottom + DRAWING_GAP;
  const middle = y + STAMP_RADIUS;
  const centre = right - STAMP_RADIUS;
  const signatureEnd = centre - STAMP_RADIUS - STAMP_GAP;
  const x = signatureEnd - signature.length * LETTER_WIDTH * SIGNATURE_SIZE;
  const markup = `<g font-family='${COMPUTER_FONT_FAMILY}' fill="${SIGNATURE_GRAY}">`
    + `<circle cx="${centre}" cy="${middle}" r="${STAMP_RADIUS}" stroke="${SIGNATURE_GRAY}" stroke-width="1" fill="none"/>`
    + `${lineMarkup(stampCode(drawn), centre, middle, CODE_SIZE, 'middle')}${lineMarkup(signature, signatureEnd, middle, SIGNATURE_SIZE, 'end')}</g>`;
  return { x, y, width: right - x, height: 2 * STAMP_RADIUS, markup };
}
