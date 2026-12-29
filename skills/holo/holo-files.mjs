// What a launch of draw.mjs finds of a holo on disk, whether it draws it or checks it: its text and, beside it, its SVG.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readSvgPositions } from './positions.mjs';
import { readZone } from './zone.mjs';

/**
 * The holo of the text at `textPath`, `base` its path without `.holo.md`, both from `directory`: `{ textPath, textName, text,
 * zone, svgPath, svg, svgPositions }`, the text and its zone as `readZone` gives them, the bytes of `<base>.svg`, undefined
 * when there is none, and the positions that SVG carries as `readSvgPositions` gives them, read only beside a text with no
 * zone, undefined otherwise.
 */
export function readHoloFiles({ textPath, base }, directory) {
  const at = (file) => path.resolve(directory, file);
  const svgPath = `${base}.svg`;
  const { text, zone } = readZone(readFileSync(at(textPath), 'utf8'));
  const svg = existsSync(at(svgPath)) ? readFileSync(at(svgPath)) : undefined;
  const svgPositions = zone === undefined && svg !== undefined ? readSvgPositions(svg.toString('utf8')) : undefined;
  return { textPath, textName: path.basename(textPath), text, zone, svgPath, svg, svgPositions };
}
