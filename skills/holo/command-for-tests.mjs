// What the tests that try the command of draw.mjs ask of it: a directory of their own, the command run in their own process or launched in
// one of its own, what it saved.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drawCommand } from './draw.mjs';
import { positionLines, readPositionLines } from './flowchart-positions.mjs';
import { textOf } from './texts-for-tests.mjs';
import { readZone } from './zone.mjs';

// Writes the text `name` with the lines `block`, keeping its zone of holo as Claude does when it changes a block.
function writeKeepingZone(directory, name, ...block) {
  const textPath = join(directory, `${name}.holo.md`);
  const written = existsSync(textPath) ? readFileSync(textPath, 'utf8') : '';
  writeFileSync(textPath, `${textOf(...block)}${written.slice(readZone(written, textPath).text.length)}`);
}

/** Gives `use` a directory of its own, removed when it ends, and the function that writes a flowchart text in it by name. */
export function inDirectory(use) {
  const directory = mkdtempSync(join(tmpdir(), 'holo-draw-'));
  try {
    return use(directory, (name, ...block) => writeKeepingZone(directory, name, ...block));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/**
 * Runs the command of draw.mjs in `directory` in this process, with no browser on the PATH: what it printed (what it said on stderr when it
 * ended with a code other than 0), and how it ended.
 */
export function drawIn(directory, ...args) {
  const [stdout, stderr] = [[], []];
  const status = drawCommand(args, { directory, environment: { PATH: '' }, stdout: (text) => stdout.push(text), stderr: (text) => stderr.push(text) });
  return { output: (status === 0 ? stdout : stderr).join(''), status };
}

/**
 * Launches the script at `script`, draw.mjs or another beside it, as a command in `directory` with no browser on the PATH: what it printed
 * (what it said on stderr when it ended with a code other than 0), and how it ended. Only what a command is as a command is tried this way;
 * the drawing is tried by `drawIn`, which is much faster.
 */
export function launchIn(directory, script, ...args) {
  try {
    return { output: execFileSync(process.execPath, [script, ...args], { cwd: directory, encoding: 'utf8', env: { PATH: '' }, stdio: 'pipe' }), status: 0 };
  } catch (error) {
    return { output: error.stderr, status: error.status };
  }
}

/** What the command of draw.mjs run by `drawIn` printed; when it ends with a code other than 0, it throws with what it said. */
export function printedBy(directory, ...args) {
  const { output, status } = drawIn(directory, ...args);
  assert.equal(status, 0, output);
  return output;
}

/** An SVG as draw.mjs wrote it before the zone, carrying the positions `positions` in its metadata. */
export const svgBeforeTheZone = (positions) => `<svg><metadata><holo-places version="1">\n${positionLines(positions).map((line) => `${JSON.stringify(line)}\n`).join('')}</holo-places></metadata></svg>`;

const textBeside = (svgPath) => svgPath.replace(/\.svg$/, '.holo.md');
/** The positions the zone of the text beside the SVG at `svgPath` carries, as the flowchart reads them. */
export function placesIn(svgPath) {
  const { positions, problems } = readPositionLines(readZone(readFileSync(textBeside(svgPath), 'utf8'), textBeside(svgPath)).zone.lines.map(({ line }) => line));
  assert.deepEqual(problems, []);
  return positions;
}
