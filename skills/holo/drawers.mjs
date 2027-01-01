// The table of the drawers of a holo text: each type of block, by the first word of the block, has one entry, an object
// by the contract below that reads the block, places it and draws it. A new type is a new entry here and a file of its
// own, not a branch in holo-text.mjs, blocks.mjs or draw.mjs.
//
// Every drawer, one for each type of block, is an object of five functions, which blocks.mjs calls in this
// order to draw its block on the page of the text, with the other blocks, and of `reads`: what the drawer reads, by the
// name of each construct, as the form of a line that has it (an object of regular expressions). The proof of
// mermaid-proved.test.mjs asks each of them an example in mermaid-examples.mjs, so a construct no example proves is red.
//   read(written, named, described)
//                    reads the lines of its block, `{ line, text }` with the line in the file, and gives what the block
//                    says and its problems, each `line N: …` (problem-at.mjs) with the words as written:
//                    `{ ...diagram, problems, saying }`. The block is drawn only when there is none; `saying`, none when left
//                    out, is the lines the command says of the text when it draws it, each once for all its blocks.
//                    Each name of a thing is given as `named(name)` calls it on the page: itself with one block, `<title>.<name>` with more.
//                    `described` is the figures the text describes, a Map of their strokes by name (described-figures.mjs):
//                    a thing drawn by one has those strokes, the same object, as its `figure` in the `things` of the
//                    diagram, by which the text knows which of them its blocks use.
//   names(diagram)   the names, as `read` gave them, that a --move or a --bend of draw.mjs can say in the block.
//   readPositions(lines, named)
//                    reads the lines of the positions it saved in the drawing before (one object each, read by the
//                    command), each name they say called as `named` calls it now: `{ positions, problems }`. What the
//                    lines say is the drawer's alone: `problems` says which line does not read and why,
//                    `{ index, problem }` by its index in `lines`, and the command refuses them saying where it read
//                    them; `positions` is what `place` takes as `before`.
//   place(diagram, { before, stood, shift, at, anew, given, movedBy, cornerGiven, isGivenElsewhere, newPage })
//                    places what `read` gave, in the coordinates of the page: again from `before`, as far `shift`,
//                    `{ x, y }`, from where they put it as the page asks the block to stand, or, with no `before`, for the first
//                    time with its top left corner `at`, and nothing it draws left of `at.x` (a flowchart drawn by its text alone whose labels or bends stand left of `at.x` is carried right, by whole pixels, as far as they need: its things then start right of `at.x`; with something given by this launch, a thing or a bend or the whole block moved, it stays as the command says), its things said new when `anew` (a page drawn again that did
//                    not have the block: whoever looked at it has not seen them); what has nothing of `before` to stand on, as a block whose things all changed their names, stands from where the page saw the block (`stood`) as far `shift`; a drawer that saves no positions
//                    (xychart.mjs) stands again where the page saw the block (`stood`, the box the page saved, `{ x, y,
//                    width, height }`, none at a first drawing) as far `shift`; then by what this launch gives that
//                    names its things (`given`, `{ moves, bends }`: the --move and --bend of draw.mjs, in order; a --move the page took
//                    along with the block that makes room says in `asGiven` how the command gave it). `movedBy`,
//                    when the page has put the whole block where a --move of the block says, is that --move as a refusal
//                    says it to fix: nothing of the block was placed by the text or by a drawing before; and `cornerGiven`, `{ x, y }`,
//                    given with it and with `before`, is where it puts the top left corner of the things (`beneathTitle` below): `draw` says
//                    of each thing that stands elsewhere than where what `before` had, carried rigid with its corner there, has it. `isGivenElsewhere` says
//                    whether the launch gives something to another block of the page, which may spoil what the block
//                    kept as what is given to it does. It tries what it needs on pages of holo.mjs of its own, each a
//                    blank one `newPage()` gives, and gives what `draw` takes, with `box`, the box all it draws takes on
//                    the page, which the page saves: the next drawing measures against it how much the block grew; and
//                    `beneathTitle`, `{ x, y, labels }`, what the title of the block stands on: the top left corner of
//                    its things, and the boxes of the words it writes beside its arrows, which the title rises above
//                    only where it would stand over one; and, of a drawer whose fences have names that may take room
//                    (fence-names.mjs), `beforeRoom`, the block as `place` would give it before they did (undefined when none did), by
//                    which the page knows how far the blocks after it make room, also when the command asked it; and, of a
//                    drawer that draws the block to know where it stands, `drawnAlone`, the page of its own it drew it on as
//                    `draw` draws it on a blank one: of a block alone in the text it is the page of the text, drawn once.
//   draw(placed, page)
//                    draws what `place` gave on the page of the text `page`, or, to see what of a block stands over another before
//                    the page is made, on a blank one (on `drawnAlone` nothing: the block is there already), and gives `{ positions, saying, sayingOfArrows, seen }`:
//                    the lines of the positions for the next drawing in the form `readPositions` reads, which the
//                    command saves (none for a drawer with no positions), each an object with no key `block` and some
//                    key besides `x`, `y`, `width` and `height`: the page adds `block` to them, and saves the box of
//                    the block in a line of those keys alone; `saying`, the lines of text, ready, in the
//                    order draw.mjs says them, one line each, of what does not stand as the drawing before had it (`wider:`/`taller:`,
//                    `moved:`, `new:` in a flowchart): with one, the drawing is written also when the text did not change;
//                    `sayingOfArrows`, none when left out, the lines said after those at each launch, whether anything changed or not
//                    (`dropped bends:`, `crosses:` in a flowchart); and `seen`, what its arrows pass over that whoever
//                    draws has been told of, which the measure of the page lets stand (MEASURED: `drawingFor`).
//
// A drawer of a type whose title, in the frontmatter, Mermaid reads otherwise than those of the others (state.mjs) also has
// `problemInTitle(words)`, what is wrong with the words of a title there alone, undefined with nothing.
//
// A drawer of a type whose name, the title of the frontmatter, Mermaid does not always show (xychart.mjs, timeline.mjs) also has
// `unseenNameSaid(name, diagram)`, the line the command says of a block with that name that `read` gave as `diagram`, undefined when
// Mermaid shows it. It is asked only on a page of more blocks, where holo writes the name too.
//
// A drawer whose blocks can have a legend (flowchart.mjs) also has `legend`, by which a page of more blocks gathers the entries of
// them all in one (page-legend.mjs); for a drawer without it a block has none:
//   legend.entries(diagram)            the entries `read` found in the block, each `{ name, text, style, ... }`.
//   legend.saved(positions)            the legends the drawing before had in the block, `{ names, x, y, width }`, from what `readPositions` gave.
//   legend.holding(diagram, entries)   the same diagram with these entries, also of other blocks, and no other.

import { flowchartDrawer } from './flowchart.mjs';
import { sequenceDrawer } from './sequence.mjs';
import { stateDrawer } from './state.mjs';
import { timelineDrawer } from './timeline.mjs';
import { xychartDrawer } from './xychart.mjs';

const DRAWERS = {
  flowchart: flowchartDrawer,
  'xychart-beta': xychartDrawer,
  xychart: xychartDrawer,
  sequenceDiagram: sequenceDrawer,
  timeline: timelineDrawer,
  'stateDiagram-v2': stateDrawer,
  stateDiagram: stateDrawer,
};

/** The types of block holo draws, as a reader says them. */
export const drawnTypes = Object.keys(DRAWERS);

/** The drawer of a block of that `type`, or undefined when holo draws no block of it. */
export const drawerFor = (type) => (Object.hasOwn(DRAWERS, type) ? DRAWERS[type] : undefined);
