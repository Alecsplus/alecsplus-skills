// What every drawing of holo shows of the text it is drawn from, in one line under everything it holds, at its bottom right:
// its file name, so that whoever has only the drawing opens that text, and the code of what it said then (stamp.mjs).
// HUMAN_LINE is for the drawing: the line is no part of it, and is written tiny and in plain straight letters, not by hand, to say so.
import { SIGNATURE_GRAY } from './colors.mjs';
import { LINE_HEIGHT } from './sizes.mjs';
import { stampCode } from './stamp.mjs';
import { escapeXml } from './xml.mjs';

/** Fonts whoever looks already has: the SVG carries none of them, so which one is used changes with the machine. */
const SIGNATURE_FONT_FAMILY = 'Helvetica, Arial, "Liberation Sans", sans-serif';
/** How wide a letter is for a size of 1, on average and with room to spare: in those fonts a line goes from 0.43 to 0.56, the more the more capitals. */
const LETTER_WIDTH = 0.65;
/** How far under the middle of its letters a line stands, for a size of 1: half a capital of those fonts. */
const BASELINE_DROP = 0.35;
const SIGNATURE_SIZE = 6;
/** Between what the drawing holds and the line, so that the line never sticks to a box at its bottom right. */
const SIGNATURE_GAP = 8;

/**
 * What signs a drawing with the text `{ textName, drawn }`, its file name and the imprint of what it draws: its SVG `markup`
 * and the box `{ x, y, width, height }` it takes, one line of its letters `SIGNATURE_GAP` under the box
 * `[left, top, right, bottom]` of what the drawing holds, ending at its right side.
 */
export function signatureUnder([, , right, bottom], { textName, drawn }) {
  const words = `holo · ${textName} · ${stampCode(drawn)}`;
  const width = words.length * LETTER_WIDTH * SIGNATURE_SIZE;
  const height = LINE_HEIGHT * SIGNATURE_SIZE;
  const top = bottom + SIGNATURE_GAP;
  const baseline = top + height / 2 + BASELINE_DROP * SIGNATURE_SIZE;
  const markup = `<text x="${right}" y="${baseline}" font-family='${SIGNATURE_FONT_FAMILY}' font-size="${SIGNATURE_SIZE}" `
    + `fill="${SIGNATURE_GRAY}" text-anchor="end" xml:space="preserve">${escapeXml(words)}</text>`;
  return { x: right - width, y: top, width, height, markup };
}
