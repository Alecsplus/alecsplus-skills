// A launch of draw.mjs that draws: everything that draws is loaded from here, so that draw.mjs can answer without it. It
// reads the text (holo-text.mjs) and has its page drawn (blocks.mjs), each block by the drawer of its type (drawers.mjs),
// on pages of holo.mjs that say the sentence of the text, from the positions of the drawing before (launches.mjs: the zone
// of holo at the bottom of the text, or once the SVG of a holo drawn before the zone), with each --move and --bend given, in
// order: what each does is the drawer's (flowchart.mjs); on a page of more blocks each names a thing `<title>.<name>`, or
// by its name alone when one block alone has it; a `--move` that names a block by its title puts the whole block, with what
// it holds (blocks.mjs). Then it writes in the text its zone (zone.mjs), with the lines of the positions the drawer gives,
// beside the text `<name>.svg`, only the drawing, signed with the file name of the text (render.mjs), `<name>.png` for Claude
// to look at unless `--no-png`, and `<name>.excalidraw` with `--excalidraw`; the text and the SVG are left as they are, with
// `unchanged: <name>.svg` said, when the zone is of the text as it is, the SVG is there, nothing is given and the drawing has
// no change to say, and the line `the text had changed since <name>.svg was drawn: drawn again` comes first when it is not;
// it prints the lines the text has to say (each figure it describes in the place of one of holo, described-figures.mjs),
// those each drawer says, block after block (what changed in the drawing, what it passes over: each drawer's own,
// flowchart.mjs for the flowchart), and the sentence and its sources.
// A text holo does not read, a zone that does not read, a drawing that fails a measure, an SVG beside a text with no zone
// that does not carry readable positions, or an SVG that is not the one the zone was written for (changed outside holo) is
// refused with every problem listed; nothing is written, the SVG nor the text.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { drawPage } from './blocks.mjs';
import { holo, spokenSentence } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { launchOf } from './launches.mjs';
import { assertNoProblems } from './refusals.mjs';
import { renderSvg, writePng } from './render.mjs';
import { readZone, withZone } from './zone.mjs';

/** Draws the text the command `command` names (draw.mjs), its outputs said and written as it asks, in `surroundings` (command.mjs). */
export function draw({ textPath, base, png, excalidraw, moves, bends }, surroundings) {
  const { directory, stdout } = surroundings;
  const at = (file) => path.resolve(directory, file);
  const say = (line) => stdout(`${line}\n`);
  const svgPath = `${base}.svg`;
  const textName = path.basename(textPath);
  const writtenIn = `the text ${textPath}`;
  const { text, zone } = readZone(readFileSync(at(textPath), 'utf8'), textPath);
  const read = readHoloText(text);
  assertNoProblems(svgPath, writtenIn, read.problems);
  const newPage = () => holo({ says: read.says, sources: read.sources, writtenIn, textName });
  const svg = existsSync(at(svgPath)) ? readFileSync(at(svgPath)) : undefined;
  const { before, refuseBefore, ending } = launchOf({ zone, svg, svgPath, textPath, textName, text, isAnyGiven: moves.length + bends.length > 0 });
  const { drawing, positions, saying, isChanged } = drawPage(read, { newPage, before, refuseBefore, given: { moves, bends }, svgPath });
  const { saves, opening } = ending(isChanged);
  const rendered = renderSvg(drawing, surroundings);
  if (saves) {
    // The text first: a writing stopped half way leaves the zone of this drawing beside the SVG of before, refused as changed
    // outside holo and drawn again from the zone once that SVG is moved away; the other way round, a first drawing would
    // leave an SVG with no zone, refused as drawn outside holo.
    writeFileSync(at(textPath), withZone(text, rendered.svg, positions));
    writeFileSync(at(svgPath), rendered.svg);
  }
  opening.forEach(say);
  if (png) writePng(rendered, `${base}.png`, surroundings);
  if (excalidraw) {
    writeFileSync(at(`${base}.excalidraw`), JSON.stringify(drawing, null, 2));
    say(`${base}.excalidraw`);
  }
  [...read.saying, ...saying].forEach(say);
  stdout(spokenSentence(read));
}
