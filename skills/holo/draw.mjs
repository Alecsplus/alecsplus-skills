#!/usr/bin/env node
// Draws a holo text: `node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]...
// [--bend <from> <to> [<label>] [<x>,<y> ...]]...` reads the text (holo-text.mjs) and has its page drawn (blocks.mjs), each
// block by the drawer of its type (drawers.mjs), on pages of holo.mjs that say the sentence of the text, from the positions
// of the drawing before (launches.mjs: the zone of holo at the bottom of the text, or once the SVG of a holo drawn before
// the zone), with each --move and --bend given, in order: what each does is the drawer's (flowchart.mjs); on a page of
// more blocks each names a thing `<title>.<name>`, or by its name alone when one block alone has it; a `--move` that names a
// block by its title puts the whole block, with what it holds (blocks.mjs). Then it writes in the text its zone
// (zone.mjs), with the lines of the positions the drawer gives, beside the text `<name>.svg`, only the drawing,
// `<name>.png` for Claude to look at unless `--no-png`, and `<name>.excalidraw` with `--excalidraw`; the text and the SVG are
// left as they are, with `unchanged: <name>.svg` said, when the zone is of the text as it is, the SVG is there and no hand
// is given, and the line `the text had changed since <name>.svg was drawn: drawn again` comes first when it is not; it prints the lines each drawer says,
// block after block (what changed in the drawing, what it passes over: each drawer's own, flowchart.mjs for the flowchart), and the sentence
// and its sources.
// A text holo does not read, a zone that does not read, a drawing that fails a measure, an SVG beside a text with no
// zone that does not carry readable positions, or an SVG that is not the one the zone was written for (changed outside
// holo) is refused with every problem listed; nothing is written, the SVG nor the text.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { drawPage } from './blocks.mjs';
import { holo, spokenSentence } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { isLaunchedAsCommand } from './command.mjs';
import { launchOf } from './launches.mjs';
import { readZone, withZone } from './zone.mjs';
import { Refusal, assertNoProblems } from './refusals.mjs';
import { renderSvg, writePng } from './render.mjs';

function draw({ textPath, png, excalidraw, moves, bends }) {
  const base = textPath.slice(0, -'.holo.md'.length);
  const svgPath = `${base}.svg`;
  const writtenIn = `the text ${textPath}`;
  const { text, zone } = readZone(readFileSync(textPath, 'utf8'), textPath);
  const read = readHoloText(text);
  assertNoProblems(svgPath, writtenIn, read.problems);
  const newPage = () => holo({ says: read.says, sources: read.sources, writtenIn });
  const svg = existsSync(svgPath) ? readFileSync(svgPath) : undefined;
  const { before, refuseBefore, saves, opening } = launchOf({ zone, svg, svgPath, textPath, text, hands: moves.length + bends.length > 0 });
  const { drawing, positions, saying } = drawPage(read, { newPage, before, refuseBefore, hands: { moves, bends }, svgPath });
  const rendered = renderSvg(drawing);
  if (saves) {
    // The text first: a writing stopped half way leaves the zone of this drawing beside the SVG of before, refused as changed
    // outside holo and drawn again from the zone once that SVG is moved away; the other way round, a first drawing would
    // leave an SVG with no zone, refused as drawn by another hand.
    writeFileSync(textPath, withZone(text, rendered.svg, positions));
    writeFileSync(svgPath, rendered.svg);
  }
  opening.forEach((line) => console.log(line));
  if (png) writePng(rendered, `${base}.png`);
  if (excalidraw) {
    writeFileSync(`${base}.excalidraw`, JSON.stringify(drawing, null, 2));
    console.log(`${base}.excalidraw`);
  }
  saying.forEach((line) => console.log(line));
  process.stdout.write(spokenSentence(read));
}

const USAGE = 'usage: node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]... [--bend <from> <to> [<label>] [<x>,<y> ...]]... (--move and --bend can be repeated)';
const FLAGS = ['--no-png', '--excalidraw'];
const POINT = /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/;

/** What `--move` takes, `{ name, x, y, size }`, or null when its words are not a move. */
function moveOf([name, ...numbers]) {
  const [x, y, ...size] = numbers.map(Number);
  return name !== undefined && numbers.length >= 2 && numbers.length <= 4 && [x, y, ...size].every(Number.isFinite) ? { name, x, y, size } : null;
}

/** What `--bend` takes, `{ from, to, label, points }`, or null when its words are not a bend: the label is the word before the points that is not one. */
function bendOf([from, to, ...rest]) {
  const labelled = rest.length > 0 && !POINT.test(rest[0]);
  const [label, points] = labelled ? [rest[0], rest.slice(1)] : [undefined, rest];
  return from !== undefined && to !== undefined && points.every((point) => POINT.test(point))
    ? { from, to, label, points: points.map((point) => point.split(',').map(Number)) } : null;
}

// The flags that take words after them, up to the next flag, and how each reads them.
const WORDED = { '--move': moveOf, '--bend': bendOf };

/** The words of the command line: the ones beside no flag, the flags that take none, and each flag that takes words with its words. */
function sorted(args) {
  const loose = [];
  const flags = [];
  const worded = [];
  let taking;
  for (const word of args) {
    if (Object.hasOwn(WORDED, word)) {
      taking = { flag: word, words: [] };
      worded.push(taking);
    } else if (word.startsWith('--')) {
      taking = undefined;
      flags.push(word);
    } else if (taking !== undefined) {
      taking.words.push(word);
    } else {
      loose.push(word);
    }
  }
  return { loose, flags, worded };
}

/** What the command line asks: the text, the outputs, the things to move and the arrows to bend, in the order given; or the problem that stops it. */
function commandOf(args) {
  const { loose, flags, worded } = sorted(args);
  const asked = (flag) => worded.filter((each) => each.flag === flag).map(({ words }) => WORDED[flag](words));
  const [moves, bends] = ['--move', '--bend'].map(asked);
  const [textPath] = loose;
  const formed = !moves.includes(null) && !bends.includes(null) && loose.length === 1 && textPath.endsWith('.holo.md') && flags.every((flag) => FLAGS.includes(flag));
  return {
    textPath,
    png: !flags.includes('--no-png'),
    excalidraw: flags.includes('--excalidraw'),
    moves,
    bends,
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

if (isLaunchedAsCommand(import.meta.url)) {
  try {
    drawFromCommandLine(process.argv.slice(2));
  } catch (error) {
    reportRefusal(error);
  }
}
