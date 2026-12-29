// The zone of holo: what draw.mjs writes again at the bottom of a holo text at every drawing, the line of its stamp
// (stamp.mjs), which whoever reads the rendered markdown sees, and an HTML comment, which they do not and Claude reads with
// the text. The first line of the comment is the imprints of what was drawn: `drawn`, of the head and the blocks of the
// text (drawn-part.mjs), and `svg`, of the SVG written; then come the lines of the positions of the drawing, one object of
// JSON per line, which only the drawer reads (positions.mjs):
//   stamp 7f3a
//   <!-- holo: written by draw.mjs, do not edit
//   {"drawn":"<SHA-256 of the head and the blocks>","svg":"<SHA-256 of the SVG>"}
//   {"name":"A","kind":"card","x":20,"y":20,"width":185,"height":58}
//   -->
// The text is the only source of a holo: the zone is the only part of it draw.mjs writes, so every other byte stays as
// Claude wrote it.
import { createHash } from 'node:crypto';
import { drawnPartOf } from './drawn-part.mjs';
import { readJsonLines } from './positions.mjs';
import { Refusal } from './refusal.mjs';
import { STAMP_FORM, stampSaid } from './stamp.mjs';

const OPENING = '<!-- holo: written by draw.mjs, do not edit';
const CLOSING = '-->';
// The zone as `withZone` writes it, with the line break before it: what is left around it is the text as it was. The line of
// its stamp may be missing, as in a holo drawn before the stamp, or have blanks after it, as whoever formats the markdown leaves.
const ZONE = new RegExp(`\\n(?:(${STAMP_FORM})\\s*\\n)?${OPENING.replace(/[.]/g, '\\.')}\\n([\\s\\S]*?)\\n${CLOSING}(?:\\n|$)`, 'g');

const imprintOf = (written) => createHash('sha256').update(written).digest('hex');
/** The imprint of what of the text `text` (as `readZone` gives it) is drawn. */
export const drawnImprintOf = (text) => imprintOf(drawnPartOf(text));
// In a line of JSON a `>` stands only inside a string, where \u003e is the same character to JSON.parse: so no line
// closes the comment of the zone before its end, whatever words a label or a name holds.
const zoneSafe = (line) => line.replace(/>/g, '\\u003e');

/** The imprints of the first line of a zone, `{ drawn, svg }`, or undefined when `line` is not that. */
function imprintsIn(line) {
  let imprints;
  try {
    imprints = JSON.parse(line);
  } catch {
    imprints = undefined;
  }
  return typeof imprints?.drawn === 'string' && typeof imprints?.svg === 'string' ? { drawn: imprints.drawn, svg: imprints.svg } : undefined;
}

/**
 * Throws the Refusal of the zone of the text at `textPath`, listing `problems`, when there is any: the text is not drawn
 * again, since the places given in the command would be lost.
 */
export function assertZoneReads(textPath, problems) {
  if (problems.length > 0) {
    throw new Refusal(`holo did not draw ${textPath} again, so no place given in the command is lost: its zone does not read:\n${problems.map((problem) => `- ${problem}`).join('\n')}\n`
      + 'fix the zone at the bottom of the text, or take it and the SVG beside the text away to draw the text from nothing');
  }
}

/**
 * What a zone says, `{ stamp, drawn, svg, lines, problems }`, from the line of its stamp and the lines inside its comment; a
 * Refusal naming `textPath` when its imprints do not read, listing the lines that do not either.
 */
function zoneOf(stamp, [first, ...written], textPath) {
  const imprints = imprintsIn(first);
  const { lines, problems } = readJsonLines(written);
  assertZoneReads(textPath, imprints === undefined ? ['its first line is not the imprints draw.mjs writes', ...problems] : []);
  return { stamp, ...imprints, lines, problems };
}

// The text around the zone `found` (a match of `ZONE`), the zone taken out: what is written right after it starts on a
// line of its own, as the line break the zone took away from the last line before it would have been.
function withoutZone(markdown, found) {
  const before = markdown.slice(0, found.index);
  const after = markdown.slice(found.index + found[0].length);
  const joined = after !== '' && !before.endsWith('\n');
  return `${before}${joined ? '\n' : ''}${after}`;
}

/**
 * The holo text `markdown` (at `textPath`, named in refusals) as `{ text, zone }`: `text` all of it but its zone, byte for
 * byte (what is written right after the zone, when the line before it has no line break, on a line of its own), and `zone` undefined when it has none, else `{ stamp, drawn, svg, lines, problems }`: the line of its stamp as the text has it, undefined when it has none, the imprints, and the lines of the
 * positions as `readJsonLines` gives them, none of their keys checked, with the problems of those that are not JSON,
 * refused with those of the drawers, all at once. Of two zones the last is read, the one draw.mjs wrote at the bottom;
 * the other stays in `text`. Throws a Refusal when the imprints of the zone do not read.
 */
export function readZone(markdown, textPath) {
  const found = [...markdown.matchAll(ZONE)].at(-1);
  return found === undefined ? { text: markdown, zone: undefined } : { text: withoutZone(markdown, found), zone: zoneOf(found[1], found[2].split('\n'), textPath) };
}

/** Whether the zone `zone` (as `readZone` gives it) was written for the head and the blocks of the text `text` (as `readZone` gives it), whatever its prose says. */
export function isZoneOfText(zone, text) {
  return zone.drawn === drawnImprintOf(text);
}

/** Whether the line of the stamp of the zone `zone` (as `readZone` gives it) is the one of its imprint. */
export function isStampLineOfZone(zone) {
  return zone.stamp === stampSaid(zone.drawn);
}

/** Whether the zone `zone` (as `readZone` gives it) was written for the SVG `svg`, its bytes as the file holds them: one byte changed makes it not. */
export function isZoneOfSvg(zone, svg) {
  return zone.svg === imprintOf(svg);
}

/** The text `text` (as `readZone` gives it) with, at the bottom, the zone of the SVG `svg` drawn from it and of the lines of its positions `lines`. */
export function withZone(text, svg, lines) {
  const drawn = drawnImprintOf(text);
  const imprints = JSON.stringify({ drawn, svg: imprintOf(svg) });
  return `${text}\n${[stampSaid(drawn), OPENING, imprints, ...lines.map((line) => zoneSafe(JSON.stringify(line))), CLOSING].join('\n')}\n`;
}
