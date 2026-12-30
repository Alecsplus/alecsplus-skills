#!/usr/bin/env node
// Draws a holo text: `node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]...
// [--bend <from> <to> [<label>] [nth=<n>] [<x>,<y> ...]]...`, or `node draw.mjs <name>.holo.md --check`, which only says whether the
// drawing is still the text. This file reads the command line; what a drawing does is drawing.mjs, a check check.mjs.
// Imported, it gives `drawCommand`: the command run in the directory, with the environment and the two outputs it is given
// (command.mjs), ending with the code the command ends with.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { checkStamp } from './check.mjs';
import { isLaunchedAsCommand, processSurroundings } from './command.mjs';
import { Refusal } from './refusal.mjs';

const CHECK = '--check';
const isCommand = isLaunchedAsCommand(import.meta.url);
// What draws is loaded for a launch that may draw: a check launched answers without it (check.mjs).
const { draw } = isCommand && process.argv.includes(CHECK) ? {} : await import('./drawing.mjs');

const USAGE = 'usage: node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]... [--bend <from> <to> [<label>] [nth=<n>] [<x>,<y> ...]]... (--move and --bend can be repeated), or node draw.mjs <name>.holo.md --check';
const FLAGS = ['--no-png', '--excalidraw', CHECK];
const POINT = /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/;
const NTH = 'nth=';
const COUNT_FROM_ONE = /^[1-9]\d*$/;

/** What `--move` takes, `{ name, x, y, size }`, or null when its words are not a move. */
function moveOf([name, ...numbers]) {
  const [x, y, ...size] = numbers.map(Number);
  return name !== undefined && numbers.length >= 2 && numbers.length <= 4 && [x, y, ...size].every(Number.isFinite) ? { name, x, y, size } : null;
}

/** `[first, others]`: the first of `words` when there is one and `isIt`, and the words after it; else undefined and all of them. */
const headOf = (words, isIt) => (words.length > 0 && isIt(words[0]) ? [words[0], words.slice(1)] : [undefined, words]);

/**
 * What `--bend` takes, `{ from, to, label, nth, points }`, or null when its words are not a bend: the label is the word before the points
 * that is neither a point nor `nth=<n>`, and `nth=<n>`, which of the arrows alike (bends.mjs), comes after it.
 */
function bendOf([from, to, ...rest]) {
  const [label, afterLabel] = headOf(rest, (word) => !POINT.test(word) && !word.startsWith(NTH));
  const [counted, points] = headOf(afterLabel, (word) => word.startsWith(NTH));
  const count = counted?.slice(NTH.length);
  const formed = from !== undefined && to !== undefined && (count === undefined || COUNT_FROM_ONE.test(count)) && points.every((point) => POINT.test(point));
  return formed ? { from, to, label, nth: count && Number(count), points: points.map((point) => point.split(',').map(Number)) } : null;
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

/** What the command line asks: the text, whether only to check it, the outputs, the things to move and the arrows to bend, in the order given; or the problem that stops it. */
function commandOf(args, directory) {
  const { loose, flags, worded } = sorted(args);
  const asked = (flag) => worded.filter((each) => each.flag === flag).map(({ words }) => WORDED[flag](words));
  const [moves, bends] = ['--move', '--bend'].map(asked);
  const [textPath] = loose;
  const check = flags.includes(CHECK);
  // A check draws and writes nothing, so it goes with the text alone.
  const askedTooMuch = check && (flags.length > 1 || worded.length > 0);
  const formed = !askedTooMuch && !moves.includes(null) && !bends.includes(null) && loose.length === 1 && textPath.endsWith('.holo.md') && flags.every((flag) => FLAGS.includes(flag));
  return {
    textPath,
    base: textPath?.slice(0, -'.holo.md'.length),
    check,
    png: !flags.includes('--no-png'),
    excalidraw: flags.includes('--excalidraw'),
    moves,
    bends,
    problem: !formed ? USAGE : !existsSync(path.resolve(directory, textPath)) ? `file not found: ${textPath}` : undefined,
  };
}

/** The code the command ends with once it has drawn or checked, or said why it could not: 0 or 1. */
function drawFromCommandLine(args, surroundings) {
  const command = commandOf(args, surroundings.directory);
  if (command.problem === undefined) {
    (command.check ? checkStamp : draw)(command, surroundings);
  } else {
    surroundings.stderr(`draw.mjs: ${command.problem}\n`);
  }
  return command.problem === undefined ? 0 : 1;
}

function reportRefusal(error, stderr) {
  if (error instanceof Refusal) {
    stderr(`${error.message}\n`);
  } else {
    throw error;
  }
  return 1;
}

/**
 * Runs `node draw.mjs <args>` in the directory of `surroundings`, with its environment and its two outputs (command.mjs), and gives the
 * code it ends with: 0, or 1 when the command line is wrong or a Refusal stopped the drawing, as a broken stamp is one. What is not a Refusal goes up as it is.
 */
export function drawCommand(args, surroundings) {
  let status;
  try {
    status = drawFromCommandLine(args, surroundings);
  } catch (error) {
    status = reportRefusal(error, surroundings.stderr);
  }
  return status;
}

if (isCommand) {
  process.exitCode = drawCommand(process.argv.slice(2), processSurroundings());
}
