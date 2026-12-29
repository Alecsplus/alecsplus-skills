// The figures holo has, a row for each: all holo does with a figure is in its row. A new one is a new row, and is written as well in the two
// lists whoever writes a holo reads, the table of SKILL.md and references/mermaid.md (figures.test.mjs). A figure stands for a thing whoever
// looks knows by sight, with its name written under it. The name of a row is what holo calls the figure. A row says how it is written, by
// one of the first two, and how it is drawn:
//   node       the shape Mermaid has with that meaning and writes the words of: its `short` name there, its `aliases`, and its `brackets`
//              when it has them (flowchart-nodes.mjs)
//   className  when Mermaid has none, a class of holo, `:::className` (flowchart-nodes.mjs)
//   wordless   the shapes of Mermaid that draw it but leave its words out, which holo does not read: a refusal of one says how the figure
//              is written (flowchart-nodes.mjs)
//   strokes    what it is drawn by, as text, in a square of 100 by 100 (figure-strokes.mjs); it is drawn as large as its strokes are there
// A figure holo has not can be described in the holo text itself (described-figures.mjs), and from there it is a figure as these.
import { readStrokes } from './figure-strokes.mjs';

// The body of a database, of rows or of documents.
const CYLINDER = `
  shape 4,16 8,11 18,6 32,3 50,2 68,3 82,6 92,11 96,16 96,84 92,89 82,94 68,97 50,98 32,97 18,94 8,89 4,84
  curve 4,16 18,26 50,30 82,26 96,16`;

export const FIGURES = {
  database: {
    node: { short: 'cyl', aliases: ['cylinder', 'database', 'db'], brackets: ['[(', ')]'] },
    strokes: readStrokes(`${CYLINDER}
      curve 4,39 18,49 50,53 82,49 96,39
      curve 4,61 18,71 50,75 82,71 96,61
    `),
  },
  'document database': {
    className: 'documents',
    strokes: readStrokes(`${CYLINDER}
      line 40,44 33,47 33,59 26,64 33,69 33,81 40,84
      line 60,44 67,47 67,59 74,64 67,69 67,81 60,84
    `),
  },
  procedure: {
    className: 'procedure',
    strokes: readStrokes(`
      shape 42,2 58,2 61,15 71,19 82,11 93,23 85,34 89,43 98,45 98,58 88,61 84,70 92,81 80,92 69,84 60,88 57,98 43,98 40,88 31,84 20,92 8,80 16,69 12,60 2,57 2,43 12,40 16,31 8,20 20,8 31,16 40,12
      circle 50,50 15
    `),
  },
  clock: {
    className: 'clock',
    strokes: readStrokes(`
      circle 50,50 46
      line 50,20 50,50 72,62
    `),
  },
  wait: {
    className: 'wait',
    wordless: ['hourglass', 'collate'],
    strokes: readStrokes(`
      line 14,4 86,4
      line 14,96 86,96
      shape 22,6 78,6 76,24 54,50 76,76 78,94 22,94 24,76 46,50 24,24
      line 34,84 66,84
    `),
  },
  stop: {
    className: 'stop',
    wordless: ['fr-circ', 'framed-circle', 'stop'],
    strokes: readStrokes(`
      shape 31,4 69,4 96,31 96,69 69,96 31,96 4,69 4,31
      line 24,50 76,50
    `),
  },
  cache: {
    className: 'cache',
    wordless: ['bolt', 'com-link', 'lightning-bolt'],
    strokes: readStrokes(`
      shape 4,4 96,4 96,96 4,96
      shape 60,12 26,56 48,56 38,88 74,42 52,42
    `),
  },
  phone: {
    className: 'phone',
    strokes: readStrokes(`
      shape 24,7 29,2 71,2 76,7 76,93 71,98 29,98 24,93
      line 40,12 60,12
      circle 50,86 5
    `),
  },
  document: {
    node: { short: 'doc', aliases: ['document'] },
    strokes: readStrokes(`
      shape 14,3 64,3 86,25 86,97 14,97
      line 64,3 64,25 86,25
      line 26,38 74,38
      line 26,53 74,53
      line 26,68 74,68
      line 26,82 56,82
    `),
  },
  files: {
    node: { short: 'docs', aliases: ['documents', 'st-doc', 'stacked-document'] },
    strokes: readStrokes(`
      shape 30,2 94,2 94,76 30,76
      shape 18,13 82,13 82,87 18,87
      shape 6,24 54,24 70,40 70,98 6,98
      line 54,24 54,40 70,40
      line 17,55 58,55
      line 17,69 58,69
      line 17,83 44,83
    `),
  },
  cloud: {
    node: { short: 'cloud', aliases: [] },
    strokes: readStrokes(`
      shape 22,82 12,80 5,74 2,65 4,56 10,50 19,47 20,36 25,27 33,20 43,18 53,21 60,28 68,24 77,26 83,34 84,45 92,48 97,56 98,66 94,75 88,80 78,82
    `),
  },
  browser: {
    node: { short: 'browser', aliases: [] },
    strokes: readStrokes(`
      shape 2,10 98,10 98,90 2,90
      line 2,30 98,30
      circle 11,20 3
      circle 21,20 3
      circle 31,20 3
      shape 42,16 90,16 90,24 42,24
      line 14,50 56,50
      line 14,68 84,68
    `),
  },
};

// The names the figure of the row `name` goes by: that of the row, and the class or the short name it is written with.
const namesOf = (name) => [name, FIGURES[name].className ?? FIGURES[name].node.short];

/** The row of `FIGURES` whose figure goes by `name`, that of the row or the one it is written with; undefined when none does. */
export const holoFigureNamed = (name) => Object.keys(FIGURES).find((row) => namesOf(row).includes(name));

/**
 * The figure `name`, a row of `FIGURES` or a name `described` has (a Map: the strokes of each figure the text describes, by its name):
 * `{ figureName, strokes }`. The one the text describes wins over the one of holo that goes by the same name, so a holo saved with it
 * stays as it is the day holo has that figure too.
 */
export function figureNamed(name, described) {
  const names = Object.hasOwn(FIGURES, name) ? namesOf(name) : [name];
  const ofText = names.find((each) => described.has(each));
  return ofText === undefined ? { figureName: name, strokes: FIGURES[name].strokes } : { figureName: ofText, strokes: described.get(ofText) };
}
