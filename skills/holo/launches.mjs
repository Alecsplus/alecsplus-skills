// The case of a launch of draw.mjs, decided in one place before anything is drawn, from what lies beside the text: its
// zone of holo (zone.mjs) and the SVG beside it. Each case says where the lines of the positions of the drawing before
// come from, and how a drawer that finds some it cannot read refuses them: by naming that place.

import { assertSvgPositionsRead, readSvgPositions } from './positions.mjs';
import { assertZoneReads } from './zone.mjs';

const LAUNCHES = {
  // Neither a zone nor an SVG: the text is drawn for the first time.
  first: () => ({ before: undefined, refuseBefore: undefined }),
  // An SVG and no zone: a holo drawn before the zone, whose positions are read once from its SVG; an SVG that carries
  // none, which holo did not draw, is refused.
  migrated: ({ svg, svgPath }) => ({ before: readSvgPositions(svg, svgPath), refuseBefore: (problems) => assertSvgPositionsRead(svgPath, problems) }),
  // A zone: the text is drawn again from its positions, with or without the SVG beside it.
  again: ({ zone, textPath }) => ({ before: zone.lines, refuseBefore: (problems) => assertZoneReads(textPath, problems) }),
};

/**
 * The launch of the text at `textPath`, whose zone is `zone` (as `readZone` gives it), beside the SVG `svg` at `svgPath`
 * (undefined when there is none): `{ before, refuseBefore }`, the lines of the positions the drawing is made again from,
 * undefined at a first drawing, and what refuses those lines by naming where they were read, for the drawer.
 * Throws a Refusal when the SVG beside a text with no zone carries no readable positions.
 */
export function launchOf({ zone, svg, svgPath, textPath }) {
  const kind = zone !== undefined ? 'again' : svg !== undefined ? 'migrated' : 'first';
  return LAUNCHES[kind]({ zone, svg, svgPath, textPath });
}
