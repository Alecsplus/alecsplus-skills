// What the drawers of things that stand in columns share (sequence.mjs, timeline.mjs): where a refusal says to fix the
// place of a column, and the lines of the positions a column saves.

import { readPositionLines } from './flowchart-positions.mjs';
import { moveSaid, quoted } from './refusals.mjs';

/** What a refusal says to fix a column's place: the --move that put it, the --move of its block, the saved place unless a hand spoils it. */
export function placedBy(name, { moves, movedBy, handed, saved }) {
  const hand = moves.findLast((move) => move.name === name);
  return hand !== undefined ? moveSaid(hand) : movedBy ?? (saved && !handed ? `the position of ${name} (--move ${quoted(name)} <x> <y>)` : undefined);
}

/**
 * The positions saved of a drawer of columns, `{ positions, problems }` as `readPositionLines` gives them, but for the lines that are
 * not of a column, whose kind is none of `kinds`: each is a problem that says `saved`, what the drawer saves.
 */
export function readColumnLines(lines, named, { kinds, saved }) {
  const read = readPositionLines(lines, named);
  const strangers = lines.map((line, index) => ({ line, index })).filter(({ line, index }) => !kinds.includes(line?.kind) && read.problems.every((problem) => problem.index !== index))
    .map(({ index }) => ({ index, problem: saved }));
  const problems = [...read.problems, ...strangers].sort((one, other) => one.index - other.index);
  return { positions: problems.length === 0 ? read.positions : undefined, problems };
}
