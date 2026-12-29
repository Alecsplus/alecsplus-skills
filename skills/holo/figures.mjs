// The figures holo has, a row for each: all of a figure is in its row, so a new one is a new row, and nothing else. A figure stands for a
// thing whoever looks knows by sight, with its name written under it. A row says:
//   node      how Mermaid writes a node of it: the `short` name of its shape there, its `aliases`, and its `brackets` when it has them (flowchart-nodes.mjs)
//   strokes   what it is drawn by, as text, in a square of 100 by 100 (figure-strokes.mjs); it is drawn as large as its strokes are there
import { readStrokes } from './figure-strokes.mjs';

export const FIGURES = {
  database: {
    node: { short: 'cyl', aliases: ['cylinder', 'database', 'db'], brackets: ['[(', ')]'] },
    strokes: readStrokes(`
      shape 4,16 8,11 18,6 32,3 50,2 68,3 82,6 92,11 96,16 96,84 92,89 82,94 68,97 50,98 32,97 18,94 8,89 4,84
      curve 4,16 18,26 50,30 82,26 96,16
      curve 4,39 18,49 50,53 82,49 96,39
      curve 4,61 18,71 50,75 82,71 96,61
    `),
  },
};
