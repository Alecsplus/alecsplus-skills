// The drawer of a sequenceDiagram block of a holo text: it places the block `sequence-text.mjs` reads and draws it, by the
// contract at the top of drawers.mjs. It is drawn by hand with the signs of holo (strada A of the prototype): the
// participants side by side at the top, a card for a participant and a person for an actor, a dashed lifeline under each,
// and below them, one row each, in the order of the text, the messages and the notes.
//
// A message is a straight line between the lifelines of its two participants, its words above it, in the stretch of the line
// between the lifeline it leaves and the next one it meets; a reply is dotted; the head is filled, but for `-)`, open. A note
// is the note of holo (a text) in a row of its own: beside the lifeline for right and left, over it for over, between the
// two for a pair; the lifeline is broken for the row of a note that stands on it.
//
// A participant is a column (columns.mjs) and saves where it stands, its head's box, and how far apart the words on its
// right ask its lifeline and the next one to stand: the lifeline hangs from the middle of
// the card, or of the figure of a person, the rows start below the highest head, and `--move <participant> <x> <y>` puts
// its head there, its lifeline and the ends of its messages with it, and stays in the drawings after. A participant new
// in the text stands beside the one before it, on the row of the highest head, said provisional.
//
// Each stretch between two lifelines is as wide as the widest of what has to stand in it: the cards on its two sides, the words
// of a message that starts there, the notes beside it, so no word covers a lifeline or another word. Drawn again, a stretch
// whose words grew, or a head on its sides, new or of other words, and is now narrower than its words and its heads ask,
// widens and the lifelines on its right move away; the drawing says `wider:` the participant whose head grew, with the width
// of its head, though no lifeline moves, and the participant on the left of a stretch whose words grew, with the new
// distance, and `moved:` who goes for a stretch neither tells of, as one whose head narrowed and brought its lifeline too near; a stretch none of that changed stays as the drawing
// before left it, as near as a --move put it; what a --move spoils the page refuses (refusals.mjs: a lifeline over a word).

import { SAME, columnLines, isNew, placeColumns, readColumnLines } from './columns.mjs';
import { ARROW_LABEL_SIZE, CARD_COLOR, measure } from './holo.mjs';
import { bounds, footprint } from './thing-room.mjs';
import { SEQUENCE_READS, readSequence } from './sequence-text.mjs';

const HEAD_GAP_X = 30;
const HEAD_GAP_Y = 36;
const VERB_PAD = 14;
const VERB_GAP = 6;
const ROW_GAP = 26;
const NOTE_SIZE = 18;
const NOTE_PAD = 8;
const NOTE_GAP = 12;
const TAIL = 28;

// How each arrow of a message is drawn: its line and what stands at its end.
const LOOKS = {
  '->>': { stroke: 'solid', end: 'triangle' },
  '-->>': { stroke: 'dotted', end: 'triangle' },
  '-)': { stroke: 'solid', end: 'arrow' },
};

const verbOf = ({ text, number }) => (number === undefined ? text : `${number}. ${text}`);
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

/** The head of a participant: its kind, its box (`width`, `height`), where its lifeline hangs and starts (`anchor` across, `bottom` down) and `drawAt`. */
function headOf({ text, human }) {
  const kind = human ? 'person' : 'card';
  const { width, height, parts: [body], at } = footprint({ kind, text });
  const drawAt = human
    ? (page, x, y, thing) => page.person(x + at[0], y + at[1], text, { thing })
    : (page, x, y, thing) => page.card(x, y, width, text, { color: CARD_COLOR, thing });
  return { kind, width, height, anchor: body.x + body.width / 2, bottom: body.y + body.height, drawAt };
}

/**
 * What the words of the events request of the stretches between the lifelines, each `{ from, to, least }`: the stretches
 * `from` to `to` (an index of a participant each) together are `least` wide at least.
 */
function requestsOf({ participants, events }) {
  const indexOf = (name) => participants.findIndex((participant) => participant.name === name);
  const last = participants.length - 1;
  const stretch = (from, least) => ({ from, to: from + 1, least });
  const around = (index, least) => [...(index < last ? [stretch(index, least)] : []), ...(index > 0 ? [stretch(index - 1, least)] : [])];
  // By the kind of event: what it requests, from the indexes of the participants it names and the width of its words.
  const REQUESTS = {
    message: ([from, to], width) => [stretch(from < to ? from : from - 1, width + 2 * VERB_PAD)],
    'right of': ([first], width) => (first < last ? [stretch(first, NOTE_GAP + width + NOTE_PAD)] : []),
    'left of': ([first], width) => (first > 0 ? [stretch(first - 1, NOTE_GAP + width + NOTE_PAD)] : []),
    over: ([first, second = first], width) => (first === second ? around(first, width / 2 + NOTE_PAD)
      : [{ from: Math.min(first, second), to: Math.max(first, second), least: width + 2 * NOTE_PAD }]),
  };
  return events.flatMap((event) => {
    const isMessage = event.kind === 'message';
    const width = measure(isMessage ? verbOf(event) : event.text, isMessage ? ARROW_LABEL_SIZE : NOTE_SIZE).width;
    return REQUESTS[isMessage ? 'message' : event.place]((isMessage ? [event.from, event.to] : event.names).map(indexOf), width);
  });
}

/** The distances `gaps` between neighbouring lifelines, widened where the words of `read` ask more. */
function widenedFor(read, gaps) {
  const widened = [...gaps];
  const requests = requestsOf(read);
  requests.filter(({ from, to }) => to - from === 1).forEach(({ from, least }) => { widened[from] = widened[from] + SAME < Math.ceil(least) ? Math.ceil(least) : widened[from]; });
  requests.filter(({ from, to }) => to - from > 1).forEach(({ from, to, least }) => {
    const missing = least - sum(widened.slice(from, to));
    for (let index = from; missing > SAME && index < to; index += 1) widened[index] += Math.ceil(missing / (to - from));
  });
  return widened;
}

/** How far apart the words of `read` alone ask each two neighbouring lifelines to stand. */
const wordsAsk = (read) => widenedFor(read, read.participants.slice(1).map(() => 0));

/** Whether a head is not as the drawing before saved it: new, or of another width. */
const reshaped = (head) => isNew(head) || head.width !== head.saved.width;

/** Whether the words of the stretch on the right of `head` ask more than the drawing before saw. */
const wordsGrew = (head) => !isNew(head) && head.asks > (head.saved.asks ?? head.asks);

/** Whether the stretch from `left` to the next head `right` is not as the drawing before left it: a head on its sides reshaped, or its words ask more. */
const stretchGrew = (left, right) => reshaped(left) || reshaped(right) || wordsGrew(left);

/** How far apart the heads `left` and the next one `right` ask their lifelines to stand, so a gap stays between the two. */
const headsApart = (left, right) => left.width - left.anchor + right.anchor + HEAD_GAP_X;

/** Where the lifelines of `heads` stand, across, when nothing else says: the first head at 0, the others as far apart as the heads and the words ask. */
function naturalAnchors(read, heads) {
  const gaps = widenedFor(read, heads.slice(1).map((head, index) => headsApart(heads[index], head)));
  return gaps.reduce((anchors, gap) => [...anchors, anchors.at(-1) + gap], [heads[0].anchor]);
}

/** The nearest lifeline from `from` toward `to`, not past `to`: where the first stretch of a message ends. */
function stretchEnd(from, to, anchors) {
  const before = anchors.filter((anchor) => (anchor - from) * (to - from) > 0 && Math.abs(anchor - from) <= Math.abs(to - from));
  return before.length === 0 ? to : before.reduce((nearest, anchor) => (Math.abs(anchor - from) < Math.abs(nearest - from) ? anchor : nearest));
}

/** The row of a message whose top is `top`: its words, above its line, and its line. */
function messageRow(event, top, anchorOf, anchors) {
  const words = verbOf(event);
  const size = measure(words, ARROW_LABEL_SIZE);
  const [from, to] = [anchorOf(event.from), anchorOf(event.to)];
  const y = top + size.height + VERB_GAP;
  const verb = { x: (from + stretchEnd(from, to, anchors)) / 2 - size.width / 2, y: top, text: words, ...size };
  return {
    event, from, to, y, verb, next: y + ROW_GAP, bottom: y,
    boxes: [verb, { x: Math.min(from, to), y, width: Math.abs(to - from), height: 0 }],
  };
}

/** The row of a note whose top is `top`, with the breadth of the lifelines it stands on, `cut`. */
function noteRow(event, top, anchorOf) {
  const size = measure(event.text, NOTE_SIZE);
  const [first, second = first] = event.names.map(anchorOf);
  const x = { 'right of': first + NOTE_GAP, 'left of': first - NOTE_GAP - size.width, over: (first + second) / 2 - size.width / 2 }[event.place];
  const box = { x, y: top, ...size };
  return {
    event, box, next: top + size.height + NOTE_PAD + ROW_GAP, bottom: top + size.height,
    boxes: [box], cut: { across: [x - NOTE_PAD, x + size.width + NOTE_PAD], down: [top - NOTE_PAD, top + size.height + NOTE_PAD] },
  };
}

/** The stretches of a lifeline from `top` to `bottom` that the `cuts` (`[from, to]`, one under the other) leave. */
function stretchesOf(top, bottom, cuts) {
  const edges = [top, ...cuts.flat(), bottom];
  const stretches = Array.from({ length: edges.length / 2 }, (_, index) => [edges[2 * index], edges[2 * index + 1]]);
  return stretches.map(([from, to]) => [Math.max(from, top), Math.min(to, bottom)]).filter(([from, to]) => to > from);
}

/**
 * The block laid out from the participants `columns` (`{ name, x, y, ... }` and its head, where each head stands): `{ columns, rows,
 * lifelines, box }`, each row a message or a note under the highest head, in the order of the text, and the box the block takes.
 */
function layOut({ events }, columns) {
  const anchorOf = (name) => { const column = columns.find((each) => each.name === name); return column.x + column.anchor; };
  const anchors = columns.map(({ name }) => anchorOf(name));
  const headsBottom = Math.min(...columns.map(({ y }) => y)) + Math.max(...columns.map(({ height }) => height));
  const { rows } = events.reduce(({ top, rows: laid }, event) => {
    const row = event.kind === 'message' ? messageRow(event, top, anchorOf, anchors) : noteRow(event, top, anchorOf);
    return { top: row.next, rows: [...laid, row] };
  }, { top: headsBottom + HEAD_GAP_Y, rows: [] });
  const starts = columns.map(({ y, bottom }) => y + bottom);
  const bottom = Math.max(...starts, ...rows.map((row) => row.bottom)) + TAIL;
  const lifelines = columns.map((column, index) => {
    const x = anchors[index];
    const cuts = rows.filter(({ cut }) => cut !== undefined && x > cut.across[0] && x < cut.across[1]).map(({ cut }) => cut.down);
    return { name: column.name, placed: column.placed, x, stretches: stretchesOf(starts[index], bottom, cuts) };
  });
  const heads = columns.map(({ x, y, width, height }) => ({ x, y, width, height }));
  const lifelineBoxes = lifelines.flatMap(({ x, stretches }) => stretches.map(([from, to]) => ({ x, y: from, width: 0, height: to - from })));
  return { columns, rows, lifelines, box: bounds([...heads, ...lifelineBoxes, ...rows.flatMap(({ boxes }) => boxes)]) };
}

// The participants as columns (columns.mjs): each a head, the stretches between their lifelines as wide as their words ask.
const PARTICIPANTS = {
  column: 'participant',
  unbent: 'a sequence draws its messages straight between the lifelines',
  kinds: ['card', 'person'],
  saves: 'a sequence saves where each participant stands, a card or a person',
  columnsOf: (read) => {
    const asks = wordsAsk(read);
    return read.participants.map((participant, index) => ({ name: participant.name, ...headOf(participant), asks: asks[index] }));
  },
  naturalLefts: (read, columns) => naturalAnchors(read, columns).map((anchor, index) => anchor - columns[index].anchor),
  leftIn: (column, box) => box.x,
  startOf: (boxes) => Math.min(...boxes.map(({ x }) => x)),
  rowOfNew: ({ highest }) => highest,
  roomOf: (read, { columns, gaps }) => {
    const reshapedBeside = (index) => reshaped(columns[index]) || reshaped(columns[index + 1]);
    const widened = widenedFor(read, gaps.map((gap, index) => (reshapedBeside(index) ? Math.max(gap, headsApart(columns[index], columns[index + 1])) : gap)));
    const least = gaps.map((gap, index) => (stretchGrew(columns[index], columns[index + 1]) ? widened[index] : gap));
    const headWider = (column) => !isNew(column) && column.width > column.saved.width;
    const headSaid = (column) => (headWider(column) ? [`wider: ${column.name}, ${column.width} px so its words fit`] : []);
    const stretchSaid = (index) => (wordsGrew(columns[index]) && !headWider(columns[index]) && least[index] > gaps[index] ? [`wider: ${columns[index].name}, ${least[index]} px so its words fit`] : []);
    // A head that narrowed brings its lifeline nearer the one before, and the words between the two may ask it back: no line tells of it.
    const isTold = (index) => wordsGrew(columns[index]) || [columns[index], columns[index + 1]].some((head) => isNew(head) || headWider(head));
    const leastSaid = least.map((distance, index) => (isTold(index) ? distance : gaps[index]));
    return { least, leastSaid, fixed: columns.map(() => true), said: columns.flatMap((column, index) => [...headSaid(column), ...stretchSaid(index)]) };
  },
  layOut,
};

/** The sequence placed by `placeColumns` drawn on `page`: the positions of its participants, what it says, and no crossing it has been told of. */
function drawSequence({ columns, rows, lifelines, said }, page) {
  columns.forEach(({ name, drawAt, x, y, placed }) => drawAt(page, x, y, { name, fence: null, placed }));
  lifelines.forEach(({ name, placed, x, stretches }) => stretches.forEach(([from, to]) => page.lifeline(x, from, to, { name, placed })));
  rows.forEach(({ event, verb, box }) => (event.kind === 'message'
    ? page.text(verb.x, verb.y, verb.text, { size: ARROW_LABEL_SIZE })
    : page.text(box.x, box.y, event.text, { size: NOTE_SIZE })));
  page.arrows(rows.filter(({ event }) => event.kind === 'message').map(({ event, from, to, y }) => ({
    from: [from, y], to: [to, y], bends: [[(from + to) / 2, y]], ...LOOKS[event.arrow], joins: { from: event.from, to: event.to, label: event.text },
  })));
  return { positions: columnLines(columns), saying: said, seen: [] };
}

/** The drawer of a sequenceDiagram block, by the contract at the top of drawers.mjs. */
export const sequenceDrawer = {
  reads: SEQUENCE_READS,
  read: readSequence,
  names: ({ participants }) => participants.map(({ name }) => name),
  readPositions: (lines, named) => readColumnLines(lines, named, PARTICIPANTS),
  place: (read, options) => placeColumns(PARTICIPANTS, read, options),
  draw: drawSequence,
};
