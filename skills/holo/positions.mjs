// Where the things of a holo text stand, carried inside the SVG drawn from it, so the next drawing of the same text
// puts every thing back where it stood, found by its name, also after Claude moved it by hand.
// They sit in the SVG's <metadata>, which a browser does not draw, one thing per line, in JSON:
//   <holo-places version="1">
//   {"name":"A","kind":"card","x":20,"y":20,"width":185,"height":58}
//   {"name":"F","kind":"fence","x":0,"y":0,"width":400,"height":300}
//   {"kind":"legend","names":["k1","k2"],"x":20,"y":-80,"width":210}      (a legend: its entries and its box)
//   </holo-places>
// The height is what the next drawing measures a thing grown in its words against. A drawing written before it was
// kept has it only for a fence and a slot: the others are read without it, and their words give it.
// Only draw.mjs writes them, and it reads back only this form: anything else is said, never guessed (No coincidences).
import { legendFootprint } from './layout.mjs';
import { Refusal } from './refusals.mjs';

const VERSION = '1';
const PLACES = /<holo-places version="([^"]*)">\n([\s\S]*?)<\/holo-places>/;
// The kinds whose height is not in their words: a drawing without it does not read.
const SIZED = new Set(['fence', 'slot']);
const BOXED = new Set(['card', 'slot', 'fence', 'person', 'claude', 'text']);

// JSON escapes `<` and `&` as \u003c and \u0026, which JSON.parse reads back: the line is then safe inside XML.
const xmlSafe = (value) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/&/g, '\\u0026');

/**
 * The positions of a drawing, as markup for the metadata of its SVG: the box of every thing of a holo text read by
 * `readHoloText`, placed in `places` ({ boxes, legends }, as `placeThings` gives them).
 */
export function positionsMarkup({ boxes, legends }, things) {
  const entries = [
    ...things.filter(({ kind }) => kind !== 'legend').map(({ name, kind }) => {
      const { x, y, width, height } = boxes.get(name);
      return { name, kind, x, y, width, height };
    }),
    ...legends.map(({ x, y, items }) => ({ kind: 'legend', names: items.map(({ name }) => name), x, y, width: legendFootprint(items).width })),
  ];
  return `<holo-places version="${VERSION}">\n${entries.map((entry) => `${xmlSafe(entry)}\n`).join('')}</holo-places>`;
}

const isName = (value) => typeof value === 'string' && value !== '';

function entryProblem(entry) {
  const legend = entry?.kind === 'legend';
  const named = legend ? Array.isArray(entry.names) && entry.names.every(isName) : BOXED.has(entry?.kind) && isName(entry.name);
  const sized = SIZED.has(entry?.kind) || entry?.height !== undefined;
  const placed = [entry?.x, entry?.y, entry?.width, ...(sized ? [entry.height] : [])].every(Number.isFinite);
  return [
    [named, legend ? 'a legend needs "names", its entries' : 'it needs a "name" and a "kind" holo draws'],
    [placed, `it needs "x", "y" and "width" as numbers${sized ? ', and "height"' : ''}`],
  ].find(([good]) => !good)?.[1];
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
 * `{ boxes, legends }`, with `boxes` a Map from name to `{ kind, x, y, width, height? }` and `legends` `[{ names, x, y }]`.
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
    boxes: new Map(entries.filter(({ kind }) => kind !== 'legend').map(({ name, ...box }) => [name, box])),
    legends: entries.filter(({ kind }) => kind === 'legend').map(({ names, x, y }) => ({ names, x, y })),
  };
}
