#!/usr/bin/env node
// Draws a holo text: `node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]...
// [--bend <from> <to> [<label>] [<x>,<y> ...]]...`. This file reads the command line; what a drawing does is drawing.mjs.
// Imported, it gives `drawCommand`: the command run in the directory, with the environment and the two outputs it is given
// (command.mjs), ending with the code the command ends with.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { isLaunchedAsCommand, processSurroundings } from './command.mjs';
import { draw } from './drawing.mjs';
import { Refusal } from './refusal.mjs';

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
function commandOf(args, directory) {
  const { loose, flags, worded } = sorted(args);
  const asked = (flag) => worded.filter((each) => each.flag === flag).map(({ words }) => WORDED[flag](words));
  const [moves, bends] = ['--move', '--bend'].map(asked);
  const [textPath] = loose;
  const formed = !moves.includes(null) && !bends.includes(null) && loose.length === 1 && textPath.endsWith('.holo.md') && flags.every((flag) => FLAGS.includes(flag));
  return {
    textPath,
    base: textPath?.slice(0, -'.holo.md'.length),
    png: !flags.includes('--no-png'),
    excalidraw: flags.includes('--excalidraw'),
    moves,
    bends,
    problem: !formed ? USAGE : !existsSync(path.resolve(directory, textPath)) ? `file not found: ${textPath}` : undefined,
  };
}

/** The code the command ends with once it has drawn, or said why it could not: 0 or 1. */
function drawFromCommandLine(args, surroundings) {
  const command = commandOf(args, surroundings.directory);
  if (command.problem === undefined) {
    draw(command, surroundings);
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
 * code it ends with: 0, or 1 when the command line is wrong or a Refusal stopped the drawing. What is not a Refusal goes up as it is.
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

if (isLaunchedAsCommand(import.meta.url)) {
  process.exitCode = drawCommand(process.argv.slice(2), processSurroundings());
}
