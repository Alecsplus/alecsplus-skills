// The page of a holo text: its blocks (holo-text.mjs) one below the other in the order of the text, each placed and
// drawn by the drawer of its type (drawers.mjs, by the contract at the top of flowchart.mjs), on one page measured once
// (MEASURED). With more than one block, each is named by its title, written small above it, and every name the command
// reads or says is `<title>.<name>` (UNIVOCO_globale): the drawers read the names so (`namingOf`), and a hand that says a
// name alone is given the block that alone has it.
// The lines of the positions of a block with a title, alone or not, each carry the key `block`, its title, which the
// command adds when it saves them and takes away before the drawer reads them, after a line of its own that says where
// the block stands on the page, `{ block, x, y, width, height }`. A block is the drawing before's by its title: it has
// the lines of its title, and on a page of one block those with no block too, written when it had none. A title
// changed is a block new.
// A block drawn before stands where its things stood, and comes down as much as the blocks above it in the text grew
// over it since the drawing before; a block the drawing before did not have stands below the lowest, each of its things
// said new.

import { drawerFor } from './drawers.mjs';
import { blockTitleRoom } from './holo.mjs';
import { namingOf, savedNamingOf } from './holo-text.mjs';
import { ORIGIN } from './layout.mjs';
import { lineProblem } from './positions.mjs';
import { Refusal } from './refusals.mjs';
import { overlaps } from './strokes.mjs';

const BLOCK_GAP = 40; // between a block and the one below it
const NO_HANDS = { moves: [], bends: [] };
const PLACE_KEYS = ['x', 'y', 'width', 'height'];

/** The blocks of the text `read` with what the page needs of each: its drawer, its naming, the room of its title. */
function pageOf(read) {
  const titled = read.blocks.length > 1;
  return read.blocks.map((block) => ({
    ...block,
    drawer: drawerFor(block.type),
    named: namingOf(block.title, read.blocks.length),
    titleRoom: titled ? blockTitleRoom(block.title) : 0,
  }));
}

/** Throws the Refusal of the `lines` of the drawing before on a page of more blocks when one carries no block: whose it is, is not guessed. */
function assertEveryLineHasBlock(page, lines) {
  const unowned = page.length > 1 && lines.some(({ line }) => line?.block === undefined);
  if (unowned) throw new Refusal('the positions in the zone carry no block: draw the page with its first block titled, then add the others');
}

/** Whether `line`, read from the zone, is the one the page saved of where a block stood: its block and its box, nothing else. */
const isPlaceLine = (line) => line?.block !== undefined && Object.keys(line).every((key) => key === 'block' || PLACE_KEYS.includes(key));

/** The line `line` without the key `block` the page added to it. */
const withoutBlock = (line) => {
  const { block: _, ...rest } = line;
  return rest;
};

/**
 * The lines of the drawing before, `{ number, line }` as the command read them, that are each block's: those that carry
 * its title as `block`, and on a page of one block those that carry none. `{ place, lines, named }` for each block:
 * `place` the line of where it stood, `lines` its drawer's, both with `block` taken away, and how the block names now
 * each name they say (`savedNamingOf`: its own as `<title>.<name>` on a page of more blocks and alone on a page of one, a
 * whole name of another block as it is); undefined for a block
 * the drawing before did not have. Throws a Refusal, by `assertEveryLineHasBlock`, when a line has no block of a page of more.
 */
function linesOfBlocks(page, lines) {
  assertEveryLineHasBlock(page, lines);
  return page.map(({ title }) => {
    const own = lines.filter(({ line }) => line?.block === undefined || (title !== undefined && line.block === title));
    const keyless = ({ number, line }) => ({ number, line: line?.block === undefined ? line : withoutBlock(line) });
    return own.length === 0 ? undefined : {
      place: own.filter(({ line }) => isPlaceLine(line)).map(keyless)[0],
      lines: own.filter(({ line }) => !isPlaceLine(line)).map(keyless),
      named: savedNamingOf(title, page.length),
    };
  });
}

/** The problems of the line `place` of where a block stood, `{ number, line }` (none when the block has none). */
const placeProblems = (place) => (place === undefined || PLACE_KEYS.every((key) => typeof place.line[key] === 'number') ? []
  : [lineProblem(place.number, 'it needs "x", "y", "width" and "height" as numbers')]);

/**
 * What the drawing before says of each block, `{ positions, place }`: its positions as its drawer reads them and the box
 * it took on the page (undefined when the page saved none, as for a block with no title); undefined for a block it did
 * not have. From `before`, `{ lines, problems }` as the command read them; `refuseBefore` throws the Refusal of every
 * line that does not read, JSON, the page's or a drawer's, all at once.
 */
function positionsBefore(page, before, refuseBefore) {
  const routed = linesOfBlocks(page, before.lines);
  const read = page.map((block, index) => {
    const own = routed[index];
    return own && { place: own.place, numbers: own.lines.map(({ number }) => number), ...block.drawer.readPositions(own.lines.map(({ line }) => line), own.named) };
  });
  refuseBefore([...before.problems, ...read.flatMap((each) => (each === undefined ? []
    : [...placeProblems(each.place), ...each.problems.map(({ index, problem }) => lineProblem(each.numbers[index], problem))]))]);
  return read.map((each) => each && { positions: each.positions, place: each.place?.line });
}

// The words of each kind of hand of draw.mjs that name a thing, and what the command says it did not do when one names none.
const HANDS = { moves: { names: ['name'], did: 'move' }, bends: { names: ['from', 'to'], did: 'bend' } };

/** Throws the Refusal of a hand that would `did` the thing `name`, when not one block has it: `found` is the blocks that do, with its whole name in each. */
function assertOneBlockHas(name, found, did) {
  const choices = found.map(({ whole }) => `"${whole}"`).join(', ');
  const problem = found.length === 0 ? `the text has no thing named "${name}"` : `"${name}" is a thing of more blocks: name it as one of ${choices}`;
  if (found.length !== 1) throw new Refusal(`draw.mjs did not ${did} anything: ${problem}`);
}

/**
 * The whole name, `<title>.<name>`, of the thing `name` says on a page of more blocks, with the index of its block: the
 * name itself when a block has it whole, else the one block that has it alone. Throws a Refusal, with the whole names to
 * choose from, when no block or more than one has it.
 */
function wholeName(page, name, did) {
  const found = page.flatMap((block, index) => {
    const names = block.drawer.names(block.diagram);
    return [name, block.named(name)].filter((each) => names.includes(each)).slice(0, 1).map((whole) => ({ whole, index }));
  });
  assertOneBlockHas(name, found, did);
  return found[0];
}

/** The hands `{ moves, bends }` of draw.mjs given to the blocks they name, in order, each name whole on a page of more blocks. */
function handsOfBlocks(page, hands) {
  const given = page.map(() => ({ moves: [], bends: [] }));
  for (const [kind, { names, did }] of Object.entries(HANDS)) {
    for (const hand of hands[kind]) {
      const wholes = page.length > 1 ? names.map((key) => wholeName(page, hand[key], did)) : names.map((key) => ({ whole: hand[key], index: 0 }));
      given[wholes[0].index][kind].push({ ...hand, ...Object.fromEntries(names.map((key, index) => [key, wholes[index].whole])) });
    }
  }
  return given;
}

/** The box a placed block takes on the page with the room of its title above it. */
const roomOf = ({ box }, { titleRoom }) => ({ ...box, y: box.y - titleRoom, height: box.height + titleRoom });

/** How far down the box `room` comes to clear every box of `above` it overlaps, with the gap between two blocks. */
function downToClear(room, above) {
  const by = Math.max(0, ...above.filter((other) => overlaps(other, room)).map((other) => other.y + other.height + BLOCK_GAP - room.y));
  return by === 0 ? 0 : by + downToClear({ ...room, y: room.y + by }, above);
}

/**
 * Each block placed by its drawer, in the order of the text, from `before`, what the drawing before says of each block
 * (as `positionsBefore` gives it; undefined at a first drawing): those it had where it put them, each as much further down as it needs more now
 * than it needed then to clear those above it in the text, as the text alone places them: as much as they grew over it
 * (a hand does not push a block: what it brings over another, the measure of the page refuses; and what stood over
 * another in the drawing before, the measure passed); then those it did not have, each below the lowest.
 */
function placedBlocks(page, before, hands, newPage) {
  const placed = page.map(() => undefined);
  const given = hands.map(({ moves, bends }) => moves.length + bends.length > 0);
  const place = (index, options) => page[index].drawer.place(page[index].diagram, {
    hands: hands[index], handsElsewhere: given.some((handed, other) => handed && other !== index), newPage, ...options,
  });
  const rooms = () => placed.flatMap((each, index) => (each === undefined ? [] : [roomOf(each, page[index])]));
  const roomsBefore = [];
  const roomsNow = [];
  page.forEach((block, index) => {
    const saved = before?.[index];
    if (saved !== undefined) {
      const byText = place(index, { before: saved.positions, hands: NO_HANDS });
      const room = roomOf(byText, block);
      // With no box saved, as on a page of one block with no title, the block is taken as grown by nothing.
      const roomBefore = saved.place === undefined ? room : roomOf({ box: saved.place }, block);
      const down = Math.max(0, downToClear(room, roomsNow) - downToClear(roomBefore, roomsBefore));
      roomsBefore.push(roomBefore);
      roomsNow.push({ ...room, y: room.y + down });
      placed[index] = given[index] || down > 0 ? place(index, { before: saved.positions, down }) : byText;
    }
  });
  page.forEach((block, index) => {
    if (placed[index] === undefined) {
      const lowest = Math.max(...rooms().map(({ y, height }) => y + height + BLOCK_GAP), ORIGIN);
      placed[index] = place(index, { at: { x: ORIGIN, y: lowest + block.titleRoom }, anew: before !== undefined });
    }
  });
  return placed;
}

/**
 * The page of the text `read` (as `readHoloText` gives it, with no problem), drawn on pages `newPage()` gives, for the
 * SVG at `svgPath`, by the contract of draw.mjs: from `before`, the lines of the positions of the drawing before as the
 * command read them (`{ lines, problems }`, undefined at a first drawing), whose problems `refuseBefore` refuses, and
 * with `hands`, `{ moves, bends }` as the command line gives them. `{ drawing, positions, saying }`: the drawing,
 * measured once on the whole page (a Refusal is thrown when it fails a measure), the lines of the positions to save,
 * block after block, those of a block with a title after the line of its place, and the lines to say, block after block.
 */
export function drawPage(read, { newPage, before, refuseBefore, hands, svgPath }) {
  const page = pageOf(read);
  const saved = before === undefined ? undefined : positionsBefore(page, before, refuseBefore);
  const placed = placedBlocks(page, saved, handsOfBlocks(page, hands), newPage);
  const sheet = newPage();
  const drawn = page.map((block, index) => {
    const { box: { x, y, width, height } } = placed[index];
    if (block.titleRoom > 0) sheet.blockTitle(x, y, block.title);
    const { positions, ...rest } = block.drawer.draw(placed[index], sheet);
    const lines = block.title === undefined ? positions : [{ x, y, width, height }, ...positions].map((line) => ({ block: block.title, ...line }));
    return { positions: lines, ...rest };
  });
  return {
    drawing: sheet.drawingFor(svgPath, drawn.flatMap(({ seen }) => seen)),
    positions: drawn.flatMap(({ positions }) => positions),
    saying: drawn.flatMap(({ saying }) => saying),
  };
}
