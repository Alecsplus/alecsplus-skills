// The positions of a drawing as the command carries them from one drawing to the next: lines of JSON, one object per
// line, which only the drawer of the block reads (flowchart-positions.mjs for a flowchart). The command checks that each
// line is JSON and no key of it, so a new drawer saves what it needs without changing the command; to the lines of a
// block with a title it adds the key `block`, its title, after a line of where the block stands (blocks.mjs). A drawer says which of its lines it
// does not read and why; the command says where the line is (`lineProblem`).
// They live in the zone of holo at the bottom of the text (zone.mjs). A holo drawn before the zone carried the same lines
// in the <metadata> of its SVG, between `<holo-places version="1">` and `</holo-places>`: they are read from there once,
// and the zone takes them (`readSvgPositions`).
import { Refusal } from './refusals.mjs';

const SVG_VERSION = '1';
const SVG_PLACES = /<holo-places version="([^"]*)">\n([\s\S]*?)<\/holo-places>/;

/** A problem of the line `number` of the positions (blank lines not counted), said with where it is. */
export const lineProblem = (number, problem) => `line ${number} of the positions: ${problem}`;

function readJsonLine(text, number) {
  let read;
  try {
    read = { number, line: JSON.parse(text) };
  } catch (error) {
    read = { problem: lineProblem(number, `it is not JSON (${error.message})`) };
  }
  return read;
}

/**
 * The lines `lines` (blank ones skipped) read as JSON: `{ lines, problems }`, `lines` those read, in order, each
 * `{ number, line }` with its number among the lines of the positions and the object it holds, and `problems` one
 * `line N of the positions: it is not JSON (…)` for each line that is not. No key is checked: what a line says is its
 * drawer's.
 */
export function readJsonLines(lines) {
  const read = lines.filter((line) => line.trim() !== '').map((line, index) => readJsonLine(line, index + 1));
  return { lines: read.filter(({ problem }) => problem === undefined), problems: read.map(({ problem }) => problem).filter(Boolean) };
}

/**
 * Throws the Refusal of the positions an SVG at `svgPath` carried before the zone, listing `problems`, when there is any:
 * the SVG is not drawn over, since the places given in the command would be lost.
 */
export function assertSvgPositionsRead(svgPath, problems) {
  if (problems.length > 0) {
    throw new Refusal(`holo did not draw over ${svgPath}, so no place given in the command is lost:\n${problems.map((problem) => `- ${problem}`).join('\n')}\n`
      + 'move it away to draw the text from nothing, or fix its positions');
  }
}

/**
 * The lines of the positions a holo drawn before the zone carried in its SVG `svg` (at `svgPath`, named in refusals),
 * `{ lines, problems }` as `readJsonLines` gives them: the problems are refused with those of the drawer, all at once.
 * Throws a Refusal when the SVG carries none (its text has lost the zone, or render.mjs or another program drew it), or of a version draw.mjs does not read.
 * Read only beside a text with no zone, so the Refusal says so.
 */
export function readSvgPositions(svg, svgPath) {
  const found = SVG_PLACES.exec(svg);
  const known = found !== null && found[1] === SVG_VERSION;
  assertSvgPositionsRead(svgPath, [
    ...(found === null ? ['it carries no positions, and the text has no zone to take them from: the zone was taken away from the text, or draw.mjs did not draw it (render.mjs or another program did)'] : []),
    ...(found !== null && !known ? [`its positions are of version "${found[1]}", draw.mjs reads version ${SVG_VERSION}`] : []),
  ]);
  return readJsonLines(found[2].split('\n'));
}
