#!/usr/bin/env node
// Draws a holo text: `node draw.mjs <name>.holo.md` reads the text (holo-text.mjs), places what it says (layout.mjs)
// and its arrows (arrow-ends.mjs), draws it on a page of holo.mjs and saves it beside the text as the page saves it,
// with its sentence and sources.
// A text holo does not read, or a drawing that fails a measure, is refused with every problem listed; nothing is written.
import { existsSync, realpathSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ARROW_COLOR, ARROW_LABEL_SIZE, holo, measure } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { arrowEnds } from './arrow-ends.mjs';
import { footprint, placeThings } from './layout.mjs';
import { Refusal, assertNoProblems } from './refusals.mjs';

const CARD_COLOR = '#2b3340';
const FENCE_COLOR = '#1f4e8c';
const LABEL_BESIDE = 14;

const figureAt = (thing, box) => {
  const [dx, dy] = footprint(thing).at;
  return [box.x + dx, box.y + dy];
};

const named = ({ name, parent }) => ({ name, fence: parent });

// How each kind of thing is drawn on the page in its box, telling the page which thing of the text it is.
const DRAWERS = {
  fence: (page, thing, box) => page.fence(box.x, box.y, box.width, box.height, thing.text, { color: thing.style.fill ?? FENCE_COLOR, thing: named(thing) }),
  card: (page, thing, box) => page.card(box.x, box.y, box.width, thing.text, {
    color: thing.style.fill ?? CARD_COLOR, corner: thing.corner, opacity: thing.style.opacity, thing: named(thing),
  }),
  slot: (page, thing, box) => page.slot(box.x, box.y, box.width, box.height, thing.text, { thing: named(thing) }),
  text: (page, thing, box) => page.text(box.x, box.y, thing.text, {
    size: thing.style.fontSize, color: thing.style.color, opacity: thing.style.opacity, thing: named(thing),
  }),
  person: (page, thing, box) => page.person(...figureAt(thing, box), thing.text, { color: thing.style.fill, thing: named(thing) }),
  claude: (page, thing, box) => page.claude(...figureAt(thing, box), thing.text, { thing: named(thing) }),
};

/** The page of a holo text read by `readHoloText`, drawn where `placeThings` puts each thing; `writtenIn` names the text for refusals. */
export function drawText({ says, sources, things, arrows }, { boxes, legends }, writtenIn) {
  const page = holo({ says, sources, writtenIn });
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  for (const thing of [...drawn.filter(({ kind }) => kind === 'fence'), ...drawn.filter(({ kind }) => kind !== 'fence')]) {
    DRAWERS[thing.kind](page, thing, boxes.get(thing.name));
  }
  for (const { x, y, items } of legends) page.legend(x, y, items.map(({ text, style: { fill } }) => ({ sample: 'card', color: fill ?? CARD_COLOR, text })));
  arrowEnds(arrows, things, boxes).forEach(([start, end], index) => {
    const { dotted, label, color } = arrows[index];
    const steep = Math.abs(end[1] - start[1]) > Math.abs(end[0] - start[0]);
    page.arrow(start, end, { dotted, color, label: steep ? undefined : label });
    if (steep && label) {
      const middle = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
      page.text(middle[0] + LABEL_BESIDE, middle[1] - measure(label, ARROW_LABEL_SIZE).height / 2, label, { size: ARROW_LABEL_SIZE, color: color ?? ARROW_COLOR });
    }
  });
  return page;
}

function drawFromCommandLine([textPath]) {
  const usable = textPath !== undefined && textPath.endsWith('.holo.md') && existsSync(textPath);
  const problem = textPath === undefined || !textPath.endsWith('.holo.md') ? 'usage: node draw.mjs <name>.holo.md' : `file not found: ${textPath}`;
  if (usable) {
    const drawingPath = `${textPath.slice(0, -'.holo.md'.length)}.excalidraw`;
    const writtenIn = `the text ${textPath}`;
    const text = readHoloText(readFileSync(textPath, 'utf8'));
    assertNoProblems(drawingPath, writtenIn, text.problems);
    drawText(text, placeThings(text), writtenIn).save(drawingPath, { render: true });
  } else {
    process.stderr.write(`draw.mjs: ${problem}\n`);
    process.exitCode = 1;
  }
}

function reportRefusal(error) {
  if (error instanceof Refusal) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}

// Node 18 has no import.meta.main: this file is the command when Node was launched on it, also through a symlink.
const launchedPath = process.argv[1];
const launchedAsCommand = launchedPath !== undefined && existsSync(launchedPath)
  && realpathSync(launchedPath) === fileURLToPath(import.meta.url);
if (launchedAsCommand) {
  try {
    drawFromCommandLine(process.argv.slice(2));
  } catch (error) {
    reportRefusal(error);
  }
}
