// The case of a launch of draw.mjs, decided in one place before anything is drawn, from what lies beside the text: its
// zone of holo (zone.mjs), the SVG beside it, the text itself and the hands of the command (`--move`, `--bend`). Each case
// says where the lines of the positions of the drawing before come from, and how the lines that do not read are refused
// (by naming that place), what the command prints first, and whether it writes the drawing.

import { assertSvgPositionsRead, readSvgPositions } from './positions.mjs';
import { assertZoneReads, isZoneOfText } from './zone.mjs';

const drawn = ({ svgPath }) => [svgPath];
const fromZone = ({ zone, textPath }) => ({ before: { lines: zone.lines, problems: zone.problems }, refuseBefore: (problems) => assertZoneReads(textPath, problems), saves: true });

const LAUNCHES = {
  // Neither a zone nor an SVG: the text is drawn for the first time.
  first: (launch) => ({ before: undefined, refuseBefore: undefined, saves: true, opening: drawn(launch) }),
  // An SVG and no zone: a holo drawn before the zone, whose positions are read once from its SVG; an SVG that carries
  // none, which holo did not draw, is refused.
  migrated: (launch) => ({ before: readSvgPositions(launch.svg, launch.svgPath), refuseBefore: (problems) => assertSvgPositionsRead(launch.svgPath, problems), saves: true, opening: drawn(launch) }),
  // A zone of the text as it is now: drawn again from its positions, with the hands of the command, or because the SVG beside it is gone.
  again: (launch) => ({ ...fromZone(launch), opening: drawn(launch) }),
  // A zone of another text: drawn again from its positions, and the command says the text was ahead of the drawing.
  changed: (launch) => ({ ...fromZone(launch), opening: [`the text had changed since ${launch.svgPath} was drawn: drawn again`, ...drawn(launch)] }),
  // A zone of the text as it is now, its SVG beside it and no hand: nothing to write, the command says so.
  unchanged: (launch) => ({ ...fromZone(launch), saves: false, opening: [`unchanged: ${launch.svgPath}`] }),
};

/** The case of the launch: the name of one of `LAUNCHES`. */
function kindOf({ zone, svg, text, hands }) {
  const hasZone = zone !== undefined;
  const hasSvg = svg !== undefined;
  const textAhead = hasZone && !isZoneOfText(zone, text);
  const nothingToDo = hasSvg && !hands;
  return hasZone ? (textAhead ? 'changed' : nothingToDo ? 'unchanged' : 'again') : hasSvg ? 'migrated' : 'first';
}

/**
 * The launch of the text `text` (as `readZone` gives it) at `textPath`, whose zone is `zone` (as `readZone` gives it),
 * beside the SVG `svg` at `svgPath` (undefined when there is none), with `hands` true when the command carries a `--move`
 * or a `--bend`: `{ before, refuseBefore, saves, opening }`. `before` is the lines of the positions the drawing is made
 * again from, `{ lines, problems }` as `readJsonLines` (positions.mjs) gives them, undefined at a first drawing;
 * `refuseBefore` what throws the Refusal of the problems of those lines, each `line N of the positions: …`, by naming
 * where they were read, when there is any; `saves` whether the text and the SVG are written; `opening` the lines the
 * command prints first, the path of the SVG among them.
 * Throws a Refusal when the SVG beside a text with no zone carries no positions draw.mjs reads.
 */
export function launchOf({ zone, svg, svgPath, textPath, text, hands }) {
  return LAUNCHES[kindOf({ zone, svg, text, hands })]({ zone, svg, svgPath, textPath });
}
