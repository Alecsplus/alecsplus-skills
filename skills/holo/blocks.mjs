// The page of a holo text: its blocks (holo-text.mjs) one below the other in the order of the text, each placed and
// drawn by the drawer of its type (by the contract at the top of drawers.mjs), on one page measured once
// (MEASURED). With more than one block, each is named by its title, written above it with its subtitle, a line parts
// a block from the one below (page-words.mjs), one legend above them all has the entries of each (page-legend.mjs), and every name the command
// reads or says is `<title>.<name>` (UNIVOCO_globale): the drawers read the names so (`namingOf`), and a --move or a --bend that says a
// name alone is given the block that alone has it.
// The lines of the positions of a block with a title, alone or not, each carry the key `block`, its title, which the
// command adds when it saves them and takes away before the drawer reads them, after a line of its own that says where
// the block stands on the page, `{ block, x, y, width, height }`; the one line of the legend of a page of more blocks carries no `block`. A block is the drawing before's by its title: it has
// the lines of its title, and on a page of one block those with no block too, written when it had none or for the legend of the page. A title
// changed is a block new. A legend line with no block is only a drawer's with legends: any other leaves it.
// Where each block stands on the page block-places.mjs says.

import assert from 'node:assert/strict';
import { placedBlocks } from './block-places.mjs';
import { drawerFor } from './drawers.mjs';
import { blockTitleBox, blockTitleRoom } from './holo.mjs';
import { namingOf, savedNamingOf } from './holo-text.mjs';
import { LEGEND_BLOCK, withLegendApart } from './page-legend.mjs';
import { lineProblem } from './positions.mjs';
import { Refusal, bendSaid, moveSaid } from './refusals.mjs';
import { overlaps } from './strokes.mjs';
import { bounds } from './thing-room.mjs';

const PLACE_KEYS = ['x', 'y', 'width', 'height'];

/**
 * The blocks of the text `read` with what the page needs of each: its drawer, its naming, the names a --move or a --bend can say in it, the room
 * of its title, and how the command says it (`said`); with more than one, the block of the legend of the page first (page-legend.mjs).
 */
function pageOf(read) {
  const titled = read.blocks.length > 1;
  const blocks = read.blocks.map((block) => {
    const drawer = drawerFor(block.type);
    return {
      ...block, drawer,
      said: block.title,
      named: namingOf(block.title, read.blocks.length),
      names: drawer.names(block.diagram),
      titleRoom: titled ? blockTitleRoom(block.title, block.subtitle) : 0,
    };
  });
  return titled ? [LEGEND_BLOCK, ...blocks] : blocks;
}

const isLegendLine = (line) => line?.kind === 'legend';

/**
 * Whether a line with no `block` is of `block`, on `page`: only the legend of a page of more, which has no title, or a block alone takes one; a legend's
 * only if its drawer has legends, since the block whose legend it was may be gone and one of another type be left.
 */
const takesLineWithNoBlock = (page, { title, drawer }, line) => (title === undefined || page.length === 1) && (!isLegendLine(line) || drawer.legend !== undefined);

/**
  * Throws a Refusal when a line of the drawing before, on a page of more blocks, carries no block and is not the legend of the page: whose it is, is not guessed.
  * It is that of the problems `before` has already, by `refuseBefore`, when there is any: the block may be lost with them.
  */
function assertEveryLineHasBlock(page, before, refuseBefore) {
  const unowned = page.length > 1 && before.lines.some(({ line }) => line?.block === undefined && !isLegendLine(line));
  if (unowned) {
    refuseBefore(before.problems);
    throw new Refusal('the positions in the zone carry no block: draw the page with its first block titled, then add the others');
  }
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
 * its title as `block`, and those that carry none as `takesLineWithNoBlock` says. `{ place, lines, named }` for each block:
 * `place` the line of where it stood, `lines` its drawer's, both with `block` taken away, and how the block names now
 * each name they say (`savedNamingOf`: its own as `<title>.<name>` on a page of more blocks and alone on a page of one, a
 * whole name of another block as it is); undefined for a block
 * the drawing before did not have. On a page of more blocks every line carries one but the legend of the page (`assertEveryLineHasBlock`).
 */
function linesOfBlocks(page, lines) {
  return page.map((block) => {
    const { title } = block;
    const own = lines.filter(({ line }) => (line?.block === undefined ? takesLineWithNoBlock(page, block, line) : line.block === title));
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
  assertEveryLineHasBlock(page, before, refuseBefore);
  const routed = linesOfBlocks(page, before.lines);
  const read = page.map((block, index) => {
    const own = routed[index];
    return own && { place: own.place, numbers: own.lines.map(({ number }) => number), ...block.drawer.readPositions(own.lines.map(({ line }) => line), own.named) };
  });
  refuseBefore([...before.problems, ...read.flatMap((each) => (each === undefined ? []
    : [...placeProblems(each.place), ...each.problems.map(({ index, problem }) => lineProblem(each.numbers[index], problem))]))]);
  return read.map((each) => each && { positions: each.positions, place: each.place?.line });
}

// The words of each kind of thing draw.mjs is given that name a thing, and what the command says it did not do when one names none.
const GIVEN_KINDS = { moves: { names: ['name'], did: 'move' }, bends: { names: ['from', 'to'], did: 'bend' } };

/** Throws the Refusal of a --move or a --bend that would `did` the thing `name`, when not one block has it: `found` is the blocks that do, with its whole name in each. */
function assertOneBlockHas(name, found, did) {
  const choices = found.map(({ whole }) => `"${whole}"`).join(', ');
  const problem = found.length === 0 ? `the text has no thing named "${name}"` : `"${name}" is a thing of more blocks: name it as one of ${choices}`;
  if (found.length !== 1) throw new Refusal(`draw.mjs did not ${did} anything: ${problem}`);
}

/** The whole names of the things `name` says on a page of more blocks, `{ whole, index }` with the index of the block: the name itself in a block that has it whole, else the one it has alone there. */
const thingsNamed = (page, name) => page.flatMap(({ names, named }, index) => (names.includes(name) ? [name] : names.filter((each) => each === named(name)))
  .map((whole) => ({ whole, index })));

/**
 * The whole name, `<title>.<name>`, of the thing `name` says on a page of more blocks, with the index of its block, or, of an entry of a legend,
 * what `drawnAs` (page-legend.mjs) says is drawn for it. Throws a Refusal, with the whole names to choose from, when no block or more than one has it.
 */
function wholeName({ page, drawnAs }, name, did) {
  const found = thingsNamed(page, name);
  assertOneBlockHas(name, found, did);
  return drawnAs.get(found[0].whole) ?? found[0];
}

/** Throws the Refusal of a `--move` that names a block, when `name` is also the name of a thing or a size is given: the block takes only where it stands. */
function assertBlockMovable(page, { name, size }) {
  const things = thingsNamed(page, name);
  const choices = things.map(({ whole }) => `"${whole}"`).join(', ');
  const problem = things.length > 0 ? `"${name}" is the title of a block and a name of a thing: name the thing as one of ${choices}, or give the block another title`
    : size.length > 0 ? `"${name}" is a block: it takes x and y` : undefined;
  if (problem !== undefined) throw new Refusal(`draw.mjs did not move anything: ${problem}`);
}

/**
 * What draw.mjs is given, `{ moves, bends }`, shared among the blocks it names, `{ moves, bends, block }` each, in order, each name whole on a page of
 * more blocks (`wholeName`); `block` is the last `--move` that names the block by its title (`moves` have those that name its things).
 */
function givenToBlocks({ page, drawnAs }, given) {
  const ofBlocks = page.map(() => ({ moves: [], bends: [], block: undefined }));
  const titled = ({ name }) => page.findIndex(({ title }) => title === name);
  given.moves.filter((move) => titled(move) >= 0).forEach((move) => {
    assertBlockMovable(page, move);
    ofBlocks[titled(move)].block = move;
  });
  for (const [kind, { names, did }] of Object.entries(GIVEN_KINDS)) {
    for (const one of given[kind].filter((each) => kind !== 'moves' || titled(each) < 0)) {
      const wholes = page.length > 1 ? names.map((key) => wholeName({ page, drawnAs }, one[key], did)) : names.map((key) => ({ whole: one[key], index: 0 }));
      ofBlocks[wholes[0].index][kind].push({ ...one, ...Object.fromEntries(names.map((key, index) => [key, wholes[index].whole])) });
    }
  }
  return ofBlocks;
}

/**
 * The top left corner of the block the title `title`, with its `subtitle` if any, stands above, by what it stands on
 * (`beneathTitle`, by the contract at the top of drawers.mjs): the corner of its things, risen only as far as their room
 * clears every label they would stand over.
 * Stops when a drawer gives no corner or no list of labels, instead of drawing the title at "NaN".
 */
export function titleCorner(title, beneathTitle, subtitle) {
  assert(Number.isFinite(beneathTitle?.x) && Number.isFinite(beneathTitle?.y) && Array.isArray(beneathTitle?.labels),
    `the drawer of the block "${title}" gives no \`beneathTitle\` of { x, y, labels }: ${JSON.stringify(beneathTitle)} (the contract at the top of drawers.mjs)`);
  const { x, y, labels } = beneathTitle;
  const covering = labels.filter((label) => overlaps(blockTitleBox(title, x, y, subtitle), label));
  return covering.length === 0 ? { x, y } : titleCorner(title, { x, y: Math.min(...covering.map((label) => label.y)), labels }, subtitle);
}

/** Where a refusal says to fix the title of a block: the `--move` of the block, every `--move` of its things and every `--bend` of its arrows, of this launch; none when the text places it. */
const titleMovedBy = ({ block, moves, bends }) => {
  const said = [...[block, ...moves].filter((move) => move !== undefined).map(moveSaid), ...bends.map(bendSaid)];
  return said.length > 0 ? said : undefined;
};

/** Writes on `sheet` the title of `block`, placed as `own` with what the command gives it (`asked`), and says the box it takes: `{ x, y, width, height }`. */
function writeTitle(sheet, { title, subtitle }, own, asked) {
  const { x, y } = titleCorner(title, own.beneathTitle, subtitle);
  sheet.blockTitle(x, y, title, { subtitle, placed: titleMovedBy(asked) });
  return blockTitleBox(title, x, y, subtitle);
}

/**
 * The blocks `placed`, by their index in the page, one not placed yet undefined, drawn on one page, each under its title: a page `newPage()` gives, or, of a block that is alone on
 * its page, the one its drawer drew it on to place it (`drawnAlone`, by the contract at the top of drawers.mjs), if it did. `{ sheet, drawn, seen }`, the page,
 * what the drawer of each block drawn gives (`draw`, by the contract at the top of drawers.mjs) with its `room`, the box it takes with its title, and all their arrows pass over that whoever draws has been told of.
 */
function drawnTogether(page, placed, given, newPage) {
  const sheet = (page.length === 1 ? placed[0].drawnAlone : undefined) ?? newPage();
  const drawn = page.map((block, index) => ({ block, own: placed[index], asked: given[index] })).filter(({ own }) => own !== undefined).map(({ block, own, asked }) => {
    const titles = block.titleRoom > 0 ? [writeTitle(sheet, block, own, asked)] : [];
    return { ...block.drawer.draw(own, sheet), room: bounds([own.box, ...titles]) };
  });
  return { sheet, drawn, seen: drawn.flatMap(({ seen }) => seen) };
}

/** What the page refuses of the blocks `placed` because one stands over another, as `clashesOf` (refusals.mjs) gives it. */
function clashesAmong(page, placed, given, newPage) {
  const { sheet, seen } = drawnTogether(page, placed, given, newPage);
  return sheet.clashes(seen);
}

/**
 * The page of the text `read` (as `readHoloText` gives it, with no problem), drawn on pages `newPage()` gives, for the
 * SVG at `svgPath`, by the contract of draw.mjs: from `before`, the lines of the positions of the drawing before as the
 * command read them (`{ lines, problems }`, undefined at a first drawing), whose problems `refuseBefore` refuses, and
 * with `given`, `{ moves, bends }` as the command line gives them. `{ drawing, positions, saying }`: the drawing,
 * measured once on the whole page (a Refusal is thrown when it fails a measure), the lines of the positions to save,
 * block after block, the legend of a page of more first, those of a block with a title after the line of its place, and the lines to say, block after block;
 * and `isChanged`, whether any of them says that a thing or a block does not stand as the drawing before had it: what the drawers say of the arrows is said each time.
 */
export function drawPage(read, { newPage, before, refuseBefore, given, svgPath }) {
  const asWritten = pageOf(read);
  const asSaved = before === undefined ? undefined : positionsBefore(asWritten, before, refuseBefore);
  const { page, saved, drawnAs } = asWritten.length > 1 ? withLegendApart(asWritten, asSaved) : { page: asWritten, saved: asSaved, drawnAs: new Map() };
  const ofBlocks = givenToBlocks({ page, drawnAs }, given);
  const blocks = placedBlocks(page, saved, ofBlocks, { newPage, clashesAmong: (placed, asked) => clashesAmong(page, placed, asked, newPage) });
  const { sheet, drawn, seen } = drawnTogether(page, blocks.map(({ placed }) => placed), ofBlocks, newPage);
  const roomsOf = (isOne) => drawn.filter((_, index) => isOne(page[index])).map(({ room }) => room);
  sheet.blockRules(roomsOf(({ isLegend }) => !isLegend), roomsOf(({ isLegend }) => isLegend));
  const said = drawn.map(({ positions, saying, sayingOfArrows = [] }, index) => {
    const { title, said } = page[index];
    const { placed: { box: { x, y, width, height } }, isMoved } = blocks[index];
    const moved = isMoved ? [`moved: ${said}, in a provisional place so the blocks before it have room`] : [];
    const lines = title === undefined ? positions : [{ x, y, width, height }, ...positions].map((line) => ({ block: title, ...line }));
    return { positions: lines, changes: [...moved, ...saying], sayingOfArrows };
  });
  return {
    drawing: sheet.drawingFor(svgPath, seen),
    positions: said.flatMap(({ positions }) => positions),
    saying: said.flatMap(({ changes, sayingOfArrows }) => [...changes, ...sayingOfArrows]),
    isChanged: said.some(({ changes }) => changes.length > 0),
  };
}
