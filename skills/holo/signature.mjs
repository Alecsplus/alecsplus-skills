// What every drawing of holo says of the text it is drawn from, under everything it holds, at its bottom right, so that
// whoever has only the drawing opens that text.
import { DASHED_GRAY } from './colors.mjs';
import { LINE_HEIGHT, measure } from './sizes.mjs';
import { escapeXml } from './xml.mjs';

const SIGNATURE_SIZE = 12;
const SIGNATURE_GAP = 8;

const signatureWords = (textName) => `holo · ${textName}`;

/** The text element that signs a drawing with the text named `textName`: under the box `[left, top, right, bottom]` of what it holds, ending at its right side. */
export function signatureUnder([, , right, bottom], textName) {
  const words = signatureWords(textName);
  const { width, height } = measure(words, SIGNATURE_SIZE);
  return {
    type: 'text', x: right - width, y: bottom + SIGNATURE_GAP, width, height,
    text: words, fontSize: SIGNATURE_SIZE, lineHeight: LINE_HEIGHT, textAlign: 'right', strokeColor: DASHED_GRAY,
  };
}

/** Whether the SVG `svg`, as `renderSvg` (render.mjs) writes it, is signed with the text named `textName`: the signature is the last it draws. */
export const isSigned = (svg, textName) => svg.includes(`>${escapeXml(signatureWords(textName))}</text></g></svg>`);
