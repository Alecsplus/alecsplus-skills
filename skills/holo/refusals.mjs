// What a machine can measure on a holo, checked before anything is written (SAID_FIRST and MEASURED in THE-WAY.md).
// A mark is what the helper drew, as it knows it: { kind, name, box } for cards, fences, slots, persons, Claude marks and texts,
// a card also { words: [{ text, width, room }] } (each text it holds and the width it leaves that text),
// a line or an arrow { kind, name, from, to }.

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
  ].filter(([present]) => !present).map(([, problem]) => problem);
}

function wordsWiderThanCards({ marks }) {
  return ofKind(marks, 'card').flatMap((card) => card.words.filter(({ width, room }) => Math.round(width) > room)
    .map(({ text, width, room }) => `card "${card.name}": "${text}" is ${Math.round(width)} px wide, the card leaves ${room} px`));
}

function overlappingCards({ marks }) {
  const cards = ofKind(marks, 'card');
  return cards.flatMap((card, index) => cards.slice(index + 1).filter((other) => overlaps(card.box, other.box))
    .map((other) => `cards "${card.name}" and "${other.name}" overlap`));
}

function cardsCrossingFences({ marks }) {
  return ofKind(marks, 'card').flatMap((card) => ofKind(marks, 'fence')
    .filter((fence) => overlaps(card.box, fence.box) && !contains(fence.box, card.box))
    .map((fence) => `card "${card.name}" crosses the border of fence "${fence.name}"`));
}

function arrowsPointingAtNothing({ marks }) {
  const lands = (arrow, point) => marks.some((mark) => mark !== arrow && LANDINGS[mark.kind](mark, point));
  return ofKind(marks, 'arrow').flatMap((arrow) => [['start', arrow.from], ['end', arrow.to]]
    .filter(([, point]) => !lands(arrow, point))
    .map(([end, point]) => `${arrowName(arrow)}: its ${end} (${point.join(', ')}) lands on no element`));
}

const CHECKS = [missingSentence, wordsWiderThanCards, overlappingCards, cardsCrossingFences, arrowsPointingAtNothing];

/** What holo refuses to save: its message lists every problem. Anything else thrown is a fault of holo itself. */
export class Refusal extends Error {}

/**
 * Throws a Refusal listing every problem at once when there is any, so nothing is saved at `path`;
 * `writtenIn` is where whoever wrote the drawing fixes them ("the script", "the text topic.holo.md").
 */
export function assertNoProblems(path, writtenIn, problems) {
  if (problems.length > 0) {
    throw new Refusal(`holo did not save ${path}; fix ${writtenIn}, not the check:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  }
}

/** Throws a Refusal when the drawing about to be saved at `path` lacks its sentence or fails a measure. */
export function assertDrawable(path, drawing, writtenIn) {
  assertNoProblems(path, writtenIn, CHECKS.flatMap((check) => check(drawing)));
}
