// What the tests that draw the page of a holo text ask of it: the page drawn in their own process, what is given to it, the places it saves.
import assert from 'node:assert/strict';
import { drawPage } from './blocks.mjs';
import { holo } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { assertZoneReads, readZone, withZone } from './zone.mjs';

export const NOTHING_GIVEN = { moves: [], bends: [] };

/** The page of the text `markdown` drawn, from the lines `saved` of the drawing before (none: a first drawing), with what is `given`. */
export function drawn(markdown, saved, given = NOTHING_GIVEN) {
  const read = readHoloText(markdown);
  assert.deepEqual(read.problems, []);
  const before = saved === undefined ? undefined : readZone(withZone('', '<svg/>', saved), 't.holo.md').zone;
  return drawPage(read, {
    newPage: () => holo({ says: read.says, sources: read.sources, writtenIn: 'the text t.holo.md' }),
    before: before && { lines: before.lines, problems: before.problems },
    refuseBefore: (problems) => assertZoneReads('t.holo.md', problems),
    given,
    svgPath: 't.svg',
  });
}

/** What is given to move each thing of `moves`, `[name, x, y, width, height]`, width and height only when given, as `--move` does. */
export const moving = (...moves) => ({ moves: moves.map(([name, x, y, ...size]) => ({ name, x, y, size })), bends: [] });

/** The line the drawn page saves for the thing `name`. */
export const placeOf = ({ positions }, name) => positions.find((line) => line.name === name);
