#!/usr/bin/env node
// Draws a holo text: `node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]`
// reads the text (holo-text.mjs) and places what it says: the first time as layout.mjs lays it out, then where the
// drawing before put each thing, read back from its SVG (positions.mjs, place-again.mjs), with what is new beside what
// ties it; `--move` moves one thing by its name. Then it draws its arrows (arrow-ends.mjs) on a page of holo.mjs and
// writes beside the text `<name>.svg` carrying the positions, `<name>.png` for Claude to look at unless `--no-png`,
// and `<name>.excalidraw` with `--excalidraw`; it says by name each thing made wider or taller for its words and
// standing where it stood, each thing whose words took more room and that had to stand elsewhere, each new thing, but
// nothing of the thing moved by hand, and the sentence and its sources.
// A text holo does not read, a drawing that fails a measure, or an SVG beside the text that does not carry readable
// positions is refused with every problem listed; nothing is written.
import { existsSync, realpathSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ARROW_COLOR, ARROW_LABEL_SIZE, holo, measure, spokenSentence } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { arrowEnds } from './arrow-ends.mjs';
import { footprint, placeThings } from './layout.mjs';
import { moveThing, placeAgain } from './place-again.mjs';
import { positionsMarkup, readPositions } from './positions.mjs';
import { Refusal, assertNoProblems } from './refusals.mjs';
import { renderSvg, writePng } from './render.mjs';

const CARD_COLOR = '#2b3340';
const FENCE_COLOR = '#1f4e8c';
const LABEL_BESIDE = 14;

const figureAt = (thing, box) => {
  const [dx, dy] = footprint(thing).at;
  return [box.x + dx, box.y + dy];
};

// What a thing tells the page of itself: its name, its fence in the text, and where its place is fixed (`placed`).
const named = ({ name, parent }, placed) => ({ name, fence: parent, placed });

// How each kind of thing is drawn on the page in its box, telling the page which thing of the text it is.
const DRAWERS = {
  fence: (page, thing, box, placed) => page.fence(box.x, box.y, box.width, box.height, thing.text, { color: thing.style.fill ?? FENCE_COLOR, thing: named(thing, placed) }),
  card: (page, thing, box, placed) => page.card(box.x, box.y, box.width, thing.text, {
    color: thing.style.fill ?? CARD_COLOR, corner: thing.corner, opacity: thing.style.opacity, thing: named(thing, placed),
  }),
  slot: (page, thing, box, placed) => page.slot(box.x, box.y, box.width, box.height, thing.text, { thing: named(thing, placed) }),
  text: (page, thing, box, placed) => page.text(box.x, box.y, thing.text, {
    size: thing.style.fontSize, color: thing.style.color, opacity: thing.style.opacity, thing: named(thing, placed),
  }),
  person: (page, thing, box, placed) => page.person(...figureAt(thing, box), thing.text, { color: thing.style.fill, thing: named(thing, placed) }),
  claude: (page, thing, box, placed) => page.claude(...figureAt(thing, box), thing.text, { thing: named(thing, placed) }),
};

/**
 * The page of a holo text read by `readHoloText`, drawn where `placeThings` puts each thing; `writtenIn` names the text
 * for refusals; `placedIn` gives, by the name of a thing, where its place is fixed when that is not the text
 * (a --move, a position of the SVG), or undefined when the text places it.
 */
export function drawText({ says, sources, things, arrows }, { boxes, legends }, writtenIn, placedIn = () => undefined) {
  const page = holo({ says, sources, writtenIn });
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  for (const thing of [...drawn.filter(({ kind }) => kind === 'fence'), ...drawn.filter(({ kind }) => kind !== 'fence')]) {
    DRAWERS[thing.kind](page, thing, boxes.get(thing.name), placedIn(thing.name));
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

/**
 * Where each thing stands: as laid out the first time, else where the SVG of the drawing before puts it; then moved.
 * `said` is what placing them again has to say, as `placeAgain` gives it: nothing of the thing moved, whose place is given.
 */
function placesFor(text, svgPath, move) {
  const { places, ...said } = existsSync(svgPath)
    ? placeAgain(text, readPositions(readFileSync(svgPath, 'utf8'), svgPath))
    : { places: placeThings(text), news: [], stayed: [], moved: [] };
  const unmoved = (things) => things.filter(({ name }) => name !== move?.name);
  return {
    places: move === undefined ? places : moveThing(places, text.things, move),
    said: Object.fromEntries(Object.entries(said).map(([list, things]) => [list, unmoved(things)])),
  };
}

const provisional = (where) => `in a provisional place ${where}`;
// What the command says of each thing placed again, as lines, by the list `placeAgain` gives it in, in this order.
const SAYS = {
  stayed: ({ name, was, size }) => [
    ...(size.width > was.width ? [`wider: ${name}, ${size.width} px so its words fit`] : []),
    ...(size.height > was.height ? [`taller: ${name}, ${size.height} px so its words fit`] : []),
  ],
  moved: ({ name, where }) => [`moved: ${name}, ${provisional(where)}`],
  news: ({ name, where }) => [`new: ${name}, ${provisional(where)}`],
};
// Where the place of each thing is fixed, as who placed it says: the thing moved by hand, by the move it was given; when
// there is no move, a thing kept from the SVG, by the move that would put it elsewhere; a thing the text places, nowhere.
// With a move, what is not moved stands where a drawing that passed put it, and is not what the move spoils.
function placedInBy(move, fromSvg) {
  const moveGiven = move === undefined ? undefined : `--move ${[move.name, move.x, move.y, ...move.size].join(' ')}`;
  const keptPlace = (name) => (fromSvg ? `the position of ${name} (--move ${name} <x> <y>)` : undefined);
  return (name) => (move === undefined ? keptPlace(name) : move.name === name ? moveGiven : undefined);
}

function draw({ textPath, png, excalidraw, move }) {
  const base = textPath.slice(0, -'.holo.md'.length);
  const svgPath = `${base}.svg`;
  const writtenIn = `the text ${textPath}`;
  const text = readHoloText(readFileSync(textPath, 'utf8'));
  assertNoProblems(svgPath, writtenIn, text.problems);
  const { places, said } = placesFor(text, svgPath, move);
  const drawing = drawText(text, places, writtenIn, placedInBy(move, existsSync(svgPath))).drawingFor(svgPath);
  const rendered = renderSvg(drawing, { metadata: positionsMarkup(places, text.things) });
  writeFileSync(svgPath, rendered.svg);
  console.log(svgPath);
  if (png) writePng(rendered, `${base}.png`);
  if (excalidraw) {
    writeFileSync(`${base}.excalidraw`, JSON.stringify(drawing, null, 2));
    console.log(`${base}.excalidraw`);
  }
  Object.entries(SAYS).forEach(([list, say]) => said[list].flatMap(say).forEach((line) => console.log(line)));
  process.stdout.write(spokenSentence(text));
}

const USAGE = 'usage: node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]';
const FLAGS = ['--no-png', '--excalidraw'];

/** What the command line asks: the text, the outputs, the thing to move; or the problem that stops it. */
function commandOf(args) {
  const moveAt = args.indexOf('--move');
  const afterMove = moveAt === -1 ? [] : args.slice(moveAt + 1);
  const moveLength = afterMove.findIndex((word) => word.startsWith('--'));
  const [name, ...numbers] = moveLength === -1 ? afterMove : afterMove.slice(0, moveLength);
  const [textPath, ...flags] = args.filter((word, index) => moveAt === -1 || index < moveAt || index > moveAt + 1 + numbers.length);
  const [x, y, ...size] = numbers.map(Number);
  const moveRead = moveAt === -1 || (name !== undefined && numbers.length >= 2 && numbers.length <= 4 && [x, y, ...size].every(Number.isFinite));
  const formed = moveRead && textPath !== undefined && textPath.endsWith('.holo.md') && flags.every((flag) => FLAGS.includes(flag));
  return {
    textPath,
    png: !flags.includes('--no-png'),
    excalidraw: flags.includes('--excalidraw'),
    move: moveAt === -1 ? undefined : { name, x, y, size },
    problem: !formed ? USAGE : !existsSync(textPath) ? `file not found: ${textPath}` : undefined,
  };
}

function drawFromCommandLine(args) {
  const command = commandOf(args);
  if (command.problem === undefined) {
    draw(command);
  } else {
    process.stderr.write(`draw.mjs: ${command.problem}\n`);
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
