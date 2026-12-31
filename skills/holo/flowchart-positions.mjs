// What the positions of a flowchart block say, one line of the zone of holo per thing, so the next drawing of the same
// text puts every thing back where it stood, found by its name, also after Claude moved it with --move. The command carries
// the lines without reading them (positions.mjs, zone.mjs); only the flowchart knows what they say:
//   {"name":"A","kind":"card","x":20,"y":20,"width":185,"height":58}
//   {"name":"F","kind":"fence","x":0,"y":0,"width":400,"height":300}
//   {"kind":"legend","names":["k1","k2"],"x":20,"y":-80,"width":210}      (a legend: its entries and its box)
//   {"kind":"arrow","from":"A","to":"B","label":"reads","bends":[[300,40],[300,90]]}      (an arrow Claude bent with --bend)
//   {"kind":"arrow","from":"A","to":"B","nth":2,"bends":[[300,40]]}      (the second of the arrows from A to B with that label, or none: bends.mjs)
//   {"kind":"crossing","from":"A","to":"B","over":"C"}      (an arrow from A to B passes over C, and draw.mjs said so)
//   {"kind":"crossing","from":"A","to":"B","which":{"label":"reads","nth":1},"over":"C"}      (of more arrows from A to B, the first labelled "reads")
// The height is what the next drawing measures a thing grown in its words against. An arrow is written with what it joins
// and its label (none, when it has none), for bends.mjs to find it again; only an arrow with bends is written, one with none
// has no bends. What the arrows pass over is carried so the next drawing tells what Claude was told of from what is new:
// an arrow over a thing, the only crossing a drawing is refused for; one with a label is said each time, never refused.
// `which` is written only when more arrows go between the same things; a line without it holds for all of them.
// Only the flowchart writes them, and it reads back only this form: anything else is said, never guessed (No coincidences).
import { bentToSave } from './bends.mjs';
import { legendSize } from './holo.mjs';
import { bounds } from './thing-room.mjs';
import { isOverThing } from './crossings.mjs';
import { THING_KINDS } from './thing-kinds.mjs';

const BOXED = new Set(Object.keys(THING_KINDS));

/**
 * The positions of a drawing, in the form `readPositionLines` gives them: the box of every thing of a flowchart block (as
 * `readFlowchart` gives them), placed in `places` ({ boxes, legends }, as `placeThings` gives them), and the bends of those of its
 * `arrows` (`{ from, to, label, bends }`) that have some, and the things they pass over, of `crossings` as `crossingsByArrowOf`
 * (crossings.mjs) gives them.
 */
export function positionsOf({ boxes, legends }, things, arrows = [], crossings = []) {
  return {
    boxes: new Map(things.filter(({ kind }) => kind !== 'legend').map(({ name, kind }) => {
      const { x, y, width, height } = boxes.get(name);
      return [name, { kind, x, y, width, height }];
    })),
    legends: legends.map(({ x, y, items }) => ({ names: items.map(({ name }) => name), x, y, width: legendSize(items).width })),
    arrows: bentToSave(arrows),
    crossings: crossings.filter(isOverThing).map(({ from, to, which, over }) => (
      { from, to, ...(which && { which: { label: which.label, nth: which.nth ?? 1 } }), over: { kind: 'thing', name: over.name } })),
  };
}

const shiftedBox = (box, dx, dy) => ({ ...box, x: box.x + dx, y: box.y + dy });

/** The boxes and the legends of `places` (as `placeThings` or `readPositionLines` gives them) moved by `dx` across and `dy` down. */
export const shiftedPlaces = ({ boxes, legends }, dx, dy) => ({
  boxes: new Map([...boxes].map(([name, box]) => [name, shiftedBox(box, dx, dy)])),
  legends: legends.map((legend) => shiftedBox(legend, dx, dy)),
});

/**
 * The top left corner of a block whose things and legends stand at `places` (as `placeThings` or `readPositionLines` gives them), the bends of its `arrows` with them:
 * what the title of the block stands on; that of `bounds` for a block with none of these.
 */
export function cornerOf({ boxes, legends }, arrows) {
  const points = [...boxes.values(), ...legends, ...arrows.flatMap(({ bends }) => bends.map(([x, y]) => ({ x, y })))];
  const { x, y } = bounds(points.map((point) => ({ x: point.x, y: point.y, width: 0, height: 0 })));
  return { x, y };
}

/** The positions `positions` (as `readPositionLines` gives them) of a block that stands `by`, `{ x, y }`, further across and down on the page than they put it. */
export const positionsShifted = (positions, by) => ({
  ...positions,
  ...shiftedPlaces(positions, by.x, by.y),
  arrows: positions.arrows.map((arrow) => ({ ...arrow, bends: arrow.bends.map(([x, y]) => [x + by.x, y + by.y]) })),
});

/** The positions `positions` (as `positionsOf` and `readPositionLines` give them) as the lines to save, one object per thing. */
export function positionLines({ boxes, legends, arrows, crossings }) {
  return [
    ...[...boxes].map(([name, box]) => ({ name, ...box })),
    ...legends.map((legend) => ({ kind: 'legend', ...legend })),
    ...arrows.map((arrow) => ({ kind: 'arrow', ...arrow })),
    ...crossings.map(({ from, to, which, over }) => ({ kind: 'crossing', from, to, which, over: over.name })),
  ];
}

const isName = (value) => typeof value === 'string' && value !== '';
const isPoint = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
const isWhich = ({ label, nth }) => (label === undefined || isName(label)) && Number.isInteger(nth) && nth > 0;
const allNumbers = (...values) => values.every(Number.isFinite);

// What a line of the positions needs, by what it is: for its name, then for where it stands, a test and what is said when it fails.
const NEEDS = {
  legend: [
    [(entry) => Array.isArray(entry.names) && entry.names.every(isName), 'a legend needs "names", its entries'],
    [(entry) => allNumbers(entry.x, entry.y, entry.width), 'it needs "x", "y" and "width" as numbers'],
  ],
  arrow: [
    [(entry) => isName(entry.from) && isName(entry.to) && (entry.label === undefined || isName(entry.label)), 'an arrow needs "from" and "to", the things it joins, and its "label" if it has one'],
    [(entry) => entry.nth === undefined || (Number.isInteger(entry.nth) && entry.nth > 1), 'its "nth" is which it is of the arrows named alike, 2 or more'],
    [(entry) => Array.isArray(entry.bends) && entry.bends.length > 0 && entry.bends.every(isPoint), 'it needs "bends", its points, each as [x, y] numbers'],
  ],
  crossing: [
    [(entry) => [entry.from, entry.to, entry.over].every(isName), 'a crossing needs "from" and "to", the things the arrow joins, and "over", the thing it passes over'],
    [(entry) => entry.which === undefined || isWhich(entry.which ?? {}), 'its "which" needs "nth", which it is of the arrows named alike, 1 or more, and their "label" if they have one'],
  ],
  thing: [
    [(entry) => BOXED.has(entry.kind) && isName(entry.name), 'it needs a "name" and a "kind" holo draws'],
    [(entry) => allNumbers(entry.x, entry.y, entry.width, entry.height), 'it needs "x", "y", "width" and "height" as numbers'],
  ],
};

function lineProblem(line) {
  const entry = line ?? {};
  const shape = ['legend', 'arrow', 'crossing'].includes(entry.kind) ? entry.kind : 'thing';
  return NEEDS[shape].find(([holds]) => !holds(entry))?.[1];
}

const positionsIn = (lines, named) => ({
  boxes: new Map(lines.filter(({ kind }) => BOXED.has(kind)).map(({ name, ...box }) => [named(name), box])),
  legends: lines.filter(({ kind }) => kind === 'legend').map(({ names, x, y, width }) => ({ names: names.map(named), x, y, width })),
  arrows: lines.filter(({ kind }) => kind === 'arrow').map(({ from, to, label, nth, bends }) => ({ from: named(from), to: named(to), label, ...(nth !== undefined && { nth }), bends })),
  crossings: lines.filter(({ kind }) => kind === 'crossing').map(({ from, to, which, over }) => (
    { from: named(from), to: named(to), ...(which && { which }), over: { kind: 'thing', name: named(over) } })),
});

/**
 * The positions saved as `positionLines` gives them, in `lines` (each line of JSON already read, as the command gives
 * them), each name they say called as `named` calls it now (itself, unless the block was named otherwise when they were
 * saved): `{ positions, problems }`. `positions` is `{ boxes, legends, arrows, crossings }`, with `boxes` a Map from name
 * to `{ kind, x, y, width, height }`, `legends` `[{ names, x, y, width }]`, `arrows` the arrows bent by the command,
 * `[{ from, to, label, nth, bends }]` as `bentToSave` (bends.mjs) gives them, and `crossings` the things the arrows passed over, as `crossingsByArrowOf` (crossings.mjs) gives
 * them, `[{ from, to, which, over: { kind: 'thing', name } }]`; undefined when a line does not read. `problems` says which do
 * not, `{ index, problem }` by their index in `lines`: then the drawing is not made, since what the command moved would
 * be lost, and the command says where it read them.
 */
export function readPositionLines(lines, named = (name) => name) {
  const problems = lines.map((line, index) => ({ index, problem: lineProblem(line) })).filter(({ problem }) => problem !== undefined);
  return { positions: problems.length === 0 ? positionsIn(lines, named) : undefined, problems };
}
