// Who changed since the drawing of a holo was made: the text, the drawing, its stamp or nobody, decided here alone. The
// command that draws (launches.mjs) and `--check` (check.mjs) each say what they do of every name given here, and neither
// compares anything by itself, so the two never say a different thing of the same holo.
import { isStamped } from './stamp.mjs';
import { arePositionsImprinted, isStampLineOfZone, isZoneOfSvg, isZoneOfText } from './zone.mjs';

function whoChangedBesideDrawing({ zone, text, textName, svg }) {
  const isTextChanged = !isZoneOfText(zone, text);
  const isStampWhole = isStamped(svg.toString('utf8'), { textName, drawn: zone.drawn }) && arePositionsImprinted(zone);
  const ofSameDrawing = isTextChanged ? 'text'
    : !isStampWhole ? 'unstamped'
      : isStampLineOfZone(zone) ? 'nobody' : 'stampLine';
  return isZoneOfSvg(zone, svg) ? ofSameDrawing : isTextChanged ? 'textAndDrawing' : 'drawing';
}

/**
 * Who changed in a holo, as `readHoloFiles` (holo-files.mjs) gives it, by one name:
 * - `neverDrawn`: the text has no zone and no SVG is beside it;
 * - `drawnBeforeZone`: the text has no zone and the SVG beside it carries the positions, as holo drew it before the zone;
 * - `unreadDrawing`: the text has no zone and the SVG beside it carries no positions that read, so nobody can say of what
 *   text it is: the zone was lost, or holo did not draw it;
 * - `unreadZone`: a line of the zone does not read, the imprints or a position, or the positions are not those of their
 *   imprint, so nobody can say who changed;
 * - `drawingGone`, `textAndDrawingGone`: the SVG of the zone is not there, and the text is the one of the zone or another;
 * - `drawing`, `textAndDrawing`: the SVG is not the one of the zone, and the text is the one of the zone or another;
 * - `text`: only the text is another;
 * - `unstamped`: both are those of the zone, and the SVG does not carry the stamp of this text, or the zone was saved before
 *   its positions had an imprint;
 * - `stampLine`: only the line of the stamp in the text is not the one of this text, or is missing;
 * - `nobody`: the drawing is the text, and says so everywhere.
 */
export function whoChanged(files) {
  const { zone, text, svg, svgPositions } = files;
  const withoutZone = () => (svg === undefined ? 'neverDrawn' : svgPositions.problems.length > 0 ? 'unreadDrawing' : 'drawnBeforeZone');
  const withZone = () => (svg !== undefined ? whoChangedBesideDrawing(files) : isZoneOfText(zone, text) ? 'drawingGone' : 'textAndDrawingGone');
  return zone === undefined ? withoutZone() : zone.problems.length > 0 ? 'unreadZone' : withZone();
}
