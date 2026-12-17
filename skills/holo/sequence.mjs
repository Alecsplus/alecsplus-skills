// The drawer of a sequenceDiagram block of a holo text: it places the block `sequence-text.mjs` reads and draws it, by the
// contract at the top of flowchart.mjs. It is drawn by hand with the signs of holo (strada A of the prototype): the
// participants side by side at the top, a card for a participant and a person for an actor, a dashed lifeline under each,
// and below them, one row each, in the order of the text, the messages and the notes.
//
// A message is a straight line between the lifelines of its two participants, its words above it, in the stretch of the line
// between the lifeline it leaves and the next one it meets; a reply is dotted; the head is filled, but for `-)`, open. A note
// is the note of holo (a text) in a row of its own: beside the lifeline for right and left, over it for over, between the
// two for a pair; the lifeline is broken for the row of a note that stands on it.
//
// What a participant saves is where it stands, its head's box, like a thing of a flowchart (flowchart-positions.mjs): the
// lifeline hangs from the middle of the card, or of the figure of a person, the rows start below the highest head, and
// `--move <participant> <x> <y>` puts its head there, its lifeline and the ends of its messages with it, and stays in the
// drawings after. A participant new in the text stands beside the one before it, said provisional.
//
// Each stretch between two lifelines is as wide as the widest of what has to stand in it: the cards on its two sides, the words
// of a message that starts there, the notes beside it, so no word covers a lifeline or another word; what a --move spoils the
// page refuses (refusals.mjs: a lifeline over a word).

import { positionsShifted, readPositionLines } from './flowchart-positions.mjs';
import { ARROW_LABEL_SIZE, CARD_COLOR, measure } from './holo.mjs';
import { ORIGIN, bounds, footprint } from './layout.mjs';
import { Refusal, moveSaid, quoted } from './refusals.mjs';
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
const ALONE = { x: ORIGIN, y: ORIGIN };
const NOT_SHIFTED = { x: 0, y: 0 };
const COLUMN_KINDS = ['card', 'person'];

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
 * What the words of the events ask of the stretches between the lifelines, `{ from, to, least }`: the stretches `from` to `to`
 * (an index of a participant each) together are `least` wide at least.
 */
function asksOf({ participants, events }) {
  const indexOf = (name) => participants.findIndex((participant) => participant.name === name);
  const last = participants.length - 1;
  const stretch = (from, least) => ({ from, to: from + 1, least });
  const around = (index, least) => [...(index < last ? [stretch(index, least)] : []), ...(index > 0 ? [stretch(index - 1, least)] : [])];
  // By the kind of event: what it asks, from the indexes of the participants it names and the width of its words.
  const ASKS = {
    message: ([from, to], width) => [stretch(from < to ? from : from - 1, width + 2 * VERB_PAD)],
    'right of': ([first], width) => (first < last ? [stretch(first, NOTE_GAP + width + NOTE_PAD)] : []),
    'left of': ([first], width) => (first > 0 ? [stretch(first - 1, NOTE_GAP + width + NOTE_PAD)] : []),
    over: ([first, second = first], width) => (first === second ? around(first, width / 2 + NOTE_PAD)
      : [{ from: Math.min(first, second), to: Math.max(first, second), least: width + 2 * NOTE_PAD }]),
  };
  return events.flatMap((event) => {
    const isMessage = event.kind === 'message';
    const width = measure(isMessage ? verbOf(event) : event.text, isMessage ? ARROW_LABEL_SIZE : NOTE_SIZE).width;
    return ASKS[isMessage ? 'message' : event.place]((isMessage ? [event.from, event.to] : event.names).map(indexOf), width);
  });
}

/** How far apart the lifelines of `heads` stand, one distance for each neighbouring two, to hold what `read` asks. */
function gapsOf(read, heads) {
  const gaps = heads.slice(1).map((head, index) => heads[index].width - heads[index].anchor + head.anchor + HEAD_GAP_X);
  const asks = asksOf(read);
  asks.filter(({ from, to }) => to - from === 1).forEach(({ from, least }) => { gaps[from] = Math.max(gaps[from], Math.ceil(least)); });
  asks.filter(({ from, to }) => to - from > 1).forEach(({ from, to, least }) => {
    const missing = least - sum(gaps.slice(from, to));
    for (let index = from; missing > 0 && index < to; index += 1) gaps[index] += Math.ceil(missing / (to - from));
  });
  return gaps;
}

/** Where the lifelines stand, across, when nothing else says: the first head at 0, the others after the gaps. */
const naturalAnchors = (read, heads) => gapsOf(read, heads).reduce((anchors, gap) => [...anchors, anchors.at(-1) + gap], [heads[0].anchor]);

/** The anchors `known` (a number, or undefined for a participant that is new) with each new one beside the one before it as `natural` has it, the first beside the one after it. */
function fillAnchors(known, natural) {
  const anchors = [...known];
  anchors.forEach((anchor, index) => {
    if (anchor === undefined && index > 0 && anchors[index - 1] !== undefined) anchors[index] = anchors[index - 1] + natural[index] - natural[index - 1];
  });
  for (let index = anchors.length - 2; index >= 0; index -= 1) {
    if (anchors[index] === undefined) anchors[index] = anchors[index + 1] - (natural[index + 1] - natural[index]);
  }
  return anchors;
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
 * The block laid out from the participants `columns` (`{ name, head, x, y, ... }`, where each head stands): `{ columns, rows,
 * lifelines, box }`, each row a message or a note under the highest head, in the order of the text, and the box the block takes.
 */
function layOut({ events }, columns) {
  const anchorOf = (name) => { const column = columns.find((each) => each.name === name); return column.x + column.head.anchor; };
  const anchors = columns.map(({ name }) => anchorOf(name));
  const headsBottom = Math.min(...columns.map(({ y }) => y)) + Math.max(...columns.map(({ head }) => head.height));
  const { rows } = events.reduce(({ top, rows: laid }, event) => {
    const row = event.kind === 'message' ? messageRow(event, top, anchorOf, anchors) : noteRow(event, top, anchorOf);
    return { top: row.next, rows: [...laid, row] };
  }, { top: headsBottom + HEAD_GAP_Y, rows: [] });
  const starts = columns.map(({ y, head }) => y + head.bottom);
  const bottom = Math.max(...starts, ...rows.map((row) => row.bottom)) + TAIL;
  const lifelines = columns.map((column, index) => {
    const x = anchors[index];
    const cuts = rows.filter(({ cut }) => cut !== undefined && x > cut.across[0] && x < cut.across[1]).map(({ cut }) => cut.down);
    return { name: column.name, placed: column.placed, x, stretches: stretchesOf(starts[index], bottom, cuts) };
  });
  const heads = columns.map(({ x, y, head }) => ({ x, y, width: head.width, height: head.height }));
  const lifelineBoxes = lifelines.flatMap(({ x, stretches }) => stretches.map(([from, to]) => ({ x, y: from, width: 0, height: to - from })));
  return { columns, rows, lifelines, box: bounds([...heads, ...lifelineBoxes, ...rows.flatMap(({ boxes }) => boxes)]) };
}

/** What a refusal says to fix a participant's place: the --move that put it, the --move of its block, the saved place unless a hand spoils it. */
function placedBy(name, { moves, movedBy, handed, saved }) {
  const hand = moves.findLast((move) => move.name === name);
  return hand !== undefined ? moveSaid(hand) : movedBy ?? (saved && !handed ? `the position of ${name} (--move ${quoted(name)} <x> <y>)` : undefined);
}

/** Throws the Refusal of a hand a sequence does not take: a bend (its messages are straight) and a size for a participant. */
function assertHandsTaken({ moves, bends }) {
  const sized = moves.find(({ size }) => size.length > 0);
  if (bends.length > 0) throw new Refusal('draw.mjs did not bend anything: a sequence draws its messages straight between the lifelines');
  if (sized !== undefined) throw new Refusal(`draw.mjs did not move anything: "${sized.name}" is a participant: it takes x and y`);
}

/** The columns as the drawing before stood them (`saved`, as `readPositions` gives it, already shifted); each new one beside the one before it. */
function savedColumns(read, heads, saved) {
  const boxes = read.participants.map(({ name }) => saved.boxes.get(name));
  const top = Math.min(...boxes.filter((box) => box !== undefined).map(({ y }) => y));
  const anchors = fillAnchors(boxes.map((box, index) => box && box.x + heads[index].anchor), naturalAnchors(read, heads));
  return read.participants.map(({ name }, index) => ({ name, head: heads[index], x: anchors[index] - heads[index].anchor, y: boxes[index]?.y ?? top, saved: boxes[index] !== undefined }));
}

/** The columns where the text alone puts them, the box of the block with its top left corner at `corner`. */
function firstColumns(read, heads, corner) {
  const anchors = naturalAnchors(read, heads);
  const local = read.participants.map(({ name }, index) => ({ name, head: heads[index], x: anchors[index] - heads[index].anchor, y: 0, saved: false }));
  const { box } = layOut(read, local);
  return local.map((column) => ({ ...column, x: column.x + corner.x - box.x, y: column.y + corner.y - box.y }));
}

/**
 * The block `read` (as `readSequence` gives it) placed on the page, by the contract at the top of flowchart.mjs: the participants
 * where the drawing before (`before`, as `readPositions` gives it) put them as far `shift` as the page asks, the new ones beside the
 * one before; else, with no participant saved, as the text puts them with the top left corner of the block where the page saw it (`stood`)
 * or at `at`; then moved by each of the `moves` of the hands, in order. `{ columns, rows, lifelines, box, said }`.
 */
function placeSequence(read, { before, stood, shift = NOT_SHIFTED, at = ALONE, hands: { moves = [], bends = [] } = {}, movedBy, handsElsewhere = false }) {
  assertHandsTaken({ moves, bends });
  const heads = read.participants.map(headOf);
  const saved = before === undefined ? undefined : positionsShifted(before, shift);
  const standing = saved !== undefined && read.participants.some(({ name }) => saved.boxes.has(name));
  const corner = stood === undefined ? at : { x: stood.x + shift.x, y: stood.y + shift.y };
  const starting = standing ? savedColumns(read, heads, saved) : firstColumns(read, heads, corner);
  const handed = handsElsewhere || movedBy !== undefined || moves.length > 0;
  const columns = moves.reduce((placed, { name, x, y }) => placed.map((column) => (column.name === name ? { ...column, x, y } : column)), starting)
    .map((column) => ({ ...column, placed: placedBy(column.name, { moves, movedBy, handed, saved: column.saved }) }));
  const said = standing ? columns.flatMap(({ name, saved: kept }, index) => (kept ? []
    : [`new: ${name}, in a provisional place beside ${(columns[index - 1] ?? columns[index + 1]).name}`])) : [];
  return { ...layOut(read, columns), said };
}

/** The sequence placed by `placeSequence` drawn on `page`: the positions of its participants, what it says, and no crossing it has been told of. */
function drawSequence({ columns, rows, lifelines, said }, page) {
  columns.forEach(({ name, head, x, y, placed }) => head.drawAt(page, x, y, { name, fence: null, placed }));
  lifelines.forEach(({ name, placed, x, stretches }) => stretches.forEach(([from, to]) => page.lifeline(x, from, to, { name, placed })));
  rows.forEach(({ event, verb, box }) => (event.kind === 'message'
    ? page.text(verb.x, verb.y, verb.text, { size: ARROW_LABEL_SIZE })
    : page.text(box.x, box.y, event.text, { size: NOTE_SIZE })));
  page.arrows(rows.filter(({ event }) => event.kind === 'message').map(({ event, from, to, y }) => ({
    from: [from, y], to: [to, y], bends: [[(from + to) / 2, y]], ...LOOKS[event.arrow], joins: { from: event.from, to: event.to, label: event.text },
  })));
  return {
    positions: columns.map(({ name, head, x, y }) => ({ name, kind: head.kind, x, y, width: head.width, height: head.height })),
    saying: said,
    seen: [],
  };
}

/** The positions saved of a sequence, `{ positions, problems }` as `readPositionLines` gives them, but for the lines that are not of a participant. */
function readColumnLines(lines, named) {
  const read = readPositionLines(lines, named);
  const strangers = lines.map((line, index) => ({ line, index })).filter(({ line, index }) => !COLUMN_KINDS.includes(line?.kind) && read.problems.every((problem) => problem.index !== index))
    .map(({ index }) => ({ index, problem: 'a sequence saves where each participant stands, a card or a person' }));
  const problems = [...read.problems, ...strangers].sort((one, other) => one.index - other.index);
  return { positions: problems.length === 0 ? read.positions : undefined, problems };
}

/** The drawer of a sequenceDiagram block, by the contract at the top of flowchart.mjs. */
export const sequenceDrawer = {
  reads: SEQUENCE_READS,
  read: readSequence,
  names: ({ participants }) => participants.map(({ name }) => name),
  readPositions: readColumnLines,
  place: placeSequence,
  draw: drawSequence,
};
