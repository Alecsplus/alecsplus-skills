// What holo reads of a writing, in the same shape as what Mermaid shows of it (drawing-reading.mjs).
import { readHoloText } from '../skills/holo/holo-text.mjs';
import { shown, shownOnOneLine, withCorner } from './shown-words.mjs';
import { brokenOn } from './writing-name.mjs';

// The start and the end of a state diagram have `[*]` for words in what holo reads, and are drawn as marks with none.
const DRAWN_WITHOUT_WORDS = ['start', 'end'];
const wordsOfThing = ({ kind, text, corner }) => (DRAWN_WITHOUT_WORDS.includes(kind) ? '' : shown(withCorner(text, corner)));
const wordsOfThings = ({ things }) => things.map(wordsOfThing).sort();
const readThings = (diagram) => ({ things: wordsOfThings(diagram), arrows: diagram.arrows.map(({ from, to, label }) => [from, to, shown(label)]) });

const READINGS = {
  flowchart: readThings,
  state: readThings,
  sequence: ({ participants, events }) => ({
    participants: participants.map(({ text }) => shown(text)).sort(),
    lines: events.map(({ from, to, names, text }) => [from ?? names[0], to ?? names.at(-1), shown(text)]),
  }),
  xychart: ({ title, xTitle, yTitle, categories, range, bar = [], line = [] }) => ({
    titles: [title, xTitle, yTitle].map(shownOnOneLine),
    categories: categories.map(shownOnOneLine),
    range: [range.min, range.max],
    bar,
    line,
    bars: bar.length,
    points: line.length,
  }),
  timeline: ({ title, sections, moments }) => ({
    title: shownOnOneLine(title),
    sections: sections.map(({ text }) => shownOnOneLine(text)),
    moments: moments.map(({ section, text, events }) => ({
      section: sections.findIndex(({ name }) => name === section), words: shownOnOneLine(text), events: events.map(shownOnOneLine),
    })),
  }),
  // On a page of more blocks holo writes the title of the frontmatter above the block, and the block its own: words in both are seen once in Mermaid.
  title: (diagram, { title }) => ({ title: [...new Set([shown(title), shown(diagram.title)])].filter((words) => words !== '').join('\n') }),
  // Holo writes every sign: words it accepts have no emphasis.
  emphasis: () => ({ emphasis: false }),
};

const pageOf = (block) => ['Says: x', '', 'Sources:', '- a.md:1', '', '```mermaid', block, '```', ''].join('\n');

/** What holo makes of `text`, a block of `type`: why it is `refused`, or its `reading`. */
export function holoReads(type, text) {
  try {
    const { problems, blocks } = readHoloText(pageOf(text));
    return problems.length > 0 ? { refused: problems[0] } : { reading: READINGS[type](blocks[0].diagram, blocks[0]) };
  } catch (error) {
    throw brokenOn('holo', type, text, error);
  }
}
