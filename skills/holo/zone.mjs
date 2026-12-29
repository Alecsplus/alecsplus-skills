// The zone of holo: what draw.mjs writes again at the bottom of a holo text at every drawing, the line of its stamp
// (stamp.mjs), which whoever reads the rendered markdown sees, and an HTML comment, which they do not and Claude reads with
// the text. The first line of the comment is the imprints of what was drawn: `drawn`, of the head and the blocks of the
// text (drawn-part.mjs), `svg`, of the SVG written, and `positions`, of the lines that follow it; those are the positions of
// the drawing, one object of JSON per line, which only the drawer reads (positions.mjs):
//   stamp 7f3a
//   <!-- holo: written by draw.mjs, do not edit
//   {"drawn":"<SHA-256 of the head and the blocks>","svg":"<SHA-256 of the SVG>","positions":"<SHA-256 of the lines below>"}
//   {"name":"A","kind":"card","x":20,"y":20,"width":185,"height":58}
//   -->
// The text is the only source of a holo: the zone is the only part of it draw.mjs writes, so every other byte stays as
// Claude wrote it. A line of the zone may end with blanks, or as Windows ends it, as whoever saves the markdown leaves it,
// and a new zone ends its lines as the text does.
import { createHash } from 'node:crypto';
import { drawnPartOf } from './drawn-part.mjs';
import { readJsonLines } from './positions.mjs';
import { Refusal } from './refusal.mjs';
import { STAMP_FORM, stampSaid } from './stamp.mjs';

const OPENING = '<!-- holo: written by draw.mjs, do not edit';
const CLOSING = '-->';
// The zone as `withZone` writes it, with the line break before it: what is left around it is the text as it was. The line of
// its stamp may be missing, as in a holo drawn before the stamp.
const LINE_BREAK = '\\r?\\n';
const LINE_END = `[ \\t]*${LINE_BREAK}`;
const STAMP_LINE = `(?:(${STAMP_FORM})\\s*\\n)?`;
const OPENING_FORM = OPENING.replace(/[.]/g, '\\.');
const CLOSING_LINE = `${CLOSING}[ \\t]*(?:${LINE_BREAK}|$)`;
const ZONE = new RegExp(`${LINE_BREAK}${STAMP_LINE}${OPENING_FORM}${LINE_END}([\\s\\S]*?)${LINE_END}${CLOSING_LINE}`, 'g');
// What a zone whose opening line was changed by hand, no longer read by `ZONE`, looks like: the same, with another line
// that opens a comment and does not close it, over lines that are each an object of JSON.
const LEFTOVER = new RegExp(`${LINE_BREAK}${STAMP_LINE}(?!${OPENING_FORM}${LINE_END})<!--(?:(?!${CLOSING}).)*${LINE_END}(\\{.*\\}(?:${LINE_END}\\{.*\\})*)${LINE_END}${CLOSING_LINE}`, 'g');

// The lines inside the comment of a zone, as holo wrote them: none of its own ends with a blank.
const zoneLinesOf = (inside) => inside.split('\n').map((line) => line.trimEnd());
const lineBreakOf = (markdown) => (markdown.includes('\r\n') ? '\r\n' : '\n');
const imprintOf = (written) => createHash('sha256').update(written).digest('hex');
/** The imprint of what of the text `text` (as `readZone` gives it) is drawn. */
export const drawnImprintOf = (text) => imprintOf(drawnPartOf(text));
// In a line of JSON a `>` stands only inside a string, where \u003e is the same character to JSON.parse: so no line
// closes the comment of the zone before its end, whatever words a label or a name holds.
const zoneSafe = (line) => line.replace(/>/g, '\\u003e');

const imprintOfPositions = (written) => imprintOf(written.join('\n'));

/**
 * The imprints of the first line of a zone, `{ drawn, svg, positions }`, or undefined when `line` is not that; `positions` is
 * undefined in a zone saved before the positions had an imprint.
 */
function imprintsIn(line) {
  let imprints;
  try {
    imprints = JSON.parse(line);
  } catch {
    imprints = undefined;
  }
  const { drawn, svg, positions } = imprints ?? {};
  const isWritten = typeof drawn === 'string' && typeof svg === 'string' && ['string', 'undefined'].includes(typeof positions);
  return isWritten ? { drawn, svg, positions } : undefined;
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
 * What a zone says, `{ stamp, drawn, svg, positions, lines, problems }`, from the line of its stamp and the lines inside its
 * comment: `problems` first the imprints that do not read, which are then not there, or the positions that are not those of
 * their imprint, changed outside holo, then one for each line that does not read.
 */
function zoneOf(stamp, [first, ...written]) {
  const imprints = imprintsIn(first);
  const { lines, problems } = readJsonLines(written);
  const areChanged = imprints?.positions !== undefined && imprints.positions !== imprintOfPositions(written);
  return {
    stamp,
    ...imprints,
    lines,
    problems: [
      ...(imprints === undefined ? ['its first line is not the imprints draw.mjs writes'] : []),
      ...(areChanged ? ['its positions are not the ones draw.mjs wrote'] : []),
      ...problems,
    ],
  };
}

// The text around what was `found` (a match of `ZONE` or of `LEFTOVER`), that taken out: what is written right after it
// starts on a line of its own, as the line break taken away from the last line before it would have been.
function without(markdown, found) {
  const before = markdown.slice(0, found.index);
  const after = markdown.slice(found.index + found[0].length);
  const joined = after !== '' && !before.endsWith('\n');
  return `${before}${joined ? lineBreakOf(markdown) : ''}${after}`;
}

// Whether what `LEFTOVER` found is surely a zone holo wrote, and no prose: its lines read whole and their positions are
// those of their imprint, byte for byte.
function isLeftover([, stamp, written]) {
  const zone = zoneOf(stamp, zoneLinesOf(written));
  return zone.problems.length === 0 && arePositionsImprinted(zone);
}

// The text `markdown` with what is left of the zones whose opening line was changed taken out, the last first, so that
// the places of those before it still hold.
const withoutLeftovers = (markdown) => [...markdown.matchAll(LEFTOVER)].filter(isLeftover).reduceRight(without, markdown);

/**
 * The holo text `markdown` as `{ text, zone }`: `text` all of it but its zone and what is left of a zone whose opening
 * line was changed by hand (with the line of its stamp: the next drawing has the only one), byte for
 * byte (what is written right after the zone, when the line before it has no line break, on a line of its own), and `zone`
 * undefined when it has none, else `{ stamp, drawn, svg, positions, lines, problems }`: the line of its stamp as the text has
 * it, undefined when it has none, the imprints, and the lines of the positions as `readJsonLines` gives them, none of their
 * keys checked, with the problems of the imprints, when they do not read or are not of these positions, and of the lines that
 * are not JSON, refused with those of the drawers, all at once. Of two zones the last is read, the one draw.mjs wrote at the
 * bottom; the other stays in `text`.
 */
export function readZone(markdown) {
  const found = [...markdown.matchAll(ZONE)].at(-1);
  const rest = found === undefined ? markdown : without(markdown, found);
  return { text: withoutLeftovers(rest), zone: found && zoneOf(found[1], zoneLinesOf(found[2])) };
}

/** Whether the zone `zone` (as `readZone` gives it) was written for the head and the blocks of the text `text` (as `readZone` gives it), whatever its prose says. */
export function isZoneOfText(zone, text) {
  return zone.drawn === drawnImprintOf(text);
}

/** Whether the line of the stamp of the zone `zone` (as `readZone` gives it) is the one of its imprint. */
export function isStampLineOfZone(zone) {
  return zone.stamp === stampSaid(zone.drawn);
}

/** Whether the zone `zone` (as `readZone` gives it) has the imprint of its positions: with none, nobody can say whether they were changed outside holo. */
export function arePositionsImprinted(zone) {
  return zone.positions !== undefined;
}

/** Whether the zone `zone` (as `readZone` gives it) was written for the SVG `svg`, its bytes as the file holds them: one byte changed makes it not. */
export function isZoneOfSvg(zone, svg) {
  return zone.svg === imprintOf(svg);
}

/** The text `text` (as `readZone` gives it) with, at the bottom, the zone of the SVG `svg` drawn from it and of the lines of its positions `lines`. */
export function withZone(text, svg, lines) {
  const drawn = drawnImprintOf(text);
  const written = lines.map((line) => zoneSafe(JSON.stringify(line)));
  const imprints = JSON.stringify({ drawn, svg: imprintOf(svg), positions: imprintOfPositions(written) });
  return [text, stampSaid(drawn), OPENING, imprints, ...written, CLOSING, ''].join(lineBreakOf(text));
}
