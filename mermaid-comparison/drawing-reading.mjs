// What Mermaid shows of a writing: its words from the drawing, not from what Mermaid keeps inside; what a drawing does not say (who an
// arrow joins, the numbers of a chart, the section of a moment) from the structure a way of asking gives (mermaid-12.mjs, mermaid-13.mjs).
import { shown, shownOnOneLine, wordsIn } from './shown-words.mjs';

const all = (page, selector) => [...page.querySelectorAll(selector)];
/** The words of every label in `holder`; of a thing with no words Mermaid may draw no label. */
const wordsAt = (holder, selector) => shown(all(holder, selector).map(wordsIn).join('\n'));

function readThings(page, { arrows, labels }) {
  const words = new Map(all(page, labels.arrow).map((label) => [label.closest('[data-id]').dataset.id, shown(wordsIn(label))]));
  return {
    things: all(page, '.node, .cluster').map((thing) => wordsAt(thing, labels.thing)).sort(),
    arrows: arrows.map(({ from, to, id }) => [from, to, words.get(id) ?? '']),
  };
}

function readSequence(page, { lines, labels }) {
  const words = { message: all(page, '.messageText'), note: all(page, '.noteText') };
  return {
    participants: all(page, labels.participant).map((participant) => wordsAt(participant, 'text')).sort(),
    lines: lines.map(({ kind, from, to }) => [from, to, shown(wordsIn(words[kind].shift()))]),
  };
}

function readXychart(page, { range, bar, line }) {
  const wordsOf = (selector) => all(page, selector).map((text) => shownOnOneLine(wordsIn(text)));
  const places = all(page, '[class*="line-plot"] path').flatMap((path) => path.getAttribute('d').match(/-?[\d.]+(?=,)/g));
  return {
    titles: ['.chart-title', '.bottom-axis .title', '.left-axis .title'].map((title) => wordsOf(`${title} text`).join(' ')),
    categories: wordsOf('.bottom-axis .label text'),
    range,
    bar,
    line,
    // Two values in one place are seen as one.
    bars: new Set(all(page, '[class*="bar-plot"] rect').map((rect) => rect.getAttribute('x'))).size,
    points: new Set(places).size,
  };
}

/** The events of a moment are drawn after it, before the next; its section is a number in `sectionsOfMoments`, -1 for none. */
function readTimeline(page, { sectionsOfMoments }) {
  const wordsOf = (holder, selector) => shownOnOneLine(all(holder, selector).map(wordsIn).join(' '));
  const nodes = all(page, '.timeline-node').map((node) => ({ words: wordsOf(node, 'text'), wrapper: node.closest('.taskWrapper, .eventWrapper') }));
  const reading = { title: wordsOf(page, 'svg > text'), sections: [], moments: [] };
  for (const { words, wrapper } of nodes) {
    if (wrapper === null) reading.sections.push(words);
    else if (wrapper.matches('.eventWrapper')) reading.moments.at(-1).events.push(words);
    else reading.moments.push({ section: sectionsOfMoments[reading.moments.length], words, events: [] });
  }
  return reading;
}

/** The title a frontmatter gives a block, of any type: of its words, Mermaid writes only these outside of every group, or in the one of the title of a chart. */
const readTitle = (page) => ({ title: shown(all(page, 'svg > text, .chart-title text').map(wordsIn).join('\n')) });

/** For each type of block, its reading from the page that holds the drawing and from the structure of the block. */
export const DRAWING_READINGS = {
  flowchart: readThings, state: readThings, sequence: readSequence, xychart: readXychart, timeline: readTimeline, title: readTitle,
};
