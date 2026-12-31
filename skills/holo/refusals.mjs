// What a machine can measure on a holo, checked before anything is written (SAID_FIRST and MEASURED in THE-WAY.md).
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
// of thing (thing-kinds.mjs) is one, but for those `NO_THING_LANDINGS` has too, which may be none. A person, Claude or a figure
// is drawn in its figure and its caption, and also has `captionBox`, which of its boxes its caption is written in, a word
// as any text is; the title of a block has `placed` itself, which may be a list of places: every --move and every --bend of its block of this launch, since any of them can have put the block where its title stands.
// A drawing of a holo text may also carry `seen`: what its arrows pass over that whoever draws has been told of, which stays.
// A check gives each problem with the marks it is about, `{ problem, marks }`, so a refusal can name where to fix each; what stands in a
// fence not its own gives that fence too, `inside`, which is no place to fix it.

import assert from 'node:assert/strict';
import { nthWord, sameWhich, whichOf, whichSaid } from './arrow-names.mjs';
import { fencesAround } from './fences.mjs';
import { Refusal } from './refusal.mjs';
import { contains, crossesBorder, crossingsJudgedAmong, overlaps, passingOver } from './strokes.mjs';
import { THING_KINDS } from './thing-kinds.mjs';

const ARROW_REACH = 12;
const UNSEEN = 0.01; // how far, in px, a thing reaches over another without anyone seeing it

const filled = (value) => typeof value === 'string' && value.trim() !== '';

const grown = ({ x, y, width, height }, by) => ({ x: x - by, y: y - by, width: width + 2 * by, height: height + 2 * by });
const holds = (box, [x, y]) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
const pointBox = ([x, y]) => ({ x, y, width: 0, height: 0 });
const ofKind = (marks, ...kinds) => marks.filter((mark) => kinds.includes(mark.kind));
// Whether a mark is a thing of a text.
const isThing = ({ thing }) => thing !== undefined;
const distinct = (items, same) => items.filter((item, index) => items.findIndex((other) => same(item, other)) === index);
// Whether a box of the mark `one` and a box of the mark `other` stand as `relation` (`overlaps`, `crossesBorder`) says.
const boxesMeet = (one, other, relation) => one.boxes.some((box) => other.boxes.some((otherBox) => relation(box, otherBox)));
const marksOverlap = (one, other) => boxesMeet(one, other, overlaps);
// Whether two marks overlap by enough to be seen: two that touch do not, whatever the decimals of their places and sizes add up to.
const overlapSeen = (one, other) => boxesMeet(one, other, (box, otherBox) => overlaps({ ...box, ...grown(box, -UNSEEN) }, otherBox));
// Whether a box of the mark `outer` holds the box `box` wholly.
const holdsBox = (outer, box) => outer.boxes.some((outerBox) => contains(outerBox, box));
// What is written in words on the page, each as a mark in the boxes its words take: a text, the caption of a figure.
const wordsAmong = (marks) => marks.flatMap((mark) => (mark.kind === 'text' ? [mark] : mark.captionBox === undefined ? [] : [{ ...mark, boxes: [mark.captionBox] }]));

// The marks of the kinds of thing whose row (thing-kinds.mjs) holds `holds`.
const marksOfKinds = (holds) => Object.values(THING_KINDS).filter(holds).map(({ mark }) => mark);
const FILLED_MARKS = marksOfKinds(({ isFilled }) => isFilled);
const BORDER_MARKS = marksOfKinds(({ isFilled }) => !isFilled);

// Where an arrow end may land: on a thing of a text and on a lifeline, and on nothing else. On a thing as the row of its kind says
// it is filled or not: on a filled one anywhere, else only at its border (the interior of a fence is empty page); on a lifeline
// anywhere along it.
const reachesArea = ({ boxes }, point) => boxes.some((box) => holds(grown(box, ARROW_REACH), point)
  && (box.outline === undefined || overlaps(grown(pointBox(point), ARROW_REACH), box)));
const reachesBorder = ({ boxes }, point) => boxes.some((box) => holds(grown(box, ARROW_REACH), point) && !holds(grown(box, -ARROW_REACH), point));
const reachesNothing = () => false;
const THING_LANDINGS = Object.fromEntries(Object.values(THING_KINDS).map(({ mark, isFilled }) => [mark, isFilled ? reachesArea : reachesBorder]));
// The marks that may be no thing of a text, by name, each with where an arrow end lands on it when it is none. A text and a dot are
// also kinds of thing: they are none when they are words or a point of the drawing's own (a message of a sequence, a moment).
const NO_THING_LANDINGS = {
  title: reachesNothing, legend: reachesNothing, line: reachesNothing, arrow: reachesNothing, lifeline: reachesArea, bar: reachesNothing, trace: reachesNothing,
  text: reachesNothing, dot: reachesNothing,
};
const landingsOf = (mark) => (isThing(mark) ? THING_LANDINGS : NO_THING_LANDINGS);
// The start and the end of a state are a dot and a bullseye on the page; whoever reads the text calls them start and end,
// and so does every message and `crossingsAmong` (strokes.mjs), which judges things of a text. A mark no thing owns keeps its kind.
const KIND_OF_MARK = Object.fromEntries(Object.entries(THING_KINDS).map(([kind, { mark }]) => [mark, kind]));
const kindSaid = (mark) => (isThing(mark) ? KIND_OF_MARK[mark.kind] : mark.kind);

// Why `mark` is not one `knownMark` takes: a mark of a kind of thing that does not say which thing it is, or a mark nobody wrote down.
const unknownSaid = (mark) => (!isThing(mark) && Object.hasOwn(THING_LANDINGS, mark.kind)
  ? `the ${mark.kind}${mark.name === undefined ? '' : ` "${mark.name}"`} does not say which thing of the text it is: give it "thing: { name, fence }"`
  : `no kind of thing has the mark "${mark.kind}": write it as the "mark" of its row (thing-kinds.mjs), or, for a mark that is no thing, in NO_THING_LANDINGS (refusals.mjs)`);

/**
 * `mark` as it is, for the page to keep, once the checks know it: a mark of `THING_KINDS` when it is a thing of a text, else one of
 * `NO_THING_LANDINGS`. Any other stops the program here, as does an arrow that does not say what it joins, or the checks would
 * pass over the mark and say nothing.
 */
export function knownMark(mark) {
  assert(Object.hasOwn(landingsOf(mark), mark.kind), unknownSaid(mark));
  assert(mark.kind !== 'arrow' || mark.joins !== undefined, 'an arrow does not say what it joins: give it "joins: { from, to }", the names of the two things');
  return mark;
}

/**
 * The marks of the page as the checks judge them, as `labelPlaceAmong` (strokes.mjs) takes them: one for each box a mark is
 * drawn in (`box`), a thing of a text by the kind the text gives it (a start, not a dot). A line, an arrow or a trace stands
 * in no box.
 */
export const marksJudged = (marks) => marks.flatMap(({ boxes = [], ...mark }) => boxes.map((box) => ({ ...mark, kind: kindSaid(mark), box })));

function missingSentence({ says, sources }) {
  const hasSources = Array.isArray(sources) && sources.length > 0 && sources.every(filled);
  return [
    [filled(says), 'no sentence: says takes the one sentence the drawing says, written before the first line'],
    [hasSources, 'no sources: sources take where the project says the sentence (a file and line, a command and its output), one each'],
  ].filter(([present]) => !present).map(([, problem]) => ({ problem, marks: [] }));
}

// The name of a fence too: a drawing of a text makes room for each (fence-names.mjs), and this is what says so if one day it does not.
function wordsWiderThanTheirRoom({ marks }) {
  return marks.flatMap((mark) => (mark.words ?? []).filter(({ width, room }) => Math.round(width) > room)
    .map(({ text, width, room }) => ({ problem: `${mark.kind} "${mark.name}": "${text}" is ${Math.round(width)} px wide, the ${mark.kind} leaves ${room} px`, marks: [mark] })));
}

// The size of a segment is what the command gives it: it has no words to ask for more, as those of a card do.
function segmentsNotSeen({ marks }) {
  return ofKind(marks, 'segment').filter(({ boxes }) => boxes.some(({ width, height }) => width <= 0 || height <= 0))
    .map((mark) => ({ problem: `segment "${mark.name}" is ${mark.boxes[0].width} by ${mark.boxes[0].height} px: nothing of it is seen`, marks: [mark] }));
}

const pairSaid = (mark, other) => (kindSaid(mark) === kindSaid(other) ? `${kindSaid(mark)}s "${mark.name}" and "${other.name}"` : `${kindSaid(mark)} "${mark.name}" and ${kindSaid(other)} "${other.name}"`);

// No two filled things may stand one over the other, whatever they are. A text that is no thing (a message of a sequence, the words of a chart) is left out.
function overlappingThings({ marks }) {
  const things = ofKind(marks, ...FILLED_MARKS).filter((mark) => mark.kind !== 'text' || isThing(mark));
  return things.flatMap((thing, index) => things.slice(index + 1).filter((other) => overlapSeen(thing, other))
    .map((other) => ({ problem: `${pairSaid(thing, other)} overlap`, marks: [thing, other] })));
}

// What a bar may not cover and no bar may be covered by.
const SOLID_KINDS = ['bar', ...FILLED_MARKS, ...BORDER_MARKS];

function overlappingBars({ marks }) {
  const solid = ofKind(marks, ...SOLID_KINDS);
  return solid.flatMap((mark, index) => solid.slice(index + 1)
    .filter((other) => (mark.kind === 'bar' || other.kind === 'bar') && marksOverlap(mark, other))
    .map((other) => ({ problem: `${kindSaid(mark)} "${mark.name}" and ${kindSaid(other)} "${other.name}" overlap`, marks: [mark, other] })));
}

function outsideTheirRoom({ marks }) {
  return marks.filter(({ boxes, room }) => room !== undefined && !boxes.every((box) => contains(room, box)))
    .map((mark) => ({ problem: `${kindSaid(mark)} "${mark.name}" stands outside its room`, marks: [mark] }));
}

function tracesOverWords({ marks }) {
  const words = wordsAmong(marks);
  return ofKind(marks, 'trace').flatMap((trace) => words.filter(({ boxes }) => boxes.some(passingOver(trace.line)))
    .map((word) => ({ problem: `trace "${trace.name}" passes over text "${word.name}"`, marks: [trace, word] })));
}

function lifelinesOverWords({ marks }) {
  const words = wordsAmong(marks);
  return ofKind(marks, 'lifeline').flatMap((lifeline) => words.filter((word) => marksOverlap(lifeline, word))
    .map((word) => ({ problem: `lifeline "${lifeline.name}" passes over text "${word.name}"`, marks: [lifeline, word] })));
}

// A text or a dot no thing of a text owns is the drawing's own (the title of a timeline, a message of a sequence, a number of a chart,
// the point of a moment): the border of a fence may run through it.
function thingsCrossingFences({ marks }) {
  const things = ofKind(marks, ...FILLED_MARKS).filter(isThing);
  return things.flatMap((mark) => ofKind(marks, 'fence')
    .filter((fence) => boxesMeet(mark, fence, crossesBorder))
    .map((fence) => ({ problem: `${kindSaid(mark)} "${mark.name}" crosses the border of fence "${fence.name}"`, marks: [mark, fence] })));
}

// An arrow as a refusal names it: `which` (as `whichOf`, arrow-names.mjs, gives it) tells it from the others between the same things, else its label does, when it has one.
const arrowJoining = ({ joins: { from, to, label } }, which = label ? { label } : undefined) => `arrow from "${from}" to "${to}"${which === undefined ? '' : ` ${whichSaid(which)}`}`;
// The marks of the two things an arrow of a text joins, whose --move a refusal for the arrow names.
const joinedBy = (marks, { joins }) => [joins.from, joins.to].map((name) => marks.find(({ thing }) => thing?.name === name)).filter((joined) => joined !== undefined);

function arrowsPointingAtNothing({ marks }) {
  const lands = (point) => marks.some((mark) => landingsOf(mark)[mark.kind](mark, point));
  return ofKind(marks, 'arrow').flatMap((arrow) => [['start', arrow.from], ['end', arrow.to]]
    .filter(([, point]) => !lands(point))
    .map(([end, point]) => ({ problem: `${arrowJoining(arrow)}: its ${end} (${point.join(', ')}) lands on no element`, marks: [arrow, ...joinedBy(marks, arrow)] })));
}

// Nothing stands over what the page writes of its own, the title of a block or a legend, nor under it. A title stands above all its
// block draws, which its box holds: what stands over it is of another block, a mark over a mark of another, refused as two cards that overlap.
function coveredPageWords({ marks }) {
  const written = ofKind(marks, 'title', 'legend');
  const boxed = ofKind(marks, ...SOLID_KINDS);
  return written.flatMap((words, index) => [...written.slice(index + 1), ...boxed].filter((other) => marksOverlap(words, other))
    .map((other) => ({ problem: `${words.kind} "${words.name}" and ${kindSaid(other)} "${other.name}" overlap`, marks: [words, other] })));
}

// An arrow over the legend of its own block is a crossing instead (`arrowsOverLegends`): the title of a block has none of its own arrows near.
function arrowsOverTitles({ marks }) {
  const passesOver = (title) => (arrow) => title.boxes.some((box) => passingOver(arrow.line)(box) || (arrow.labelBox !== undefined && overlaps(arrow.labelBox, box)));
  return ofKind(marks, 'title').flatMap((title) => ofKind(marks, 'arrow').filter(passesOver(title))
    .map((arrow) => ({ problem: `${arrowJoining(arrow)} passes over title "${title.name}"`, marks: [arrow, title, ...joinedBy(marks, arrow)] })));
}

// The label of an arrow of a text by the arrow it belongs to: the names of the two things it joins and its words.
const labelOf = ({ from, to, label }) => ({ from, to, label });

/** A label as the command says it, by its words and the arrow it belongs to: two arrows can have the same words. */
export const labelSaid = ({ from, to, label }) => `label "${label}" of ${from} → ${to}`;

// Two families of kinds: the kind `crossingsAmong` (strokes.mjs) gives what a crossing passes over, by what is drawn
// (`card`, `fence`, `label`, ...), and the kind of the crossing named, the keys of `OVERS` (`thing`, `border`, ...).
// What a crossing passes over, by its crossing kind: how `crossingNamed` names it from what `crossingsAmong` gives, and
// how the command says it. A thing by its name; the border of a fence, which only a label stands across, by its fence;
// a label by the arrow it belongs to and where it stands; the name of a fence by its fence and where it is written; a legend by
// its first entry, which a --move of draw.mjs names.
const OVERS = {
  thing: { named: ({ name }) => ({ name }), said: ({ name }) => name },
  border: { named: ({ name }) => ({ fence: name }), said: ({ fence }) => `the border of ${fence}` },
  label: { named: ({ arrow, box }) => ({ ...labelOf(arrow), box }), said: labelSaid },
  'fence name': { named: ({ name, box }) => ({ fence: name, box }), said: ({ fence }) => `the name of ${fence}` },
  legend: { named: ({ entry }) => ({ entry }), said: ({ entry }) => `the legend of ${entry}` },
};
// The crossing kind of each drawn kind `crossingsAmong` gives: the fence a label stands across the border of is a border,
// each thing drawn filled or written is a thing.
const OVER_OF_DRAWN = {
  ...Object.fromEntries(Object.entries(THING_KINDS).map(([kind, { isFilled }]) => [kind, isFilled ? 'thing' : 'border'])),
  label: 'label', 'fence name': 'fence name', legend: 'legend',
};
// A drawn kind that is not in the table is a kind `crossingsAmong` gives and nobody named here: it stops the program.
const overKind = ({ kind }) => {
  assert(Object.hasOwn(OVER_OF_DRAWN, kind), `a crossing over "${kind}" has no crossing kind: add it to OVER_OF_DRAWN (refusals.mjs)`);
  return OVER_OF_DRAWN[kind];
};

/** What a crossing `crossingsOf` gives passes over (`over`), as the command says it. */
export const overSaid = (over) => OVERS[over.kind].said(over);

/** The line the command says for what an arrow or its label passes over, as `crossingsOf` or `crossingsByArrowOf` gives it. */
export const crossingSaid = ({ from, to, label, which, over }) => {
  const passing = label === undefined ? `arrow ${from} → ${to}${which === undefined ? '' : ` ${whichSaid(which)}`}` : labelSaid({ from, to, label });
  return `crosses: ${passing} over ${overSaid(over)}`;
};

// A crossing as `crossingsOf` gives it, by names: the arrow from `from` to `to`, or its label when `label` is given, passes
// over `over`, `{ kind, ... }` as `OVERS` names it by its kind.
export const crossingNamed = ({ arrow, part, over }) => {
  const kind = overKind(over);
  return { ...(part === 'label' ? labelOf(arrow) : { from: arrow.from, to: arrow.to }), over: { kind, ...OVERS[kind].named(over) } };
};

// The things of a text drawn in `marks`, as `crossingsAmong` (strokes.mjs) takes them, each with its mark. What is
// no thing (the dot of a moment, the words of a chart) has no name, so is judged by no one, but for a legend. A thing drawn in more
// boxes is one item for each.
const thingsJudged = (marks) => [
  ...marks.filter(isThing).flatMap((mark) => mark.boxes
    .map((box) => ({ name: mark.thing.name, kind: kindSaid(mark), fence: mark.thing.fence, box, nameBox: mark.nameBox, mark }))),
  ...ofKind(marks, 'legend').flatMap((mark) => mark.boxes.map((box) => ({ entry: mark.entry, kind: mark.kind, fence: null, box, mark }))),
];

// The arrows of a text drawn in `marks`, as `crossingsAmong` (strokes.mjs) takes them, each with its label and its mark.
const arrowsJudged = (marks) => ofKind(marks, 'arrow')
  .map((mark) => ({ from: mark.joins.from, to: mark.joins.to, label: mark.joins.label, line: mark.line, back: mark.back, labelBox: mark.labelBox, mark }));

// What gives each arrow of a text drawn in `marks` or in `more` of them, or its label, that passes over what it does not join, as `crossingsAmong`
// (strokes.mjs) judges it, by names (`crossingNamed`) and with the marks of the arrow and of the thing it passes over (none for a label).
// One may come more than once: for each box of the thing, for each arrow between the same things.
function crossingsJudged(marks) {
  const crossingsOfArrows = crossingsJudgedAmong(thingsJudged(marks));
  const arrows = arrowsJudged(marks);
  return (more) => crossingsOfArrows([...arrows, ...arrowsJudged(more)])
    .map((crossing) => ({ named: crossingNamed(crossing), arrow: crossing.arrow.mark, thing: crossing.over.mark }));
}
// Whether a crossing is a line over what a drawing is refused for passing over: a thing or a legend.
const isLineOverRefused = ({ label, over }) => label === undefined && ['thing', 'legend'].includes(over.kind);

// What the arrows of `marks` pass over, each once, that of a line over a thing or a legend told by which arrow it is (`which`, as `whichOf` gives
// it) when more go between the same things; with which arrow passes, whatever of it does, and the marks of the two things it joins.
function crossingMarks(marks) {
  const allJoins = ofKind(marks, 'arrow').map(({ joins }) => joins);
  const crossings = crossingsJudged(marks)([]).map((crossing) => {
    const which = whichOf(crossing.arrow.joins, allJoins);
    const named = { ...crossing.named, ...(which && isLineOverRefused(crossing.named) && { which }) };
    return { ...crossing, named, which, joined: joinedBy(marks, crossing.arrow) };
  });
  return distinct(crossings, (one, other) => sameCrossingByArrow(one.named)(other.named));
}

const namesOf = ({ box, ...names }) => names;
const sameNames = (one, other) => Object.keys({ ...one, ...other }).every((key) => one[key] === other[key]);
/** Whether two crossings are the same by what they name, whichever arrow between the same things passes: where a label or the name of a fence stands is not a name. */
export const sameCrossing = (one) => (other) => ['from', 'to', 'label'].every((key) => one[key] === other[key])
  && sameNames(namesOf(one.over), namesOf(other.over));

/** Whether two crossings are the same and of the same arrow, as far as both say which (`crossingsByArrowOf`): one that does not holds for every arrow between its things. */
export const sameCrossingByArrow = (one) => (other) => sameCrossing(one)(other) && sameWhich(one.which, other.which);

/**
 * Whether a crossing `crossingsOf` gives is the line of an arrow over a thing: the only one a drawing is refused for and
 * the next drawing has to know of; one with a label is only said.
 */
export const isOverThing = ({ label, over }) => label === undefined && over.kind === 'thing';

/**
 * What the arrows of a holo text drawn in `marks` pass over: `[{ from, to, over }]`, by the names of the two things an
 * arrow joins, `[{ from, to, label, over }]` when it is the label of that arrow that stands over something. `over` is
 * `{ kind: 'thing', name }` for a thing; `{ kind: 'label', from, to, label, box }` for a label, its own arrow's too for a
 * line, one drawn before it for a label, named by the arrow it belongs to and with where it stands; `{ kind: 'fence name',
 * fence, box }` for the name of a fence, with where it is written; `{ kind: 'legend', entry }` for a legend, by its first entry;
 * `{ kind: 'border', fence }` for the border of a fence a label stands across. Two arrows between the same things passing over the same thing are one.
 */
export const crossingsOf = (marks) => crossingsWithMore(marks)([]);

/** `crossingsOf` for who draws `marks` once and asks about them with different marks of arrows `more`: `(more) => crossings`. */
export function crossingsWithMore(marks) {
  const crossingsOfMore = crossingsJudged(marks);
  return (more) => distinct(crossingsOfMore(more).map(({ named }) => named), (one, other) => sameCrossing(one)(other));
}

/**
 * `crossingsOf` for who says, refuses or saves what each arrow passes over: a line over a thing or a legend comes once for each arrow between the same
 * two things, `[{ from, to, which, over }]`, `which` telling the arrow from the others (`whichOf`, arrow-names.mjs), absent when it is the only one.
 */
export const crossingsByArrowOf = (marks) => crossingMarks(marks).map(({ named }) => named);

// A line over a thing whoever draws has been told of (`seen`, as `crossingsByArrowOf` gives them) stays; any other is refused.
function arrowsOverThings({ marks, seen }) {
  return crossingMarks(marks).filter(({ named }) => isOverThing(named) && !seen.some(sameCrossingByArrow(named)))
    .map(({ which, arrow, thing, joined }) => ({
      problem: `${arrowJoining(arrow, which)} passes over ${kindSaid(thing)} "${thing.thing.name}"`,
      marks: [arrow, thing, ...joined],
    }));
}

// A line, or its label, over a legend: as over a thing, what whoever draws has been told of stays.
function arrowsOverLegends({ marks, seen }) {
  const covering = crossingMarks(marks).filter(({ named }) => named.over.kind === 'legend' && !seen.some(sameCrossingByArrow(named)));
  return distinct(covering, (one, other) => one.arrow === other.arrow && one.thing === other.thing)
    .map(({ which, arrow, thing, joined }) => ({ problem: `${arrowJoining(arrow, which)} passes over legend "${thing.name}"`, marks: [arrow, thing, ...joined] }));
}

// The text says who is in a fence and the drawing shows it: they must say the same, since Claude reads only the text
// and the reader only looks at the drawing. The text says the place of no mark but its things.
function thingsWhereTheTextDoesNotPutThem({ marks }) {
  const ofText = marks.filter(isThing);
  const fences = new Map(ofKind(ofText, 'fence').map((fence) => [fence.thing.name, fence]));
  const fenceOf = new Map(ofText.map(({ thing }) => [thing.name, thing.fence]));
  return ofText.flatMap((mark) => {
    const said = fences.get(mark.thing.fence);
    const holders = fencesAround(mark.thing.name, (name) => fenceOf.get(name));
    return [
      ...(said !== undefined && !mark.boxes.every((box) => holdsBox(said, box)) ? [{ problem: `"${mark.thing.name}" is in fence "${said.thing.name}" in the text, and stands outside it`, marks: [mark] }] : []),
      ...[...fences.values()].filter((fence) => fence !== mark && !holders.includes(fence.thing.name) && mark.boxes.some((box) => holdsBox(fence, box)))
        .map((fence) => ({ problem: `"${mark.thing.name}" stands inside fence "${fence.thing.name}", where the text does not put it`, marks: [mark], inside: fence })),
    ];
  });
}

// Each check with what can cause its problems, so a refusal names where to fix them: what the drawing says
// (its sentence, its words, the fence the text puts a thing in) or where its things stand, which each thing
// says itself (`placed`); words in a card, and the name of a fence, are both, as wide as their text says and as wide as the card or
// the fence is placed, and so is a thing in a fence.
const CHECKS = [
  [missingSentence, ['said']],
  [wordsWiderThanTheirRoom, ['said', 'placed']],
  [segmentsNotSeen, ['placed']],
  [overlappingThings, ['placed']],
  [overlappingBars, ['placed']],
  [outsideTheirRoom, ['said']],
  [tracesOverWords, ['placed']],
  [lifelinesOverWords, ['said', 'placed']],
  [thingsCrossingFences, ['placed']],
  [arrowsPointingAtNothing, ['placed']],
  [arrowsOverThings, ['said', 'placed']],
  [coveredPageWords, ['placed']],
  [arrowsOverTitles, ['placed']],
  [arrowsOverLegends, ['placed']],
  [thingsWhereTheTextDoesNotPutThem, ['said', 'placed']],
];

// The title of the block each mark is of, on a page of more blocks: each block draws its title before the rest of it.
function titlesOver(marks) {
  const titles = new Map();
  marks.reduce((over, mark) => {
    const title = mark.kind === 'title' ? mark.name : over;
    titles.set(mark, title);
    return title;
  }, undefined);
  return titles;
}

// The boxes a mark takes on the page; what is a line, an arrow or a trace, takes the points it passes and the box of its label.
const boxesTaken = ({ boxes, line = [], labelBox }) => [...(boxes ?? line.map(pointBox)), ...(labelBox === undefined ? [] : [labelBox])];

/**
 * What the checks refuse because a block of the page stands over another: `[{ problem, taken }]`, `taken` the boxes of the marks the
 * problem is about, a Map by the title of their block. `drawing` is as `assertDrawable` takes it.
 */
export function clashesOf(drawing) {
  const titles = titlesOver(drawing.marks);
  return CHECKS.flatMap(([check]) => check(drawing)).map(({ problem, marks, inside }) => {
    const taken = new Map();
    [...marks, ...(inside === undefined ? [] : [inside])].forEach((mark) => taken.set(titles.get(mark), [...(taken.get(titles.get(mark)) ?? []), ...boxesTaken(mark)]));
    return { problem, taken };
  }).filter(({ taken }) => taken.size > 1);
}

/** A name as the command line takes it when a refusal says a command to paste: in quotes when it has a space. */
export const quoted = (name) => (/\s/.test(name) ? `"${name}"` : name);

/**
 * A `--move` as the command line gives it (`{ name, x, y, size }`, a size when it has one), for a refusal to say what to fix: one that a block
 * took along (block-places.mjs) says where the command put the thing, `asGiven`, the words to change.
 */
export const moveSaid = ({ asGiven, ...move }) => {
  const { name, x, y, size = [] } = asGiven ?? move;
  return `--move ${[quoted(name), x, y, ...size].join(' ')}`;
};


/**
 * A `--bend` as the command line gives it (`{ from, to, label, nth }`), for a refusal to say what to fix: the arrow by the things it joins,
 * its label when it has one and its `nth` when it has one.
 */
export const bendSaid = ({ from, to, label, nth }) => {
  const words = [...[from, to, label].filter((word) => word !== undefined).map(quoted), ...(nth === undefined ? [] : [nthWord(nth)])];
  return `the bends of the arrow (--bend ${words.join(' ')} <x>,<y> ...)`;
};

export { Refusal };

// Throws a Refusal listing every problem at once when there is any, so nothing is saved at `path`;
// each problem `{ problem, fixedIn }` is listed under where it is fixed, in the order those places first come.
function assertFixed(path, fixes) {
  if (fixes.length > 0) {
    const places = [...new Set(fixes.map(({ fixedIn }) => fixedIn))];
    const listed = places.map((place) => `fix ${place}, not the check:\n${fixes.filter(({ fixedIn }) => fixedIn === place).map(({ problem }) => `- ${problem}`).join('\n')}`);
    throw new Refusal(`holo did not save ${path}; ${listed.join('\n')}`);
  }
}

/**
 * Throws a Refusal listing every problem at once when there is any, so nothing is saved at `path`;
 * `writtenIn` is where whoever wrote the drawing fixes them ("the text topic.holo.md").
 */
export function assertNoProblems(path, writtenIn, problems) {
  assertFixed(path, problems.map((problem) => ({ problem, fixedIn: writtenIn })));
}

/**
 * Throws a Refusal when the drawing about to be saved at `path` lacks its sentence or fails a measure;
 * what it says is fixed in `writtenIn`, where a thing stands in the `placed` of its mark ("--move B 100 20"),
 * both in either; a thing with no `placed` stands where `writtenIn` puts it. An arrow of a holo text passing over a thing is
 * refused unless the drawing's `seen` has it.
 */
export function assertDrawable(path, drawing, writtenIn) {
  const placedIn = (marks) => {
    const places = marks.flatMap((mark) => (mark.thing ?? mark.joins ?? mark).placed ?? []);
    return places.length > 0 ? places : [writtenIn];
  };
  const where = { said: () => [writtenIn], placed: placedIn };
  assertFixed(path, CHECKS.flatMap(([check, causes]) => check(drawing)
    .map(({ problem, marks }) => ({ problem, fixedIn: [...new Set(causes.flatMap((cause) => where[cause](marks)))].join(' or ') }))));
}
