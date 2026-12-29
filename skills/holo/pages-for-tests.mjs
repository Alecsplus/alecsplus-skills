// What the tests that draw the page of a holo text ask of it: the page drawn in their own process, what is given to it, the places it saves,
// the things on its drawing.
import assert from 'node:assert/strict';
import { drawPage } from './blocks.mjs';
import { CARD_COLOR, holo } from './holo.mjs';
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

/** The box of a thing of a drawing, with nothing else of it. */
export const boxOf = ({ x, y, width, height }) => ({ x, y, width, height });
/** The cards of a drawing: its rectangles of the colour of a card. */
export const cards = ({ elements }) => elements.filter(({ type, backgroundColor }) => type === 'rectangle' && backgroundColor === CARD_COLOR);
/** The arrows of a drawing. */
export const arrows = ({ elements }) => elements.filter(({ type }) => type === 'arrow');
/** The texts of a drawing, each the whole element. */
export const words = ({ elements }) => elements.filter(({ type }) => type === 'text');
/** The text of `drawing` that says `content`. */
export const wordNamed = (drawing, content) => words(drawing).find(({ text }) => text === content);
