// Where the things of a holo text stand, carried inside the SVG drawn from it, so the next drawing of the same text
// puts every thing back where it stood, found by its name, also after Claude moved it by hand.
// They sit in the SVG's <metadata>, which a browser does not draw, one thing per line, in JSON:
//   <holo-places version="1">
//   {"name":"A","kind":"card","x":20,"y":20,"width":185,"height":58}
//   {"name":"F","kind":"fence","x":0,"y":0,"width":400,"height":300}
//   {"kind":"legend","names":["k1","k2"],"x":20,"y":-80,"width":210}      (a legend: its entries and its box)
//   {"kind":"arrow","from":"A","to":"B","label":"reads","bends":[[300,40],[300,90]]}      (an arrow Claude bent by hand)
//   {"kind":"crossing","from":"A","to":"B","over":"C"}      (an arrow from A to B passes over C, and draw.mjs said so)
//   </holo-places>
// The height is what the next drawing measures a thing grown in its words against. An arrow is written with what it joins
// and its label (none, when it has none), for bends.mjs to find it again; only an arrow with bends is written, one with none
// has no bends. What the arrows pass over is carried so the next drawing tells what Claude was told of from what is new:
// an arrow over a thing, the only crossing a drawing is refused for; one with a label is said each time, never refused.
// Only draw.mjs writes them, and it reads back only this form: anything else is said, never guessed (No coincidences).
import { legendFootprint } from './layout.mjs';

import { Refusal, isOverThing } from './refusals.mjs';

const VERSION = '1';
const PLACES = /<holo-places version="([^"]*)">\n([\s\S]*?)<\/holo-places>/;
const BOXED = new Set(['card', 'slot', 'fence', 'person', 'claude', 'text']);

// JSON escapes `<` and `&` as \u003c and \u0026, which JSON.parse reads back: the line is then safe inside XML.
const xmlSafe = (value) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/&/g, '\\u0026');

/**
 * The positions of a drawing, as markup for the metadata of its SVG: the box of every thing of a flowchart block (as
 * `readFlowchart` gives them), placed in `places` ({ boxes, legends }, as `placeThings` gives them), and the bends of those of its
 * `arrows` (`{ from, to, label, bends }`) that have some, and the things they pass over, of `crossings` as `crossingsOf`
 * (refusals.mjs) gives them.
 */
export function positionsMarkup({ boxes, legends }, things, arrows = [], crossings = []) {
  const entries = [
    ...things.filter(({ kind }) => kind !== 'legend').map(({ name, kind }) => {
      const { x, y, width, height } = boxes.get(name);
      return { name, kind, x, y, width, height };
    }),
    ...legends.map(({ x, y, items }) => ({ kind: 'legend', names: items.map(({ name }) => name), x, y, width: legendFootprint(items).width })),
    ...arrows.filter(({ bends = [] }) => bends.length > 0).map(({ from, to, label, bends }) => ({ kind: 'arrow', from, to, label, bends })),
    ...crossings.filter(isOverThing).map(({ from, to, over }) => ({ kind: 'crossing', from, to, over: over.name })),
  ];
  return `<holo-places version="${VERSION}">\n${entries.map((entry) => `${xmlSafe(entry)}\n`).join('')}</holo-places>`;
}

const isName = (value) => typeof value === 'string' && value !== '';

const isPoint = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
const allNumbers = (...values) => values.every(Number.isFinite);

// What a line of the positions needs, by what it is: for its name, then for where it stands, a test and what is said when it fails.
const NEEDS = {
  legend: [
    [(entry) => Array.isArray(entry.names) && entry.names.every(isName), 'a legend needs "names", its entries'],
    [(entry) => allNumbers(entry.x, entry.y, entry.width), 'it needs "x", "y" and "width" as numbers'],
  ],
  arrow: [
    [(entry) => isName(entry.from) && isName(entry.to) && (entry.label === undefined || isName(entry.label)), 'an arrow needs "from" and "to", the things it joins, and its "label" if it has one'],
    [(entry) => Array.isArray(entry.bends) && entry.bends.length > 0 && entry.bends.every(isPoint), 'it needs "bends", its points, each as [x, y] numbers'],
  ],
  crossing: [
    [(entry) => [entry.from, entry.to, entry.over].every(isName), 'a crossing needs "from" and "to", the things the arrow joins, and "over", the thing it passes over'],
  ],
  thing: [
    [(entry) => BOXED.has(entry.kind) && isName(entry.name), 'it needs a "name" and a "kind" holo draws'],
    [(entry) => allNumbers(entry.x, entry.y, entry.width, entry.height), 'it needs "x", "y", "width" and "height" as numbers'],
  ],
};

function entryProblem(line) {
  const entry = line ?? {};
  const shape = ['legend', 'arrow', 'crossing'].includes(entry.kind) ? entry.kind : 'thing';
  return NEEDS[shape].find(([holds]) => !holds(entry))?.[1];
}

function readLine(line, number) {
  let entry;
  let problem;
  try {
    entry = JSON.parse(line);
    problem = entryProblem(entry);
  } catch (error) {
    problem = `it is not JSON (${error.message})`;
  }
  return { entry, problem: problem && `line ${number} of the positions: ${problem}` };
}

function assertReadable(svgPath, problems) {
  if (problems.length > 0) {
    throw new Refusal(`holo did not draw over ${svgPath}, so nothing placed by hand is lost:\n${problems.map((problem) => `- ${problem}`).join('\n')}\n`
      + 'move it away to draw the text from nothing, or fix its positions');
  }
}

/**
 * The positions written by `positionsMarkup` in the SVG `svg` (at `svgPath`, named in refusals):
 * `{ boxes, legends, arrows }`, with `boxes` a Map from name to `{ kind, x, y, width, height }`, `legends` `[{ names, x, y }]`
 * `arrows` the arrows bent by hand, `[{ from, to, label, bends }]`, and `crossings` the things the arrows passed over,
 * as `crossingsOf` (refusals.mjs) gives them, `[{ from, to, over: { kind: 'thing', name } }]`.
 * Throws a Refusal when the SVG carries no positions (render.mjs or a hand drew it) or when they do not read:
 * then the drawing is not drawn over, since what was moved by hand would be lost.
 */
export function readPositions(svg, svgPath) {
  const found = PLACES.exec(svg);
  const lines = found === null || found[1] !== VERSION ? [] : found[2].split('\n').filter((line) => line.trim() !== '');
  const read = lines.map((line, index) => readLine(line, index + 1));
  assertReadable(svgPath, [
    ...(found === null ? ['it carries no positions: draw.mjs did not draw it (render.mjs or a hand did)'] : []),
    ...(found !== null && found[1] !== VERSION ? [`its positions are of version "${found[1]}", draw.mjs reads version ${VERSION}`] : []),
    ...read.map(({ problem }) => problem).filter(Boolean),
  ]);
  const entries = read.map(({ entry }) => entry);
  return {
    boxes: new Map(entries.filter(({ kind }) => BOXED.has(kind)).map(({ name, ...box }) => [name, box])),
    legends: entries.filter(({ kind }) => kind === 'legend').map(({ names, x, y }) => ({ names, x, y })),
    arrows: entries.filter(({ kind }) => kind === 'arrow').map(({ from, to, label, bends }) => ({ from, to, label, bends })),
    crossings: entries.filter(({ kind }) => kind === 'crossing').map(({ from, to, over }) => ({ from, to, over: { kind: 'thing', name: over } })),
  };
}
