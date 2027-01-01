// The words as whoever looks at a drawing sees them, the same way for holo and for Mermaid.

/** Goes before the corner word of a card: a sign no writing has, so that a tag Mermaid shows as it is written is another thing. */
const CORNER = '⌟';

/** `words` with no space nobody sees: more than one in a row, or at the ends of a line, and the lines left empty at the ends. */
export const shown = (words = '') => words.replaceAll('\u00a0', ' ').split('\n').map((line) => line.replace(/[ \t]+/g, ' ').replace(/^ | $/g, ''))
  .join('\n').replaceAll(`\n${CORNER}`, CORNER).replace(/^\n+|\n+$/g, '');

export const shownOnOneLine = (words = '') => shown(words.replaceAll('\n', ' '));

export const withCorner = (words, corner) => (corner === undefined ? words : `${words}${CORNER}${corner}`);

const cornerIn = (node) => withCorner('', wordsIn(node));
// A `<tspan>` with a place of its own starts a line; one with a size of its own is a `<sub>`, as Mermaid 13 draws it.
const tspanSeen = (node) => (node.hasAttribute('x') ? '\n' : '') + (node.hasAttribute('font-size') ? cornerIn : wordsIn)(node);

// How a node of a drawing is seen, by its name; any other shows what it holds.
const SEEN = {
  '#text': (node) => node.data,
  '#comment': () => '',
  br: () => '\n',
  sub: cornerIn,
  small: cornerIn,
  tspan: tspanSeen,
};

/** The words in `node`, of the HTML or of the SVG of a drawing, a line of them on each line. */
export const wordsIn = (node) => [...node.childNodes].map((child) => (SEEN[child.nodeName.toLowerCase()] ?? wordsIn)(child)).join('');
