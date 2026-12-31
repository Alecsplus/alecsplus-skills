// What the tests of two opposite arrows between the same two things (arrow-ends.mjs) share: the things they join, where these stand
// around each other, and that the arrows open away from each other. Used by arrow-ends.test.mjs and the opposite-arrows-*.test.mjs,
// divided by the thing the arrows join, so that `node --test` runs them at the same time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowEnds } from './arrow-ends.mjs';
import { drawnLine, leftOf } from './drawn-line.mjs';
import { FIGURES } from './figures.mjs';
import { passingOver } from './strokes.mjs';
import { footprint, partsAt } from './thing-room.mjs';
import { arrow, card } from './things-for-tests.mjs';

/** Names of a thing: short, long, and of many lines. */
export const NAMES = ['you', 'the person at the cash desk', 'who opens<br>the store<br>early<br>in the<br>morning'];
const TILL = [{ line: [[22, 4], [78, 4], [78, 60], [22, 60], [22, 4]] }];
// What two opposite arrows join, by what it is called: a thing of one part, or a figure with its name beside it or under it.
const JOINED = {
  'a card': { kind: 'card' },
  'a person': { kind: 'person' },
  'a claude': { kind: 'claude' },
  'a figure of holo': { kind: 'figure', figure: FIGURES.database.strokes },
  'a described figure': { kind: 'figure', figure: TILL },
};

/** The ways from one thing to the other: across the page, down it and slanting, each in both directions. */
export const WAYS = [[1, 0], [0, 1], [1, 1], [1, 0.4], [0.4, 1], [1, -1], [1, -0.4], [0.4, -1]].flatMap(([x, y]) => [[x, y], [-x, -y]]);

/** Where `one` and `other` stand when the middle of `other` is along `way` from that of `one`, `gap` px between them. */
export function placedAlong([one, other], [wayX, wayY], gap) {
  const [first, second] = [one, other].map((thing) => footprint(thing, 100));
  const middle = [wayX * ((first.width + second.width) / 2 + gap), wayY * ((first.height + second.height) / 2 + gap)];
  const around = ([x, y], { width, height }) => ({ x: x - width / 2, y: y - height / 2, width, height });
  return new Map([[one.name, around([0, 0], first)], [other.name, around(middle, second)]]);
}

/**
 * That `there` and `back`, the ends of two opposite arrows, are never nearer along the lines the page draws than at their ends, nor do
 * they meet: how far apart they are is measured square to `there`, which bows away from `back`.
 */
export function assertOpenApart(there, back, where) {
  const [awayX, awayY] = leftOf(...there);
  const reversed = [...drawnLine(back)].reverse();
  const apart = drawnLine(there).map(([x, y], index) => (x - reversed[index][0]) * awayX + (y - reversed[index][1]) * awayY);
  const atEnds = Math.min(apart[0], apart.at(-1));
  assert.ok(apart.every((value) => value > 0 && value >= atEnds), `${where}: from start to end ${apart.map(Math.round)} px apart, between ${JSON.stringify([there, back])}`);
}

/** That each two opposite ones of `arrows` between the two `things`, all around each other, near and far, open away from each other, written in this order or the other way round. */
export function assertOppositeOpenApart(things, arrows) {
  for (const way of WAYS) {
    for (const gap of [60, 298]) {
      const around = placedAlong(things, way, gap);
      const where = `${things.map(({ kind, shape = kind, text }) => `${shape} "${text}"`).join(' and ')}, ${way}, ${gap} px`;
      for (const written of [arrows, [...arrows].reverse()]) {
        const ends = arrowEnds(written, things, around);
        const going = (from) => ends.filter((_, index) => written[index].from === from);
        for (const there of going(things[0].name)) for (const back of going(things[1].name)) assertOpenApart(there, back, where);
      }
    }
  }
}

/** Tests that two opposite arrows open away from each other between `one`, a name of `JOINED`, and each of `JOINED`, the name of `one` short or long. */
export function testOppositeOpenApartFrom(one) {
  for (const [other, drawn] of Object.entries(JOINED)) {
    test(`two opposite arrows between ${one} and ${other} open away from each other, the name of the first short or long`, () => {
      for (const text of NAMES) assertOppositeOpenApart([{ ...card('A'), ...JOINED[one], text }, { ...card('B'), ...drawn }], [arrow('A', 'B'), arrow('B', 'A')]);
    });
  }
}

/** That the arrows there and back between the two `things`, placed in `around`, with no label and with one each, pass over neither the figure nor the name of either. */
export function assertPassOverNoPart(things, around) {
  // The ends stand in whole pixels, so one may be less than a pixel inside the part it lands on.
  const within = ({ x, y, width, height }) => ({ x: x + 1, y: y + 1, width: width - 2, height: height - 2 });
  const parts = things.flatMap((thing) => partsAt(thing, around.get(thing.name)));
  for (const labels of [[], ['chiede', 'risponde']]) {
    for (const ends of arrowEnds([arrow('A', 'B', labels[0]), arrow('B', 'A', labels[1])], things, around)) {
      assert.ok(!parts.map(within).some(passingOver(drawnLine(ends))),
        `${things.map(({ kind, text }) => `${kind} "${text}"`).join(' and ')}, labels ${labels}: ${JSON.stringify(ends)} passes over one of ${JSON.stringify(parts)}`);
    }
  }
}

/** Tests that two opposite arrows between a thing of the kind `one` and one of the kind `other`, wherever it stands around the first, pass over neither the figure nor the name of either. */
export function testPassOverNoPart(one, other) {
  test(`two opposite arrows between a ${one} and a ${other} pass over neither the figure nor the name of either, wherever the second stands around the first`, () => {
    for (const text of NAMES) {
      for (const otherText of NAMES) {
        const things = [{ ...card('A'), kind: one, text }, { ...card('B'), kind: other, text: otherText }];
        for (const way of WAYS) for (const gap of [60, 298]) assertPassOverNoPart(things, placedAlong(things, way, gap));
      }
    }
  });
}
