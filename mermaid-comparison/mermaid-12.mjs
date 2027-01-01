// How Mermaid 12 is asked what a drawing does not say. Its `mermaidAPI` gives the database of a block; its labels are HTML.

const withIds = (arrows) => arrows.map(([from, to, id]) => ({ from, to, id }));
const valuesOf = (plots, type) => plots.filter((plot) => plot.type === type).flatMap(({ data }) => data.map(([, value]) => value));
const LABELS = { thing: '.nodeLabel', arrow: '.edgeLabels .label[data-id] span.edgeLabel' };

const STRUCTURES = {
  flowchart: (database) => ({ labels: LABELS, arrows: withIds(database.getEdges().map(({ start, end, id }) => [start, end, id])) }),
  state: (database) => ({ labels: LABELS, arrows: withIds(database.getRelations().map(({ id1, id2 }, index) => [id1, id2, `edge${index}`])) }),
  sequence: (database) => ({
    labels: { participant: '[data-et="participant"]' },
    lines: database.getMessages().filter(({ from, message }) => from !== undefined && message !== undefined)
      .map(({ from, to, placement }) => ({ kind: placement === undefined ? 'message' : 'note', from, to })),
  }),
  xychart: (database) => {
    const { yAxis, plots } = database.getXYChartData();
    return { range: [yAxis.min, yAxis.max], bar: valuesOf(plots, 'bar'), line: valuesOf(plots, 'line') };
  },
  title: () => undefined, // the drawing says it all
  timeline: (database) => ({ sectionsOfMoments: database.getTasks().map(({ section }) => database.getSections().indexOf(section)) }),
};

export const MERMAID_12 = {
  name: 'as Mermaid 12',
  structureOf: async (mermaid, type, text) => STRUCTURES[type]((await mermaid.mermaidAPI.getDiagramFromText(text)).db),
  /** Mermaid 12 reads Markdown with the package `marked`. */
  emphasisFinder: async (importOfMermaid) => {
    const { marked } = await importOfMermaid('marked');
    const hasEmphasis = (tokens) => tokens.some(({ type, tokens: inside = [] }) => type === 'em' || type === 'strong' || hasEmphasis(inside));
    return (words) => hasEmphasis(marked.Lexer.lexInline(words));
  },
};
