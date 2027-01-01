// How Mermaid 13 is asked what a drawing does not say. Its `prepare` gives the model of a block; its labels are SVG.

const LABELS = { thing: 'text', arrow: '.edgeLabels .edgeLabel[data-id] text' };
const valuesOf = (plots, kind) => plots.filter((plot) => plot.kind === kind).flatMap(({ values }) => values);
const LINES = {
  message: ({ from, to }) => [{ kind: 'message', from, to }],
  note: ({ participants }) => [{ kind: 'note', from: participants[0], to: participants.at(-1) }],
};

const STRUCTURES = {
  flowchart: ({ edges }) => ({ labels: LABELS, arrows: edges.map(({ start, end, id }) => ({ from: start, to: end, id })) }),
  state: ({ transitions }) => ({ labels: LABELS, arrows: transitions }),
  sequence: ({ statements }) => ({
    labels: { participant: '.actor-top' },
    lines: statements.flatMap((statement) => LINES[statement.kind]?.(statement) ?? []),
  }),
  xychart: ({ yAxis, plots }) => ({ range: [yAxis.min, yAxis.max], bar: valuesOf(plots, 'bar'), line: valuesOf(plots, 'line') }),
  title: () => undefined, // the drawing says it all
  timeline: ({ periods }) => ({ sectionsOfMoments: periods.map(({ section = -1 }) => section) }),
};

export const MERMAID_13 = {
  name: 'as Mermaid 13',
  structureOf: async (mermaid, type, text) => STRUCTURES[type]((await mermaid.prepare(text)).parse.model),
  /**
   * Mermaid 13 reads the emphasis of a label by itself, in the package it exports for whoever lays out labels: asked as the
   * state diagrams ask it, in `markdown`, where it takes the backticks of a piece of code away too.
   */
  emphasisFinder: async (importOfMermaid) => {
    const { layoutLabel, tableMeasurer, Style, DEFAULT_FONT_FAMILY } = await importOfMermaid('@mermaid-js/core/text');
    const font = { family: DEFAULT_FONT_FAMILY, size: 14 };
    const emphasized = Style.Bold | Style.Italic | Style.Mono;
    return (words) => layoutLabel(words, font, Infinity, tableMeasurer, { markup: 'markdown' }).lines.flat().some(({ style }) => (style & emphasized) !== 0);
  },
};
