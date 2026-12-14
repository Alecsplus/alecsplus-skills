// What a machine can measure on a holo, checked before anything is written (SAID_FIRST and MEASURED in THE-WAY.md).
// A mark is what the helper drew, as it knows it: { kind, name, box } for cards, fences, slots, persons, Claude marks and texts,
// a card also { words: [{ text, width, room }] } (each text it holds and the width it leaves that text),
// a line { kind, from, to }, an arrow { kind, name, from, to, bends } (the points it passes, in order, between `from` and `to`).
// A mark drawn from a holo text also has { thing: { name, fence, placed } }: its name in the text, the fence the text puts it in,
// and where whoever placed it says to fix its place (`placed`, absent when the text places it: a first drawing).
// An arrow drawn from a holo text also has { joins: { from, to, label, placed } }: the names of the two things it joins, its label in the text
// (the mark's own name is empty when the label stands beside the arrow) and, when its bends are not the text's, where they are fixed.
// A drawing of a holo text may also carry `seen`: what its arrows pass over that whoever draws has been told of, which stays.
// A check gives each problem with the marks it is about, `{ problem, marks }`, so a refusal can name where to fix each.

import { crosses, strokesOf } from './strokes.mjs';

const ARROW_REACH = 12;

const filled = (value) => typeof value === 'string' && value.trim() !== '';
const overlaps = (first, second) => first.x < second.x + second.width && second.x < first.x + first.width
  && first.y < second.y + second.height && second.y < first.y + first.height;
const contains = (outer, inner) => inner.x >= outer.x && inner.y >= outer.y
  && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
const grown = ({ x, y, width, height }, by) => ({ x: x - by, y: y - by, width: width + 2 * by, height: height + 2 * by });
const holds = (box, [x, y]) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
const pointBox = ([x, y]) => ({ x, y, width: 0, height: 0 });
const ofKind = (marks, ...kinds) => marks.filter((mark) => kinds.includes(mark.kind));

// Where an arrow end may land, by kind of mark: on a filled shape anywhere, on a fence only at its border
// (its interior is empty page), on a line or an arrow at one of its two ends (a bend or a fork).
const reachesArea = ({ box }, point) => holds(grown(box, ARROW_REACH), point);
const reachesBorder = ({ box }, point) => holds(grown(box, ARROW_REACH), point) && !holds(grown(box, -ARROW_REACH), point);
const reachesEnd = ({ from, to }, point) => [from, to].some((end) => holds(grown(pointBox(end), ARROW_REACH), point));
const LANDINGS = {
  card: reachesArea, slot: reachesArea, person: reachesArea, claude: reachesArea, text: reachesArea,
  fence: reachesBorder, line: reachesEnd, arrow: reachesEnd,
};
const arrowName = ({ name, from, to }) => (name ? `arrow "${name}"` : `arrow from (${from.join(', ')}) to (${to.join(', ')})`);

function missingSentence({ says, sources }) {
  const hasSources = Array.isArray(sources) && sources.length > 0 && sources.every(filled);
  return [
    [filled(says), 'no sentence: says takes the one sentence the drawing says, written before the first line'],
    [hasSources, 'no sources: sources take where the project says the sentence (a file and line, a command and its output), one each'],
  ].filter(([present]) => !present).map(([, problem]) => ({ problem, marks: [] }));
}

function wordsWiderThanCards({ marks }) {
  return ofKind(marks, 'card').flatMap((card) => card.words.filter(({ width, room }) => Math.round(width) > room)
    .map(({ text, width, room }) => ({ problem: `card "${card.name}": "${text}" is ${Math.round(width)} px wide, the card leaves ${room} px`, marks: [card] })));
}

function overlappingCards({ marks }) {
  const cards = ofKind(marks, 'card');
  return cards.flatMap((card, index) => cards.slice(index + 1).filter((other) => overlaps(card.box, other.box))
    .map((other) => ({ problem: `cards "${card.name}" and "${other.name}" overlap`, marks: [card, other] })));
}

function cardsCrossingFences({ marks }) {
  return ofKind(marks, 'card').flatMap((card) => ofKind(marks, 'fence')
    .filter((fence) => overlaps(card.box, fence.box) && !contains(fence.box, card.box))
    .map((fence) => ({ problem: `card "${card.name}" crosses the border of fence "${fence.name}"`, marks: [card, fence] })));
}

function arrowsPointingAtNothing({ marks }) {
  const lands = (arrow, point) => marks.some((mark) => mark !== arrow && LANDINGS[mark.kind](mark, point));
  return ofKind(marks, 'arrow').flatMap((arrow) => [['start', arrow.from], ['end', arrow.to]]
    .filter(([, point]) => !lands(arrow, point))
    .map(([end, point]) => ({ problem: `${arrowName(arrow)}: its ${end} (${point.join(', ')}) lands on no element`, marks: [] })));
}

// The things an arrow of a text must not pass over: what is drawn filled or written, by name, not a fence (it holds things) and
// not what a script drew, which names nothing.
const OBSTACLE_KINDS = ['card', 'slot', 'person', 'claude', 'text'];
const arrowJoining = ({ joins }) => `arrow from "${joins.from}" to "${joins.to}"${joins.label ? ` labelled "${joins.label}"` : ''}`;

// The names of the fences a thing is in, the innermost first, as the text puts it there.
function fencesAround(marks) {
  const fences = new Map(ofKind(marks.filter(({ thing }) => thing !== undefined), 'fence').map((fence) => [fence.thing.name, fence]));
  const around = (name) => (fences.has(name) ? [name, ...around(fences.get(name).thing.fence)] : []);
  return around;
}

// Each arrow of a text that passes over a thing it does not join, by the lines it is drawn as, with the marks of the
// arrow, of the thing and of the two things it joins; what stands inside a fence it joins is its own.
function crossingMarks(marks) {
  const around = fencesAround(marks);
  const markOf = (name) => marks.find(({ thing }) => thing?.name === name);
  const things = marks.filter(({ kind, thing }) => OBSTACLE_KINDS.includes(kind) && thing !== undefined);
  return ofKind(marks, 'arrow').filter(({ joins }) => joins !== undefined).flatMap((arrow) => {
    const { from, to } = arrow.joins;
    const strokes = strokesOf([arrow.from, ...arrow.bends, arrow.to]);
    const joined = [markOf(from), markOf(to)].filter((mark) => mark !== undefined);
    return things.filter(({ thing }) => ![from, to].includes(thing.name) && ![from, to].some((end) => around(thing.fence).includes(end)))
      .filter(({ box }) => strokes.some((stroke) => crosses(box, stroke)))
      .map((thing) => ({ arrow, thing, joined }));
  });
}

const crossingNamed = ({ arrow: { joins: { from, to } }, thing }) => ({ from, to, over: thing.thing.name });
const sameCrossing = (one) => (other) => ['from', 'to', 'over'].every((key) => one[key] === other[key]);

/**
 * What the arrows of a holo text drawn in `marks` pass over: `[{ from, to, over }]`, by the names of the two things an
 * arrow joins and of the thing it passes over; two arrows between the same things passing over the same thing are one.
 */
export const crossingsOf = (marks) => crossingMarks(marks).map(crossingNamed)
  .filter((crossing, index, crossings) => crossings.findIndex(sameCrossing(crossing)) === index);

// A crossing whoever draws has been told of (`seen`, as `crossingsOf` gives them) stays; any other is refused.
function arrowsOverThings({ marks, seen }) {
  return crossingMarks(marks).filter((crossing) => !seen.some(sameCrossing(crossingNamed(crossing))))
    .map(({ arrow, thing, joined }) => ({ problem: `${arrowJoining(arrow)} passes over ${thing.kind} "${thing.thing.name}"`, marks: [arrow, thing, ...joined] }));
}

// The text says who is in a fence and the drawing shows it: they must say the same, since Claude reads only the text
// and the reader only looks at the drawing. Marks drawn by a script, which say no thing, are left alone.
function thingsWhereTheTextDoesNotPutThem({ marks }) {
  const ofText = marks.filter(({ thing }) => thing !== undefined);
  const fences = new Map(ofKind(ofText, 'fence').map((fence) => [fence.thing.name, fence]));
  const around = fencesAround(marks);
  return ofText.flatMap((mark) => {
    const said = fences.get(mark.thing.fence);
    const holders = around(mark.thing.fence);
    return [
      ...(said !== undefined && !contains(said.box, mark.box) ? [{ problem: `"${mark.thing.name}" is in fence "${said.thing.name}" in the text, and stands outside it`, marks: [mark] }] : []),
      ...[...fences.values()].filter((fence) => fence !== mark && !holders.includes(fence.thing.name) && contains(fence.box, mark.box))
        .map((fence) => ({ problem: `"${mark.thing.name}" stands inside fence "${fence.thing.name}", where the text does not put it`, marks: [mark] })),
    ];
  });
}

// Each check with what can cause its problems, so a refusal names where to fix them: what the drawing says
// (its sentence, its words, the fence the text puts a thing in) or where its things stand, which each thing
// says itself (`placed`); words in a card are both, as wide as their text says and as wide as the card is placed,
// and so is a thing in a fence.
const CHECKS = [
  [missingSentence, ['said']],
  [wordsWiderThanCards, ['said', 'placed']],
  [overlappingCards, ['placed']],
  [cardsCrossingFences, ['placed']],
  [arrowsPointingAtNothing, ['placed']],
  [arrowsOverThings, ['said', 'placed']],
  [thingsWhereTheTextDoesNotPutThem, ['said', 'placed']],
];

/** What holo refuses to save: its message lists every problem. Anything else thrown is a fault of holo itself. */
export class Refusal extends Error {}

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
 * `writtenIn` is where whoever wrote the drawing fixes them ("the script", "the text topic.holo.md").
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
    const places = marks.map(({ thing, joins }) => (thing ?? joins)?.placed).filter((place) => place !== undefined);
    return places.length > 0 ? places : [writtenIn];
  };
  const where = { said: () => [writtenIn], placed: placedIn };
  assertFixed(path, CHECKS.flatMap(([check, causes]) => check(drawing)
    .map(({ problem, marks }) => ({ problem, fixedIn: [...new Set(causes.flatMap((cause) => where[cause](marks)))].join(' or ') }))));
}
