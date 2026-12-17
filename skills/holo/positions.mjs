// The positions of a drawing as the command carries them from one drawing to the next: lines of JSON, one object per
// line, which only the drawer of the block reads (flowchart-positions.mjs for a flowchart). The command checks that each
// line is JSON and no key of it, so a new drawer saves what it needs without changing the command.
// They sit in the <metadata> of the SVG, which a browser does not draw, between `<holo-places version="1">` and
// `</holo-places>`.
import { Refusal } from './refusals.mjs';

const VERSION = '1';
const PLACES = /<holo-places version="([^"]*)">\n([\s\S]*?)<\/holo-places>/;

// JSON escapes `<` and `&` as \u003c and \u0026, which JSON.parse reads back: the line is then safe inside XML.
const xmlSafe = (value) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/&/g, '\\u0026');

/** The lines of the positions `lines`, one object each as the drawer gives them, as markup for the metadata of an SVG. */
export function positionsMarkup(lines) {
  return `<holo-places version="${VERSION}">\n${lines.map((line) => `${xmlSafe(line)}\n`).join('')}</holo-places>`;
}

function readJsonLine(line, number) {
  let read;
  try {
    read = { line: JSON.parse(line) };
  } catch (error) {
    read = { problem: `line ${number} of the positions: it is not JSON (${error.message})` };
  }
  return read;
}

/**
 * The lines `lines` (blank ones skipped) read as JSON: `{ lines, problems }`, `lines` the objects read, in order, and
 * `problems` one `line N of the positions: it is not JSON (…)` for each line that is not. No key is checked: what a
 * line says is its drawer's.
 */
export function readJsonLines(lines) {
  const read = lines.filter((line) => line.trim() !== '').map((line, index) => readJsonLine(line, index + 1));
  return { lines: read.filter(({ problem }) => problem === undefined).map(({ line }) => line), problems: read.map(({ problem }) => problem).filter(Boolean) };
}

/**
 * Throws the Refusal of the positions the SVG at `svgPath` carries, listing `problems`, when there is any: the SVG is
 * not drawn over, since what was moved by hand would be lost.
 */
export function assertSvgPositionsRead(svgPath, problems) {
  if (problems.length > 0) {
    throw new Refusal(`holo did not draw over ${svgPath}, so nothing placed by hand is lost:\n${problems.map((problem) => `- ${problem}`).join('\n')}\n`
      + 'move it away to draw the text from nothing, or fix its positions');
  }
}

/**
 * The lines of the positions written by `positionsMarkup` in the SVG `svg` (at `svgPath`, named in refusals), as
 * `readJsonLines` gives them. Throws a Refusal when the SVG carries none (render.mjs or a hand drew it), of a version
 * draw.mjs does not read, or with a line that is not JSON.
 */
export function readPositions(svg, svgPath) {
  const found = PLACES.exec(svg);
  const known = found !== null && found[1] === VERSION;
  const { lines, problems } = readJsonLines(known ? found[2].split('\n') : []);
  assertSvgPositionsRead(svgPath, [
    ...(found === null ? ['it carries no positions: draw.mjs did not draw it (render.mjs or a hand did)'] : []),
    ...(found !== null && !known ? [`its positions are of version "${found[1]}", draw.mjs reads version ${VERSION}`] : []),
    ...problems,
  ]);
  return lines;
}
