#!/usr/bin/env node
// Draws a holo text: `node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]...
// [--bend <from> <to> [<label>] [<x>,<y> ...]]...` reads the text (holo-text.mjs) and has its block drawn by the drawer of
// its type (drawers.mjs), on pages of holo.mjs that say the sentence of the text, from the positions the drawing before
// saved in the SVG beside the text, with each --move and --bend given, in order: what each does is the drawer's
// (flowchart.mjs). Then it writes beside the text `<name>.svg` carrying the positions the drawer gives, `<name>.png` for
// Claude to look at unless `--no-png`, and `<name>.excalidraw` with `--excalidraw`; it says, as the drawer gives them by
// list (SAYS), by name each thing made wider or taller for its words and
// standing where it stood, each thing whose words took more room and that had to stand elsewhere, each new thing, but
// nothing of a thing moved by hand, each bend kept from the drawing before that no arrow of the text takes now
// (`dropped bends:`), each arrow that passes over a thing it does not join, over a label, its own too, or over the name of
// a fence, any arrow, also one that joins the fence or goes into it, each label over another label, over a thing, across
// the border of a fence or over the name of a fence, and the sentence and its sources.
// A text holo does not read, a drawing that fails a measure, or an SVG beside the text that does not carry readable
// positions is refused with every problem listed; nothing is written.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { holo, spokenSentence } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { isLaunchedAsCommand } from './command.mjs';
import { drawerFor } from './drawers.mjs';
import { Refusal, assertNoProblems, labelSaid, overSaid } from './refusals.mjs';
import { renderSvg, writePng } from './render.mjs';

const provisional = (where) => `in a provisional place ${where}`;

/** The line the command says for what an arrow or its label passes over, as `crossingsOf` (refusals.mjs) gives it. */
export const crossingSaid = ({ from, to, label, over }) => `crosses: ${label === undefined ? `arrow ${from} → ${to}` : labelSaid({ from, to, label })} over ${overSaid(over)}`;
// What the command says of each thing placed again, as lines, by the list the drawer gives it in, in this order;
// then of each arrow passing over a thing, a label or the name of a fence, and each label over a label, a thing, the
// border of a fence or the name of a fence, by `crossingsOf` (refusals.mjs).
const SAYS = {
  stayed: ({ name, was, size }) => [
    ...(size.width > was.width ? [`wider: ${name}, ${size.width} px so its words fit`] : []),
    ...(size.height > was.height ? [`taller: ${name}, ${size.height} px so its words fit`] : []),
  ],
  moved: ({ name, where }) => [`moved: ${name}, ${provisional(where)}`],
  news: ({ name, where }) => [`new: ${name}, ${provisional(where)}`],
  dropped: ({ from, to, label }) => [`dropped bends: arrow ${from} → ${to}${label === undefined ? '' : ` labelled "${label}"`}`],
  crosses: (crossing) => [crossingSaid(crossing)],
};

function draw({ textPath, png, excalidraw, moves, bends }) {
  const base = textPath.slice(0, -'.holo.md'.length);
  const svgPath = `${base}.svg`;
  const writtenIn = `the text ${textPath}`;
  const read = readHoloText(readFileSync(textPath, 'utf8'));
  assertNoProblems(svgPath, writtenIn, read.problems);
  const [{ type, diagram }] = read.blocks;
  const newPage = () => holo({ says: read.says, sources: read.sources, writtenIn });
  const saved = existsSync(svgPath) ? readFileSync(svgPath, 'utf8') : undefined;
  const { drawing, positions, saying } = drawerFor(type).draw(diagram, { newPage, saved, hands: { moves, bends }, svgPath });
  const rendered = renderSvg(drawing, { metadata: positions });
  writeFileSync(svgPath, rendered.svg);
  console.log(svgPath);
  if (png) writePng(rendered, `${base}.png`);
  if (excalidraw) {
    writeFileSync(`${base}.excalidraw`, JSON.stringify(drawing, null, 2));
    console.log(`${base}.excalidraw`);
  }
  Object.entries(SAYS).forEach(([list, say]) => saying[list].flatMap(say).forEach((line) => console.log(line)));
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
