// The kinds of thing a flowchart block or a state diagram can hold, a row for each: all that holo asks of every kind is in its row, so a
// new kind is a new row, and the method of the page (holo.mjs) that draws it. A row says all of this, and only `className` and `parts`
// can be null:
//   className       the class that gives a thing this kind in a flowchart, `:::className` (flowchart-text.mjs); null: what is written gives
//                   it, brackets, a subgraph or a [*]
//   mark            the mark the page keeps of it, its own: no two kinds share one. The method that draws it writes the same mark, and
//                   one that no row has stops the page (`knownMark`, refusals.mjs)
//   draw(page, thing, box, owner)  draws it in `box`, `owner` being what the mark says of the thing. A card and a text take the size of
//                   their box, not of their words: a drawing made again measures what stood before in the box it had, its words already new
//   parts(thing, leastWidth)  the boxes its words need, from the point the page draws it from; a card is at least `leastWidth` wide, the
//                   others take no width; null: its size is that of what it holds (layout.mjs)
//   isBesideColumn  whether a first drawing stands it beside the column of the arrows, never in it, on the side where columns start, and
//                   what goes to it on that side too; else it can be a step of the column (layout.mjs)
//   isFigure        whether it is a figure beside its caption: the page draws it from a point of the figure, which `draw` finds in the
//                   `x` and `y` of `box`, and an arrow lands on each of its parts; else on the box it stands in
//   isFilled        whether what is drawn or written there takes up its box, so nothing stands over it, no arrow passes over it, and an
//                   arrow lands on it anywhere; else it is a border around empty page, which an arrow lands on and a label keeps clear of
//   isKeptOffBorders  whether it is refused across the border of a fence
//   isSizedByWords  whether a drawing made again gives it the size its words take now; else it keeps the size it had, or, a fence, the one
//                   what it holds and its name ask for (fence-names.mjs)
//   givenSize       the sides a --move can give it, in the order it takes them
// An entry is a question every kind has an answer to, even when one kind alone answers yes. What makes sense for one kind only is no entry:
// it stands where it is used, by the name of the kind.
//   fence           it holds other things: laid out, drawn and widened around them and its name
//   card            its shapes (card-shapes.mjs) and its corner word
//   segment         refused when it has no width or no height (`segmentsNotSeen`, refusals.mjs)
//   text            also the words a script writes, which are no thing (refusals.mjs)
// What is written to make a card, a segment, a person, a start is the grammar of the text (flowchart-nodes.mjs, flowchart-text.mjs,
// state-text.mjs). A legend entry, `legend` where the text is read, is no kind: it stands in its legend, not in a place of its own.
import assert from 'node:assert/strict';
import { BULLSEYE_SIZE, DOT_SIZE, cardHeight, cardWidth, claudeParts, measure, personParts, slotSize } from './sizes.mjs';

/** The colour of a card, and of a bar of a chart, when the drawing does not choose one. */
export const CARD_COLOR = '#2b3340';
const FENCE_COLOR = '#1f4e8c';
// A segment has no words to take its size from: a first drawing makes it thin, for the command to give it its size.
const SEGMENT_SIZE = { width: 60, height: 14 };

const wholeBox = ({ width, height }) => [{ x: 0, y: 0, width, height }];
const square = (side) => wholeBox({ width: side, height: side });
const centreOf = ({ x, y, width, height }) => [x + width / 2, y + height / 2];

// The entries a kind may have none of, and says so with null.
const CAN_BE_NULL = ['className', 'parts'];

/**
 * `rows` as they are, once each says all that any other says, null only where a kind may have none (`CAN_BE_NULL`), and a mark of its own:
 * a kind that leaves something out stops holo as it starts, by its name and by what it leaves out, and is never drawn by half.
 */
export function complete(rows) {
  const entries = new Set(Object.values(rows).flatMap(Object.keys));
  for (const [kind, row] of Object.entries(rows)) {
    for (const entry of entries) {
      const canBeNull = CAN_BE_NULL.includes(entry);
      const isSaid = row[entry] !== undefined && (row[entry] !== null || canBeNull);
      assert(isSaid, `the kind "${kind}" does not say its "${entry}": add it to its row (thing-kinds.mjs), ${canBeNull ? 'null if it has none' : 'which cannot be null'}`);
    }
    const first = Object.keys(rows).find((other) => rows[other].mark === row.mark);
    assert(first === kind, `the kinds "${first}" and "${kind}" have the same "mark", "${row.mark}": each needs its own (thing-kinds.mjs)`);
  }
  return rows;
}

export const THING_KINDS = complete({
  fence: {
    className: null,
    mark: 'fence',
    draw: (page, { text, style }, { x, y, width, height }, owner) => page.fence(x, y, width, height, text, { color: style.fill ?? FENCE_COLOR, thing: owner }),
    parts: null,
    isBesideColumn: false,
    isFigure: false,
    isFilled: false,
    isKeptOffBorders: false,
    isSizedByWords: false,
    givenSize: ['width', 'height'],
  },
  card: {
    className: null,
    mark: 'card',
    draw: (page, { text, corner, shape, style }, { x, y, width, height }, owner) => page.card(x, y, width, text, {
      color: style.fill ?? CARD_COLOR, corner, shape, opacity: style.opacity, height, thing: owner,
    }),
    parts: ({ text, corner, shape }, leastWidth) => {
      const width = Math.max(leastWidth, cardWidth(text, { corner, shape }));
      return wholeBox({ width, height: cardHeight(text, { corner, shape, width }) });
    },
    isBesideColumn: false,
    isFigure: false,
    isFilled: true,
    isKeptOffBorders: true,
    isSizedByWords: true,
    givenSize: ['width'],
  },
  segment: {
    className: null,
    mark: 'segment',
    draw: (page, { style }, { x, y, width, height }, owner) => page.segment(x, y, width, height, { color: style.fill, opacity: style.opacity, thing: owner }),
    parts: () => wholeBox(SEGMENT_SIZE),
    isBesideColumn: false,
    isFigure: false,
    isFilled: true,
    isKeptOffBorders: true,
    isSizedByWords: false,
    givenSize: ['width', 'height'],
  },
  slot: {
    className: 'slot',
    mark: 'slot',
    draw: (page, { text }, { x, y, width, height }, owner) => page.slot(x, y, width, height, text, { thing: owner }),
    parts: ({ text }) => wholeBox(slotSize(text)),
    isBesideColumn: false,
    isFigure: false,
    isFilled: true,
    isKeptOffBorders: false,
    isSizedByWords: false,
    givenSize: ['width', 'height'],
  },
  person: {
    className: 'persona',
    mark: 'person',
    draw: (page, { text, style }, { x, y }, owner) => page.person(x, y, text, { color: style.fill, thing: owner }),
    parts: ({ text }) => personParts(text),
    isBesideColumn: true,
    isFigure: true,
    isFilled: true,
    isKeptOffBorders: false,
    isSizedByWords: true,
    givenSize: [],
  },
  claude: {
    className: 'claude',
    mark: 'claude',
    draw: (page, { text }, { x, y }, owner) => page.claude(x, y, text, { thing: owner }),
    parts: ({ text }) => claudeParts(text),
    isBesideColumn: false,
    isFigure: true,
    isFilled: true,
    isKeptOffBorders: false,
    isSizedByWords: true,
    givenSize: [],
  },
  text: {
    className: 'text',
    mark: 'text',
    draw: (page, { text, style }, { x, y, width, height }, owner) => page.text(x, y, text, {
      size: style.fontSize, color: style.color, opacity: style.opacity, width, height, thing: owner,
    }),
    parts: ({ text, style }) => wholeBox(measure(text, style.fontSize ?? 18)),
    isBesideColumn: false,
    isFigure: false,
    isFilled: true,
    isKeptOffBorders: false,
    isSizedByWords: true,
    givenSize: [],
  },
  // The start and the end of a state diagram (state-text.mjs), drawn as Mermaid draws them.
  start: {
    className: null,
    mark: 'dot',
    draw: (page, { name }, box, owner) => page.dot(...centreOf(box), { name, thing: owner }),
    parts: () => square(DOT_SIZE),
    isBesideColumn: false,
    isFigure: false,
    isFilled: true,
    isKeptOffBorders: false,
    isSizedByWords: true,
    givenSize: [],
  },
  end: {
    className: null,
    mark: 'bullseye',
    draw: (page, { name }, box, owner) => page.bullseye(...centreOf(box), { name, thing: owner }),
    parts: () => square(BULLSEYE_SIZE),
    isBesideColumn: false,
    isFigure: false,
    isFilled: true,
    isKeptOffBorders: false,
    isSizedByWords: true,
    givenSize: [],
  },
});

/** The row of the kind of a thing, by the name of the kind; a kind with no row stops the program. */
export function kindNamed(kind) {
  assert(Object.hasOwn(THING_KINDS, kind), `holo has no kind of thing "${kind}": add its row (thing-kinds.mjs)`);
  return THING_KINDS[kind];
}

/** The names of the kinds that are filled (`isFilled`): what an arrow of a holo text and a label may not pass over. */
export const FILLED_KINDS = new Set(Object.keys(THING_KINDS).filter((kind) => THING_KINDS[kind].isFilled));
