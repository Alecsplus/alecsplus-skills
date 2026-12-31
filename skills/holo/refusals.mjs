// What a machine can measure on a holo, checked before anything is written (SAID_FIRST and MEASURED in THE-WAY.md).
// What it checks are marks, what the helper drew as it knows it (marks.mjs).
// A drawing of a holo text may also carry `seen`: what its arrows pass over that whoever draws has been told of, which stays.
// A check gives each problem with the marks it is about, `{ problem, marks }`, so a refusal can name where to fix each; what stands in a
// fence not its own gives that fence too, `inside`, which is no place to fix it.

import assert from 'node:assert/strict';
import { nthWord, whichSaid } from './arrow-names.mjs';
import { crossingMarks, isOverThing, sameCrossingByArrow } from './crossings.mjs';
import { distinct } from './distinct.mjs';
import { fencesAround } from './fences.mjs';
import { isThing, kindSaid, ofKind } from './marks.mjs';
import { Refusal } from './refusal.mjs';
import { contains, crossesBorder, overlaps, passingOver } from './strokes.mjs';
import { THING_KINDS } from './thing-kinds.mjs';

const ARROW_REACH = 12;
const UNSEEN = 0.01; // how far, in px, a thing reaches over another without anyone seeing it

const filled = (value) => typeof value === 'string' && value.trim() !== '';

const grown = ({ x, y, width, height }, by) => ({ x: x - by, y: y - by, width: width + 2 * by, height: height + 2 * by });
const holds = (box, [x, y]) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
const pointBox = ([x, y]) => ({ x, y, width: 0, height: 0 });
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

// A line over a thing whoever draws has been told of (`seen`, as `crossingsByArrowOf` gives them) stays; any other is refused.
function arrowsOverThings({ marks, seen }) {
  return crossingMarks(marks).filter(({ named }) => isOverThing(named) && !seen.some(sameCrossingByArrow(named)))
    .map(({ which, arrow, thing }) => ({
      problem: `${arrowJoining(arrow, which)} passes over ${kindSaid(thing)} "${thing.thing.name}"`,
      marks: [arrow, thing, ...joinedBy(marks, arrow)],
    }));
}

// A line, or its label, over a legend: as over a thing, what whoever draws has been told of stays.
function arrowsOverLegends({ marks, seen }) {
  const covering = crossingMarks(marks).filter(({ named }) => named.over.kind === 'legend' && !seen.some(sameCrossingByArrow(named)));
  return distinct(covering, (one, other) => one.arrow === other.arrow && one.thing === other.thing)
    .map(({ which, arrow, thing }) => ({ problem: `${arrowJoining(arrow, which)} passes over legend "${thing.name}"`, marks: [arrow, thing, ...joinedBy(marks, arrow)] }));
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
