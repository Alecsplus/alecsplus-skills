// What a launch of draw.mjs that draws does, before anything is drawn, for each name of who changed since the drawing before
// (who-changed.mjs) and with what the command gives (`--move`, `--bend`). Each says where the lines of the positions of the
// drawing before come from, and how the lines that do not read are refused (by naming that place), what the command prints
// first, and whether it writes the drawing; or, when drawing would lose what was done outside holo, refuses the launch.

import { assertSvgPositionsRead, readSvgPositions } from './positions.mjs';
import { Refusal } from './refusal.mjs';
import { whoChanged } from './who-changed.mjs';
import { assertZoneReads } from './zone.mjs';

const drawn = ({ svgPath }) => [svgPath];
const fromZone = ({ zone, textPath }) => ({ before: { lines: zone.lines, problems: zone.problems }, refuseBefore: (problems) => assertZoneReads(textPath, problems) });
// How a launch that writes its drawing whatever the drawing says ends, the lines `opening` first.
const saving = (opening) => () => ({ saves: true, opening });

// Drawn again from the positions of the zone.
const again = (launch) => ({ ...fromZone(launch), ending: saving(drawn(launch)) });
// Drawn again from the positions of the zone, and the command says the text was ahead of the drawing.
const catchingUp = (launch) => ({ ...fromZone(launch), ending: saving([`the text had changed since ${launch.svgPath} was drawn: drawn again`, ...drawn(launch)]) });
// Refused, whatever the text says, since drawing over an SVG changed outside holo would lose what was done there.
const outside = ({ svgPath }) => {
  throw new Refusal(`holo did not draw over ${svgPath}: it was changed outside holo, so nothing done there is lost. Move the file away (or delete it) and draw again`);
};

// What the launch does for each name `whoChanged` gives.
const LAUNCHES = {
  neverDrawn: (launch) => ({ before: undefined, refuseBefore: undefined, ending: saving(drawn(launch)) }),
  // The positions are read once from the SVG; one that carries none, which holo did not draw, is refused.
  drawnBeforeZone: (launch) => ({ before: readSvgPositions(launch.svg.toString('utf8'), launch.svgPath), refuseBefore: (problems) => assertSvgPositionsRead(launch.svgPath, problems), ending: saving(drawn(launch)) }),
  // Refused by whoever draws, with the problems of the drawers, all at once (`refuseBefore`).
  unreadZone: again,
  drawingGone: again,
  textAndDrawingGone: catchingUp,
  drawing: outside,
  textAndDrawing: outside,
  text: catchingUp,
  unstamped: again,
  stampLine: again,
  // With nothing given there is nothing to write, and the command says so; but a drawing that holo now makes otherwise, as one
  // whose fence has a card under its name, is drawn again, or the command would say what no file has.
  nobody: (launch) => ({
    ...fromZone(launch),
    ending: (isChanged) => (isChanged || launch.isAnyGiven
      ? { saves: true, opening: drawn(launch) }
      : { saves: false, opening: [`unchanged: ${launch.svgPath}`] }),
  }),
};

/**
 * The launch `launch`, the holo as `readHoloFiles` (holo-files.mjs) gives it with `isAnyGiven` true when the command carries a `--move`
 * or a `--bend`: `{ before, refuseBefore, ending }`. `before` is the lines of the positions the drawing is made
 * again from, `{ lines, problems }` as `readJsonLines` (positions.mjs) gives them, undefined at a first drawing;
 * `refuseBefore` what throws the Refusal of the problems of those lines, each `line N of the positions: …`, by naming
 * where they were read, when there is any; `ending(isChanged)`, once the drawing is made and says whether it changed from the one before
 * (`drawPage`), gives `{ saves, opening }`: whether the text and the SVG are written, and the lines the command prints first, the path of the SVG among them.
 * Throws a Refusal when the SVG beside a text with no zone carries no positions draw.mjs reads, or when the SVG beside a text with a zone is not the one the zone was written for.
 */
export function launchOf(launch) {
  return LAUNCHES[whoChanged(launch)](launch);
}
