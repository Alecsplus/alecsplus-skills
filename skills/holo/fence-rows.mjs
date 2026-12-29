// Which fences of a first drawing stand in a row, side by side across its direction: two or more sibling fences no arrow joins
// that all end in one thing outside them, or that one thing all sends to. It is read from the arrows alone, whatever the words say.
// A row is put among the things as one that holds its fences and that nothing draws, so the layout (layout.mjs) places it whole.
import { fencesAround } from './fences.mjs';

/** The kind of a row of fences, which only the layout sees: no text gives it and the page has no figure for it. */
export const FENCE_ROW = 'fence row';

/** What the arrows say of the fences: `shares`, each fence with a thing outside it that it ends in or starts from (`way`), and `isJoined`, whether an arrow joins two sibling fences. */
function tiesOf(things, arrows) {
  const byName = new Map(things.map((thing) => [thing.name, thing]));
  const withFences = (name) => [name, ...fencesAround(name, (inner) => byName.get(inner).parent)];
  const joined = new Set();
  const shares = arrows.flatMap(({ from, to }) => {
    const [start, end] = [withFences(from), withFences(to)];
    const left = start.filter((name) => byName.get(name).kind === 'fence' && !end.includes(name));
    const entered = end.filter((name) => byName.get(name).kind === 'fence' && !start.includes(name));
    left.forEach((one) => entered.forEach((other) => joined.add(`${one} ${other}`).add(`${other} ${one}`)));
    // An arrow between a fence and what it holds shares nothing outside it.
    return start.includes(to) || end.includes(from) ? [] : [
      ...left.map((fence) => ({ fence, thing: to, way: 'into' })),
      ...entered.map((fence) => ({ fence, thing: from, way: 'outOf' })),
    ];
  });
  return { shares: shares.map((share) => ({ ...share, parent: byName.get(share.fence).parent })), isJoined: (one, other) => joined.has(`${one} ${other}`) };
}

/** The most of these fences no arrow joins: from each in turn, every other that is joined to none taken before it. */
function apartOf(fences, isJoined) {
  const taken = fences.map((first) => [first, ...fences.filter((fence) => fence !== first)]
    .reduce((apart, fence) => (apart.some((one) => isJoined(one, fence)) ? apart : [...apart, fence]), []));
  return taken.reduce((most, apart) => (apart.length > most.length ? apart : most), []);
}

/** The rows, each the names of its fences: the longest first, and a fence in one only. */
function rowsOf({ shares, isJoined }) {
  const sharedIn = ({ thing, way, parent }) => JSON.stringify([thing, way, parent]);
  const candidates = [...new Set(shares.map(sharedIn))]
    .map((shared) => [...new Set(shares.filter((share) => sharedIn(share) === shared).map(({ fence }) => fence))]);
  const rows = [];
  const longestLeft = () => candidates.map((fences) => apartOf(fences.filter((fence) => !rows.flat().includes(fence)), isJoined))
    .reduce((longest, fences) => (fences.length > longest.length ? fences : longest), []);
  for (let row = longestLeft(); row.length >= 2; row = longestLeft()) rows.push(row);
  return rows;
}

/**
 * The `things` of a text with each row of fences the `arrows` make among them, before the first of its fences:
 * `{ name, kind: FENCE_ROW, parent, into, outOf }`, with `into` the names of the things all its fences end in and `outOf` those
 * all start from. The fences of a row have it for `parent`. The same things when there is no row.
 */
export function withFenceRows(things, arrows) {
  const ties = tiesOf(things, arrows);
  const rowOfFence = new Map(rowsOf(ties).flatMap((fences) => {
    const sharedBy = (way) => [...new Set(ties.shares.filter((share) => share.way === way).map(({ thing }) => thing))]
      .filter((thing) => fences.every((fence) => ties.shares.some((share) => share.fence === fence && share.way === way && share.thing === thing)));
    // No name a text gives has a space in it.
    const row = { name: `row of ${fences[0]}`, kind: FENCE_ROW, into: sharedBy('into'), outOf: sharedBy('outOf') };
    return fences.map((fence) => [fence, row]);
  }));
  const placed = new Set();
  return things.flatMap((thing) => {
    const row = rowOfFence.get(thing.name);
    const opens = row !== undefined && !placed.has(row);
    placed.add(row);
    return [...(opens ? [{ ...row, parent: thing.parent }] : []), row === undefined ? thing : { ...thing, parent: row.name }];
  });
}
