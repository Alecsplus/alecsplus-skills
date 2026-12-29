// Who changed since the drawing of a holo was made: the text, the drawing, its stamp or nobody, decided here alone. The
// command that draws (launches.mjs) and `--check` (check.mjs) each say what they do of every name given here, and neither
// compares anything by itself, so the two never say a different thing of the same holo.
import { isStamped } from './stamp.mjs';
import { isZoneOfSvg, isZoneOfText } from './zone.mjs';

function whoChangedBesideDrawing({ zone, text, textName, svg }) {
  const isTextChanged = !isZoneOfText(zone, text);
  const ofSameDrawing = isTextChanged ? 'text'
    : !isStamped(svg.toString('utf8'), { textName, drawn: zone.drawn }) ? 'unstamped' : 'nobody';
  return isZoneOfSvg(zone, svg) ? ofSameDrawing : isTextChanged ? 'textAndDrawing' : 'drawing';
}

/**
 * Who changed in a holo, as `readHoloFiles` (holo-files.mjs) gives it, by one name:
 * - `neverDrawn`: the text has no zone and no SVG is beside it;
 * - `drawnBeforeZone`: the text has no zone and an SVG is beside it;
 * - `drawingGone`, `textAndDrawingGone`: the SVG of the zone is not there, and the text is the one of the zone or another;
 * - `drawing`, `textAndDrawing`: the SVG is not the one of the zone, and the text is the one of the zone or another;
 * - `text`: only the text is another;
 * - `unstamped`: both are those of the zone, and the SVG does not carry the stamp of this text;
 * - `nobody`: the drawing is the text.
 */
export function whoChanged(files) {
  const { zone, text, svg } = files;
  const withoutZone = svg === undefined ? 'neverDrawn' : 'drawnBeforeZone';
  const withZone = () => (svg !== undefined ? whoChangedBesideDrawing(files) : isZoneOfText(zone, text) ? 'drawingGone' : 'textAndDrawingGone');
  return zone === undefined ? withoutZone : withZone();
}
