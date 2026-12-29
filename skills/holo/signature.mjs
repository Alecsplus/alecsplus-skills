// What every drawing of holo shows of the text it is drawn from, under everything it holds, at its bottom right: its file
// name, so that whoever has only the drawing opens that text, and a small round stamp with the code of what it said then
// (stamp.mjs).
import { DASHED_GRAY } from './colors.mjs';
import { LINE_HEIGHT, measure } from './sizes.mjs';
import { stampCode } from './stamp.mjs';

const SIGNATURE_SIZE = 12;
const SIGNATURE_GAP = 8;
const STAMP_DIAMETER = 40;

/** A line of the signature, centred on the height `middle`, its `textAlign` ('center' or 'right') at `anchor`. */
function signatureLine(text, anchor, middle, textAlign) {
  const { width, height } = measure(text, SIGNATURE_SIZE);
  return {
    type: 'text', x: anchor - { center: width / 2, right: width }[textAlign], y: middle - height / 2, width, height,
    text, fontSize: SIGNATURE_SIZE, lineHeight: LINE_HEIGHT, textAlign, strokeColor: DASHED_GRAY,
  };
}

/**
 * The elements that sign and stamp a drawing with the text `{ textName, drawn }`, its file name and the imprint of what it
 * draws: under the box `[left, top, right, bottom]` of what the drawing holds, the stamp ending at its right side.
 */
export function signatureUnder([, , right, bottom], { textName, drawn }) {
  const top = bottom + SIGNATURE_GAP;
  const middle = top + STAMP_DIAMETER / 2;
  const left = right - STAMP_DIAMETER;
  const ring = {
    type: 'ellipse', x: left, y: top, width: STAMP_DIAMETER, height: STAMP_DIAMETER,
    strokeColor: DASHED_GRAY, backgroundColor: 'transparent', strokeWidth: 1, strokeStyle: 'solid', roughness: 1, seed: 1,
  };
  return [
    ring,
    signatureLine(stampCode(drawn), left + STAMP_DIAMETER / 2, middle, 'center'),
    signatureLine(`holo · ${textName}`, left - SIGNATURE_GAP, middle, 'right'),
  ];
}
