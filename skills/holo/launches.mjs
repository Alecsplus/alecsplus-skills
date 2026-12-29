// The case of a launch of draw.mjs, decided in one place before anything is drawn, from what lies beside the text: its
// zone of holo (zone.mjs), the SVG beside it, the text itself and what the command gives (`--move`, `--bend`). Each case
// says where the lines of the positions of the drawing before come from, and how the lines that do not read are refused
// (by naming that place), what the command prints first, and whether it writes the drawing; or, when drawing would lose
// what was done outside holo, refuses the launch.

import { assertSvgPositionsRead, readSvgPositions } from './positions.mjs';
import { Refusal } from './refusal.mjs';
import { isStamped } from './stamp.mjs';
import { assertZoneReads, isZoneOfSvg, isZoneOfText } from './zone.mjs';

const drawn = ({ svgPath }) => [svgPath];
const fromZone = ({ zone, textPath }) => ({ before: { lines: zone.lines, problems: zone.problems }, refuseBefore: (problems) => assertZoneReads(textPath, problems) });
// How a launch that writes its drawing whatever the drawing says ends, the lines `opening` first.
const saving = (opening) => () => ({ saves: true, opening });

const LAUNCHES = {
  // Neither a zone nor an SVG: the text is drawn for the first time.
  first: (launch) => ({ before: undefined, refuseBefore: undefined, ending: saving(drawn(launch)) }),
  // An SVG and no zone: a holo drawn before the zone, whose positions are read once from its SVG; an SVG that carries
  // none, which holo did not draw, is refused.
  migrated: (launch) => ({ before: readSvgPositions(launch.svg.toString('utf8'), launch.svgPath), refuseBefore: (problems) => assertSvgPositionsRead(launch.svgPath, problems), ending: saving(drawn(launch)) }),
  // A zone whose SVG is not the one beside it, a byte of it changed outside holo: refused,
  // whatever the text says, since drawing over it would lose what was done there.
  outside: ({ svgPath }) => {
    throw new Refusal(`holo did not draw over ${svgPath}: it was changed outside holo, so nothing done there is lost. Move the file away (or delete it) and draw again`);
  },
  // A zone of the text as it is now: drawn again from its positions, with what the command gives, or because the SVG beside it is gone.
  again: (launch) => ({ ...fromZone(launch), ending: saving(drawn(launch)) }),
  // A zone of another text: drawn again from its positions, and the command says the text was ahead of the drawing.
  changed: (launch) => ({ ...fromZone(launch), ending: saving([`the text had changed since ${launch.svgPath} was drawn: drawn again`, ...drawn(launch)]) }),
  // A zone of the text as it is now, its SVG beside it and nothing given: nothing to write, the command says so; but a drawing that holo now makes
  // otherwise, as one whose fence has a card under its name or one that does not carry the stamp of this text, is drawn again, or the command would say what
  // no file has.
  settled: (launch) => ({
    ...fromZone(launch),
    ending: (isChanged) => (isChanged || !isStamped(launch.svg.toString('utf8'), { textName: launch.textName, drawn: launch.zone.drawn })
      ? { saves: true, opening: drawn(launch) }
      : { saves: false, opening: [`unchanged: ${launch.svgPath}`] }),
  }),
};

/** The case of the launch: the name of one of `LAUNCHES`. */
function kindOf({ zone, svg, text, isAnyGiven }) {
  const hasZone = zone !== undefined;
  const hasSvg = svg !== undefined;
  const svgChangedOutside = hasZone && hasSvg && !isZoneOfSvg(zone, svg);
  const textAhead = hasZone && !isZoneOfText(zone, text);
  const nothingToDo = hasSvg && !isAnyGiven;
  const ofZone = svgChangedOutside ? 'outside' : textAhead ? 'changed' : nothingToDo ? 'settled' : 'again';
  return hasZone ? ofZone : hasSvg ? 'migrated' : 'first';
}

/**
 * The launch of the text `text` (as `readZone` gives it) at `textPath`, its file name `textName`, whose zone is `zone` (as `readZone` gives it),
 * beside the SVG `svg` at `svgPath`, its bytes as the file holds them (undefined when there is none), with `isAnyGiven` true when the command carries a `--move`
 * or a `--bend`: `{ before, refuseBefore, ending }`. `before` is the lines of the positions the drawing is made
 * again from, `{ lines, problems }` as `readJsonLines` (positions.mjs) gives them, undefined at a first drawing;
 * `refuseBefore` what throws the Refusal of the problems of those lines, each `line N of the positions: …`, by naming
 * where they were read, when there is any; `ending(isChanged)`, once the drawing is made and says whether it changed from the one before
 * (`drawPage`), gives `{ saves, opening }`: whether the text and the SVG are written, and the lines the command prints first, the path of the SVG among them.
 * Throws a Refusal when the SVG beside a text with no zone carries no positions draw.mjs reads, or when the SVG beside a text with a zone is not the one the zone was written for.
 */
export function launchOf({ zone, svg, svgPath, textPath, textName, text, isAnyGiven }) {
  return LAUNCHES[kindOf({ zone, svg, text, isAnyGiven })]({ zone, svg, svgPath, textPath, textName });
}
