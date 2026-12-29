// `draw.mjs <name>.holo.md --check`: whether the drawing beside a text is still that text, answered from the imprints of its
// zone (zone.mjs) and from its stamp (stamp.mjs), with nothing drawn and nothing written. Nothing that draws is loaded, so
// the answer comes at once.
import { readHoloFiles } from './holo-files.mjs';
import { Refusal } from './refusal.mjs';
import { isStamped, stampSaid } from './stamp.mjs';
import { isZoneOfSvg, isZoneOfText } from './zone.mjs';

const AGAIN = 'the same command without --check';

/** Who changed since the drawing was made, and what to do about it; undefined when the drawing is the text. */
function whatBroke({ zone, text, textName, svg, svgPath }) {
  const noStamp = `there is no stamp of this text yet: draw it, ${AGAIN}`;
  const isTextChanged = zone !== undefined && !isZoneOfText(zone, text);
  const isSvgChanged = zone !== undefined && svg !== undefined && !isZoneOfSvg(zone, svg);
  return zone === undefined ? noStamp
    : svg === undefined ? `the drawing ${svgPath} is missing: draw it again, ${AGAIN}`
      : isSvgChanged && isTextChanged ? `the text and the drawing ${svgPath} have both changed: move ${svgPath} away and draw again, ${AGAIN}`
        : isSvgChanged ? `the drawing ${svgPath} has changed outside holo: move it away and draw again, ${AGAIN}`
          : isTextChanged ? `the text has changed since ${svgPath} was drawn: draw it again, ${AGAIN}`
            : isStamped(svg.toString('utf8'), { textName, drawn: zone.drawn }) ? undefined : noStamp;
}

/**
 * Says on `stdout` that the drawing beside the text the command `command` names (draw.mjs), from the directory of
 * `surroundings` (command.mjs), is that text; throws a Refusal, `broken stamp: …`, when it is not.
 */
export function checkStamp(command, { directory, stdout }) {
  const files = readHoloFiles(command, directory);
  const broken = whatBroke(files);
  if (broken !== undefined) {
    throw new Refusal(`broken stamp: ${broken}`);
  }
  stdout(`${stampSaid(files.zone.drawn)}: the drawing is the text\n`);
}
