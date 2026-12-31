// A mark is what the helper drew, as it knows it: { kind, name, boxes } for cards, segments, fences, slots, persons, Claude marks, figures and texts,
// `boxes` being all the boxes it is drawn in, the only place a mark says where it stands: the checks judge a mark by all of them, and a
// box by the `outline` drawn in it when it has one (strokes.mjs).
// A card and a fence also have { words: [{ text, width, room }] } (each text it holds, a fence its name, and the width it leaves that text), a fence also
// { nameBox } (the box its name is written in), the title of a block { kind: 'title', name, boxes }, a legend { kind: 'legend', name, entry, boxes }, its
// name the words of its entries and `entry` the name in the text of the first,
// a bar of a chart { kind, name, boxes, room } (its category, the box it is drawn in and, when it has one, the box of its column it must
// stay in; a text may carry a `room` too), a trace, the line of a chart, { kind, name, line, placed } (the points it passes, and where whoever placed what it passes through says to fix them),
// a dot { kind, name, boxes } (where a moment stands on its line, where a state machine starts; an arrow lands on it anywhere when it is a thing), a lifeline of a sequence { kind, name, boxes, placed } (the column it hangs from, the thin box it stands in, a message ends on it anywhere
// along it; `placed` is where whoever placed its column says to fix it), a line { kind }, an arrow { kind, from, to, bends, joins, line, labelBox } (the points it passes, in order,
// between `from` and `to`, the points of the line the page draws for it, with bends the parts of that line that can pass back
// over its ends (`back`, `arrowOnPage` in drawn-line.mjs), and the box its label stands in, when it has one;
// `joins` is { from, to, label, placed }: the names of the two things it joins, its label in the text and, when its bends are not the
// text's, where they are fixed).
// A mark that is a thing of a text also has { thing: { name, fence, placed } }: its name in the text, the fence the text puts it in,
// and where whoever placed it says to fix its place (`placed`, absent when the text places it: a first drawing). Every mark of a kind
// of thing (thing-kinds.mjs) is one, but for those `NO_THING_LANDINGS` (refusals.mjs) has too, which may be none. A person, Claude or a figure
// is drawn in its figure and its caption, and also has `captionBox`, which of its boxes its caption is written in, a word
// as any text is; the title of a block has `placed` itself, which may be a list of places: every --move and every --bend of its block of this launch, since any of them can have put the block where its title stands.

import { THING_KINDS } from './thing-kinds.mjs';

/** The marks of `marks` of one of the kinds `kinds`. */
export const ofKind = (marks, ...kinds) => marks.filter((mark) => kinds.includes(mark.kind));

/** Whether a mark is a thing of a text. */
export const isThing = ({ thing }) => thing !== undefined;

const KIND_OF_MARK = Object.fromEntries(Object.entries(THING_KINDS).map(([kind, { mark }]) => [mark, kind]));
/**
 * The kind of a mark as the text calls it. The start and the end of a state are a dot and a bullseye on the page; whoever reads the text calls
 * them start and end, and so does every message and `crossingsAmong` (strokes.mjs), which judges things of a text. A mark no thing owns keeps its kind.
 */
export const kindSaid = (mark) => (isThing(mark) ? KIND_OF_MARK[mark.kind] : mark.kind);
