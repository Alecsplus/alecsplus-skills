// `draw.mjs <name>.holo.md --check`: whether the drawing beside a text is still that text, answered from who changed since it
// was made (who-changed.mjs), with nothing drawn and nothing written. Nothing that draws is loaded, so the answer comes at
// once.
import { readHoloFiles } from './holo-files.mjs';
import { Refusal } from './refusal.mjs';
import { stampSaid } from './stamp.mjs';
import { whoChanged } from './who-changed.mjs';

const AGAIN = 'the same command without --check';

const noStamp = () => `there is no stamp of this text yet: draw it, ${AGAIN}`;
const missing = ({ svgPath }) => `the drawing ${svgPath} is missing: draw it again, ${AGAIN}`;

// Why the stamp is broken and what to do about it, for each name `whoChanged` gives but `nobody`.
const BROKEN = {
  neverDrawn: noStamp,
  drawnBeforeZone: noStamp,
  unreadDrawing: ({ svgPath, svgPositions }) => `holo does not draw over ${svgPath}: move it away and draw again, ${AGAIN} (${svgPositions.problems.join('; ')})`,
  unreadZone: ({ textPath, svgPath, zone }) => `the zone of ${textPath} does not read: fix it, or take it and ${svgPath} away, and draw again, ${AGAIN} (${zone.problems.join('; ')})`,
  drawingGone: missing,
  textAndDrawingGone: missing,
  drawing: ({ svgPath }) => `the drawing ${svgPath} has changed outside holo: move it away and draw again, ${AGAIN}`,
  textAndDrawing: ({ svgPath }) => `the text and the drawing ${svgPath} have both changed: move ${svgPath} away and draw again, ${AGAIN}`,
  text: ({ svgPath }) => `the text has changed since ${svgPath} was drawn: draw it again, ${AGAIN}`,
  unstamped: noStamp,
  stampLine: ({ textPath }) => `the line of the stamp in ${textPath} is not the one draw.mjs wrote: draw it again, ${AGAIN}`,
};

/**
 * Says on `stdout` that the drawing beside the text the command `command` names (draw.mjs), from the directory of
 * `surroundings` (command.mjs), is that text; throws a Refusal, `broken stamp: …`, when it is not.
 */
export function checkStamp(command, { directory, stdout }) {
  const files = readHoloFiles(command, directory);
  const who = whoChanged(files);
  if (who !== 'nobody') {
    throw new Refusal(`broken stamp: ${BROKEN[who](files)}`);
  }
  stdout(`${stampSaid(files.zone.drawn)}: the drawing is the text\n`);
}
