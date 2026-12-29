// What a launch of draw.mjs finds of a holo on disk, whether it draws it or checks it: its text and, beside it, its SVG.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readZone } from './zone.mjs';

/**
 * The holo of the text at `textPath`, `base` its path without `.holo.md`, both from `directory`: `{ textPath, textName, text,
 * zone, svgPath, svg }`, the text and its zone as `readZone` gives them, and the bytes of `<base>.svg`, undefined when there
 * is none. Throws the Refusal of `readZone`.
 */
export function readHoloFiles({ textPath, base }, directory) {
  const at = (file) => path.resolve(directory, file);
  const svgPath = `${base}.svg`;
  const { text, zone } = readZone(readFileSync(at(textPath), 'utf8'), textPath);
  const svg = existsSync(at(svgPath)) ? readFileSync(at(svgPath)) : undefined;
  return { textPath, textName: path.basename(textPath), text, zone, svgPath, svg };
}
