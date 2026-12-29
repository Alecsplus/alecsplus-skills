// Where each block of a page stands (blocks.mjs), one below the other in the order of the text.
// A block drawn before stands where its things stood, and moves away, down or to the side it stood on, as much as the
// blocks before it in the text grew over it since the drawing before, and further down when a thing of it would still stand
// over one of theirs, the legend of the page (page-legend.mjs) being the first of them: a block is measured by the box of all it holds, which does not grow when what grew in it stood
// already inside, as beside a person put far from the rest. A block the drawing before did not have stands
// below the lowest, each of its things said new; the legend of the page, when the page had none, above the highest.
// A `--move` that names a block by its title puts the block, its title with it, where it says and takes along all its
// things, its legend and the bends of its arrows; the rest of the page stays. It is judged as a block placed by the text
// is, from where the text alone would have put it, so a block put beside another stays beside it when it grows.

import assert from 'node:assert/strict';
import { ORIGIN } from './thing-room.mjs';
import { moveSaid } from './refusals.mjs';
import { overlaps } from './strokes.mjs';

const BLOCK_GAP = 80; // between a block and the one it stands below or beside: the line that parts two (page-words.mjs) has air on both sides
const NOTHING_GIVEN = { moves: [], bends: [] };

/** The box `box` a placed block takes on the page with the room of its title above it. */
const roomOf = (box, { titleRoom }) => ({ ...box, y: box.y - titleRoom, height: box.height + titleRoom });
/** A placed block as it stood before the names of its fences took room: itself, when its drawer says of none. */
const beforeRoomOf = (placed) => placed.beforeRoom ?? placed;

const bottomOf = ({ y, height }) => y + height;

// The ways a block moves away from a block before it in the text that grew over it, measured along that way: `lead` is the
// edge of a box facing that way, `trail` the one facing back, `step` the move of `by` along it.
const WAYS = {
  down: { lead: ({ y, height }) => y + height, trail: ({ y }) => y, step: (by) => ({ x: 0, y: by }) },
  right: { lead: ({ x, width }) => x + width, trail: ({ x }) => x, step: (by) => ({ x: by, y: 0 }) },
  left: { lead: ({ x }) => -x, trail: ({ x, width }) => -(x + width), step: (by) => ({ x: -by, y: 0 }) },
};
const displaced = (box, { x, y }) => ({ ...box, x: box.x + x, y: box.y + y });
const NOWHERE = { x: 0, y: 0 };
const goesSomewhere = ({ x, y }) => x !== 0 || y !== 0;
/** The move `by` by whole pixels, no nearer: the detours and the ends of the arrows round to the pixel, so what goes by whole pixels is drawn as it was. */
const byWholePixels = ({ x, y }) => ({ x: Math.sign(x) * Math.ceil(Math.abs(x)), y: Math.sign(y) * Math.ceil(Math.abs(y)) });
const sum = (moves) => ({ x: moves.reduce((total, { x }) => total + x, 0), y: moves.reduce((total, { y }) => total + y, 0) });

/** The way the box `room` stands from the box `other`, as drawn before: to the side of it when they share some height and no width, else below it. */
function wayFrom(room, other) {
  const alongside = room.y < other.y + other.height && other.y < room.y + room.height;
  const across = room.x < other.x + other.width && other.x < room.x + room.width;
  return alongside && !across ? (room.x >= other.x ? 'right' : 'left') : 'down';
}

/** How far the box `room` goes along `way` to clear every box of `others` it overlaps, with the gap between two blocks. */
function clearedAlong(room, others, way) {
  const { lead, trail, step } = WAYS[way];
  const by = Math.max(0, ...others.filter((other) => overlaps(other, room)).map((other) => lead(other) + BLOCK_GAP - trail(room)));
  return by === 0 ? 0 : by + clearedAlong(displaced(room, step(by)), others, way);
}

/** The boxes of the blocks put on the page so far, each `{ now, before }`: the one it takes, and the one it is compared with. */
class BoxesSoFar {
  boxes = [];

  /**
   * How far the box `now` of the next block moves, `{ x, y }`, to clear the boxes the blocks so far take as much more than its box `before`
   * cleared those they are compared with: each along the way `before` stood from its block.
   */
  pushOn({ now, before }) {
    const ways = this.boxes.map((other) => wayFrom(before, other.before));
    const along = (way) => {
      const among = (when) => this.boxes.filter((_, index) => ways[index] === way).map((other) => other[when]);
      return WAYS[way].step(Math.max(0, clearedAlong(now, among('now'), way) - clearedAlong(before, among('before'), way)));
    };
    return sum(Object.keys(WAYS).map(along));
  }

  /** The next block stands `by` further than its box `now`. */
  stand({ now, before }, by) {
    this.boxes.push({ now: displaced(now, by), before });
  }
}

/** Whether the command gives a block anything, in what is `given` to it: a thing of it moved, an arrow bent, the block put somewhere. */
const isGivenSomething = ({ moves, bends, block }) => moves.length + bends.length > 0 || block !== undefined;

/** What is given to a block, `{ moves, bends }`, `by`, `{ x, y }`, further than the command gives it, each move with how it was given (`asGiven`). */
const takenAlong = ({ moves, bends }, by) => ({
  moves: moves.map((move) => ({ ...move, x: move.x + by.x, y: move.y + by.y, asGiven: move })),
  bends: bends.map((bend) => ({ ...bend, points: bend.points.map(([x, y]) => [x + by.x, y + by.y]) })),
});

/**
 * Each block placed by its drawer from `before`, what the drawing before says of each block (as `positionsBefore` gives it; undefined at a
 * first drawing), before the names of the fences of one block push another: `{ index, placed, gone, standsBy }`, in the order they were
 * placed, `gone` how far the block stands from where the drawing before had it (nowhere for a new one, or one a --move names),
 * `standsBy(by)` the block placed as far `by`, `{ x, y }`, with all it holds, what the command places in it too.
 * First those the drawing before had, in the order of the text, where it put them, each as much further on
 * its way (`BoxesSoFar`) as it needs more now than it needed then to clear those before it in the text, as the text alone
 * places them: as much as they grew over it (a --move does not push a block: what it brings over another, the measure of
 * the page refuses; and what stood over another in the drawing before, the measure passed); then those it did not have,
 * each below the lowest, but for the legend of the page, above the highest. A block a `--move` names stands with the top left corner of its title and its things, where the
 * move says, whichever of these places it would have had.
 */
function standingBlocks(page, before, given, newPage) {
  const standing = [];
  const place = (index, { shift, at, cornerGiven, given: asked = given[index], ...options }, by = NOWHERE) => page[index].drawer.place(page[index].diagram, {
    ...options, shift: shift && sum([shift, by]), at: at && sum([at, by]), cornerGiven: cornerGiven && sum([cornerGiven, by]), given: goesSomewhere(by) ? takenAlong(asked, by) : { moves: asked.moves, bends: asked.bends },
    // A block placed as the text alone places it, without what the command gives it, is of a launch that gives something all the same.
    isGivenElsewhere: given.some((each, other) => isGivenSomething(each) && (other !== index || asked !== each)), stood: before?.[index]?.place, newPage,
  });
  // `room` is the box the blocks new to the page stand below.
  const stand = (index, options, { placed = place(index, options), gone = NOWHERE, room = roomOf(placed.box, page[index]) } = {}) => {
    standing.push({ index, placed, gone, room, standsBy: (by) => (goesSomewhere(by) ? place(index, options, by) : placed) });
  };
  // Where the --move of the block `index` puts the top left corner of its things, its title's room below that of its title.
  const cornerGivenTo = (index) => ({ x: given[index].block.x, y: given[index].block.y + page[index].titleRoom });
  // How much further from where the block `index` stands, `byText`, its --move puts it.
  const toward = (index, { beneathTitle }) => ({ x: cornerGivenTo(index).x - beneathTitle.x, y: cornerGivenTo(index).y - beneathTitle.y });
  const whole = (index) => (given[index].block === undefined ? {} : { movedBy: moveSaid(given[index].block) });
  const isKept = (index) => before?.[index] !== undefined;
  const soFar = new BoxesSoFar();
  page.forEach((block, index) => {
    if (isKept(index)) {
      const saved = before[index];
      const byText = place(index, { before: saved.positions, given: NOTHING_GIVEN });
      const now = roomOf(beforeRoomOf(byText).box, block);
      // With no box saved, as on a page of one block with no title, the block is taken as grown by nothing.
      const grown = { now, before: saved.place === undefined ? now : roomOf(saved.place, block) };
      const push = soFar.pushOn(grown);
      soFar.stand(grown, push);
      const [shift, gone, cornerGiven] = given[index].block === undefined ? [push, push] : [toward(index, byText), NOWHERE, cornerGivenTo(index)];
      const asByText = !isGivenSomething(given[index]) && !goesSomewhere(shift);
      stand(index, { before: saved.positions, shift, cornerGiven, ...whole(index) }, { placed: asByText ? byText : undefined, gone });
    }
  });
  // The legend of the page, new to it: above the highest block, or first. A --move of it leaves the blocks where they would stand without.
  const standAbove = (index) => {
    const { box } = place(index, { given: NOTHING_GIVEN });
    const y = standing.length === 0 ? ORIGIN : Math.min(...standing.map(({ room }) => room.y)) - BLOCK_GAP - box.height;
    stand(index, { at: { x: ORIGIN, y }, anew: before !== undefined }, { room: { ...box, y } });
  };
  page.forEach((block, index) => {
    if (!isKept(index) && block.isLegend) standAbove(index);
    else if (!isKept(index)) {
      const anew = before !== undefined;
      const lowest = Math.max(...standing.map(({ room }) => bottomOf(room) + BLOCK_GAP), ORIGIN);
      const at = { x: ORIGIN, y: lowest + block.titleRoom };
      const by = given[index].block === undefined ? NOWHERE : toward(index, place(index, { at, anew, given: NOTHING_GIVEN, ...whole(index) }));
      stand(index, { at: sum([at, by]), anew, ...whole(index) });
    }
  });
  return standing;
}

/**
 * The problems of the clashes the command brings, each as the page says it: those the blocks have with what it has `given`, before the names of the
 * fences take room, and not as the text alone places them. What the command places does not push a block: the page refuses it there.
 */
function clashesBrought(page, before, given, { newPage, clashesAmong }) {
  const problemsWith = (asked) => {
    const placed = page.map(() => undefined);
    standingBlocks(page, before, asked, newPage).forEach((standing) => { placed[standing.index] = beforeRoomOf(standing.placed); });
    return clashesAmong(placed, asked).map(({ problem }) => problem);
  };
  const ofText = problemsWith(page.map(() => NOTHING_GIVEN));
  return problemsWith(given).filter((problem) => !ofText.includes(problem));
}

/** How far down a block goes to clear the `clashes` it has with others, with the gap between two blocks: `title` is its own. */
function depthOf(clashes, title) {
  const depths = clashes.map(({ taken }) => {
    const [own, others] = [([each]) => each === title, ([each]) => each !== title].map((isOne) => [...taken].filter(isOne).flatMap(([, boxes]) => boxes));
    return Math.max(...others.map(bottomOf)) + BLOCK_GAP - Math.min(...own.map(({ y }) => y));
  });
  assert(depths.every((depth) => depth > 0), `the block "${title}" stands over another and clear of it: ${JSON.stringify(clashes)}`);
  return Math.max(0, ...depths);
}

/**
 * Each block of the `page` (as blocks.mjs makes it) placed by its drawer: `{ placed, isMoved }` in the order of the text, `placed` what the drawer gives and `isMoved` whether the block
 * stands elsewhere than the drawing before had it, or than the command put it or what it places in it. `before` is what the drawing before says of each block, undefined at a first
 * drawing; `given`, what the command gives each; `newPage()` gives a blank page; `clashesAmong(placed, given)`, what the page refuses of the blocks `placed` (by index, one not placed
 * yet undefined) because one stands over another, as `clashesOf` (refusals.mjs) gives it.
 * Each stands where `standingBlocks` puts it, but one that the names of the fences of the blocks placed before it, or its own, bring over one of them moves away as much as that room
 * asks, along its way (`BoxesSoFar`), then further down as long as a thing of it stands over a thing of theirs, but for what the command brought there (`clashesBrought`);
 * with all it holds, what the command places too, else it would stand over what came along.
 */
export function placedBlocks(page, before, given, { newPage, clashesAmong }) {
  const blocks = page.map(() => undefined);
  const soFar = new BoxesSoFar();
  const clashesOfBlock = (index, placed) => clashesAmong(blocks.map((block, other) => (other === index ? placed : block?.placed)), given)
    .filter(({ taken }) => taken.has(page[index].title));
  const cleared = (index, standsBy, by, higher) => {
    const placed = standsBy(by);
    // A block that stands still when asked to go down would be asked for ever.
    assert(higher === undefined || placed.box.y > higher.box.y, `the block "${page[index].title}" was asked to go down and did not`);
    const clashes = clashesOfBlock(index, placed);
    const brought = clashes.length === 0 ? [] : clashesBrought(page, before, given, { newPage, clashesAmong });
    const down = depthOf(clashes.filter(({ problem }) => !brought.includes(problem)), page[index].title);
    return down === 0 ? { placed, by } : cleared(index, standsBy, sum([by, byWholePixels({ x: 0, y: down })]), placed);
  };
  for (const { index, placed: standing, gone, standsBy } of standingBlocks(page, before, given, newPage)) {
    const boxes = { now: roomOf(standing.box, page[index]), before: roomOf(beforeRoomOf(standing).box, page[index]) };
    const { placed, by } = cleared(index, standsBy, byWholePixels(soFar.pushOn(boxes)));
    soFar.stand(boxes, by);
    const hadPlace = before?.[index] !== undefined || isGivenSomething(given[index]);
    blocks[index] = { placed, isMoved: goesSomewhere(gone) || (hadPlace && goesSomewhere(by)) };
  }
  return blocks;
}
