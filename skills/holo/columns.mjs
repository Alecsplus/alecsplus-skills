// How the drawers of things that stand in columns (sequence.mjs, timeline.mjs) place them, by the contract at the top of
// drawers.mjs, and the lines of the positions the columns save.
//
// The columns stand side by side, left to right in the order of the text, each hanging on its anchor: the line across
// where what it draws meets its neighbours (a lifeline, the dot of a moment). The first time they stand where the text
// alone puts them. Drawn again, each stands where the drawing before put it, and one new in the text beside its
// neighbour, as far from it as a first drawing puts them, on the row its kind says, said provisional; then, where a
// column is new or the words of a column or between two grew since, the neighbours that now stand nearer than they need
// move away, as far as needed, and the drawing says which grew (`wider:`), and which moved for a reason no `wider:` says
// (`moved:`, provisional too); then each --move of the command puts a column where it says, and no line says that one provisional.
//
// A kind of columns, one for each drawer of columns (PARTICIPANTS in sequence.mjs, MOMENTS in timeline.mjs), is an object
// that says what is its own:
//   column           what a column is, in a refusal: 'participant', 'moment'
//   unbent           why a --bend is refused, in a refusal
//   kinds            the kinds of the lines of its columns, and `saves`, what it saves, said of a line of another kind
//   columnsOf(read)  the columns of what its reader gives, left to right, each `{ name, kind, width, height, anchor }` and
//                    what the drawer draws of it: `width` and `height` the box it takes, `anchor` how far its anchor
//                    stands from the left of the box; and `asks` where the words between its anchor and the next one
//                    ask the two to stand apart, which its line saves with its box, so the drawing after knows whether
//                    they grew
//   naturalLefts(read, columns)
//                    where the left of each column stands across when the text alone puts them, in coordinates of its own
//   leftIn(column, box)
//                    where the left of `column` stands across now that it is as wide as the text asks, when the drawing
//                    before put it in `box`
//   rowOfNew({ columns, rows, index, highest })
//                    the row (`y`) the new column `columns[index]` stands on, given `rows`, the row of each column that has
//                    one (the ones saved, the new ones before it already placed; none for the others), and `highest`, the
//                    top row of the ones saved
//   roomOf(read, { columns, gaps, natural })
//                    how near its columns may stand now, `{ least, fixed, said, leastSaid }`, from `columns`, as `columnsOf` gives
//                    them each with `saved`, the box the drawing before put it in (none for a new one), `x` and `y`, where it
//                    stands before any moves away, and `put`, `{ x, y }`, where the --move of the command puts it after (none
//                    with no --move of it);
//                    `gaps`, how far apart the anchors of each two neighbours stand as the drawing before put them, and
//                    `natural`, as the text alone puts them:
//                    `least` how far apart the anchors of each two neighbours stand at least, `fixed` whether each column
//                    keeps its place when its neighbour on the right stands too near (else it moves away to the left),
//                    `said` the lines that say what grew, and `leastSaid`, when they do not tell all that `least` asks,
//                    `least` as they alone tell it: a column that moves for the rest is said moved
//   layOut(read, columns)
//                    what the drawer draws of the columns placed, each with `x` and `y`, the top left corner of its box,
//                    and `placed` (`placedBy`), with `box`, the box all of it takes; a column in a fence also with
//                    `fenceLeft` and `fenceRight`, how far the fence goes on the two sides of its box, which its line saves
// A new drawer of columns gives these and draws what `layOut` gave; nothing here changes.

import { ORIGIN } from './layout.mjs';
import { Refusal, moveSaid, quoted } from './refusals.mjs';

const ALONE = { x: ORIGIN, y: ORIGIN };
const NOT_SHIFTED = { x: 0, y: 0 };
const BOX_KEYS = ['x', 'y', 'width', 'height'];
/** What the line of a column saves besides its box, when the column has it. */
const REMEMBERED_KEYS = ['asks', 'fenceLeft', 'fenceRight'];
/**
 * How much two distances may differ and be the same: the distances between columns drawn again are taken from the places
 * saved, with the error of the sums that put them there.
 */
export const SAME = 1e-6;

/** What a refusal says to fix a column's place: the --move that put it, the --move of its block, the saved place unless the command spoils it. */
function placedBy(name, { moves, movedBy, isAnyGiven, saved }) {
  const lastMove = moves.findLast((move) => move.name === name);
  return lastMove !== undefined ? moveSaid(lastMove) : movedBy ?? (saved && !isAnyGiven ? `the position of ${name} (--move ${quoted(name)} <x> <y>)` : undefined);
}

/** Where the `moves` of the command put the column `name`, `{ x, y }`: the last of its own; undefined with none. */
const placeGiven = (name, moves) => moves.filter((move) => move.name === name).map(({ x, y }) => ({ x, y })).at(-1);

/** Throws the Refusal of what columns do not take from the command: a bend and a size for a column. */
function assertGivenTaken({ column, unbent }, { moves, bends }) {
  const sized = moves.find(({ size }) => size.length > 0);
  if (bends.length > 0) throw new Refusal(`draw.mjs did not bend anything: ${unbent}`);
  if (sized !== undefined) throw new Refusal(`draw.mjs did not move anything: "${sized.name}" is a ${column}: it takes x and y`);
}

/** Whether `column`, as `roomOf` is given it, is new in the text: the drawing before saved no box for it. */
export const isNew = ({ saved }) => saved === undefined;

/** How far apart each two neighbours of `values` stand. */
const gapsBetween = (values) => values.slice(1).map((value, index) => value - values[index]);

/** The anchors across of `columns` whose lefts are `lefts` (undefined where none is known). */
const anchorsOf = (lefts, columns) => lefts.map((left, index) => (left === undefined ? undefined : left + columns[index].anchor));

/** `known` (undefined where a value is not) with each one not known as far `steps` from the one before it, the first ones from the one after. */
function filled(known, steps) {
  const forward = known.reduce((values, value, index) => [...values, value ?? (values[index - 1] === undefined ? undefined : values[index - 1] + steps[index - 1])], []);
  return forward.reduceRight((values, value, index) => [value ?? values[0] - steps[index], ...values], []);
}

/**
 * How far each column moves across so each two neighbours, `gaps` apart, stand `least` apart at least: of two that stand
 * nearer, the left one moves left unless it is `fixed`, else the right one moves right, each pushing the ones beyond it.
 */
export function spread(gaps, least, fixed) {
  const slack = gaps.map((gap, index) => gap - least[index]);
  const leftward = fixed.reduceRight((shifts, stays, index) => [index === gaps.length || stays ? 0 : Math.min(0, shifts[0] + slack[index]), ...shifts], []);
  return leftward.reduce((shifts, shift, index) => [...shifts, index === 0 ? shift : Math.max(shift, shifts[index - 1] - slack[index - 1])], []);
}

/** The columns where the text alone puts them, the box of what they draw with its top left corner at `corner`. */
function standFirst(columnsKind, read, columns, corner) {
  const lefts = columnsKind.naturalLefts(read, columns);
  const local = columns.map((column, index) => ({ ...column, x: lefts[index], y: 0, saved: undefined }));
  const { box } = columnsKind.layOut(read, local);
  return local.map((column) => ({ ...column, x: column.x + corner.x - box.x, y: column.y + corner.y - box.y }));
}

/**
 * The lines that say provisional, as `what` they are ('new', 'moved'), the `columns` that `are` so, given each with its index: beside the
 * one before it, the first beside the one after. Nothing of a column a --move puts (`put`): the command gives its place.
 */
const provisionalSaid = (what, columns, are) => columns.flatMap((column, index) => (are(column, index) && column.put === undefined
  ? [`${what}: ${column.name}, in a provisional place beside ${(columns[index - 1] ?? columns[index + 1]).name}`] : []));

/**
 * The columns where the drawing before put them (`saved`, the boxes by name, already shifted), each new one beside its neighbour on the row its kind says, then moved apart where they grew: `{ columns, said }`.
 * `moves` are the ones the command gives, applied after: here they only tell where it puts a column (`put`).
 */
function standAgain(columnsKind, read, columns, saved, moves) {
  const boxes = columns.map(({ name }) => saved.get(name));
  const lefts = boxes.map((box, index) => box && columnsKind.leftIn(columns[index], box));
  const natural = gapsBetween(anchorsOf(columnsKind.naturalLefts(read, columns), columns));
  const anchors = filled(anchorsOf(lefts, columns), natural);
  const highest = Math.min(...boxes.flatMap((box) => (box === undefined ? [] : [box.y])));
  const rows = boxes.map((box) => box?.y);
  rows.forEach((row, index) => { rows[index] = row ?? columnsKind.rowOfNew({ columns, rows, index, highest }); });
  const gaps = gapsBetween(anchors);
  const standing = columns.map((column, index) => ({
    ...column, saved: boxes[index], x: lefts[index] ?? anchors[index] - column.anchor, y: rows[index], put: placeGiven(column.name, moves),
  }));
  const { least, fixed, said, leastSaid = least } = columnsKind.roomOf(read, { columns: standing, gaps, natural });
  const shifts = spread(gaps, least, fixed);
  const shiftsSaid = spread(gaps, leastSaid, fixed);
  const movedUnsaid = (index) => [0, shiftsSaid[index]].every((shift) => Math.abs(shifts[index] - shift) > SAME);
  const moved = provisionalSaid('moved', standing, (column, index) => !isNew(column) && movedUnsaid(index));
  const news = provisionalSaid('new', standing, isNew);
  return { columns: standing.map((column, index) => ({ ...column, x: column.x + shifts[index] })), said: [...said, ...moved, ...news] };
}

/** The boxes `boxes` (by name) of a block that stands `by`, `{ x, y }`, further across and down on the page than they put it. */
const shifted = (boxes, by) => new Map([...boxes].map(([name, box]) => [name, { ...box, x: box.x + by.x, y: box.y + by.y }]));

/**
 * The block `read` placed on the page by `columnsKind`, the kind of columns of its drawer, by the contract at the top of drawers.mjs:
 * the columns where the drawing before (`before`, as `readColumnLines` gives it) put them as far `shift` as the page asks,
 * the new ones beside their neighbour, moved apart where they grew; else, with no column saved, as the text puts them with
 * the top left corner of the block where the page saw it (`stood`) or at `at`; then moved by each of the `moves` of the
 * command, in order. What `layOut` gives, with `beneathTitle`, the corner of its box with no label, and `said`.
 */
export function placeColumns(columnsKind, read, { before, stood, shift = NOT_SHIFTED, at = ALONE, given: { moves = [], bends = [] } = {}, movedBy, isGivenElsewhere = false }) {
  assertGivenTaken(columnsKind, { moves, bends });
  const columns = columnsKind.columnsOf(read);
  const saved = before === undefined ? undefined : shifted(before, shift);
  const again = saved !== undefined && columns.some(({ name }) => saved.has(name));
  const corner = stood === undefined ? at : { x: stood.x + shift.x, y: stood.y + shift.y };
  const start = again ? standAgain(columnsKind, read, columns, saved, moves) : { columns: standFirst(columnsKind, read, columns, corner), said: [] };
  const isAnyGiven = isGivenElsewhere || movedBy !== undefined || moves.length > 0;
  const placed = moves.reduce((laid, { name, x, y }) => laid.map((column) => (column.name === name ? { ...column, x, y } : column)), start.columns)
    .map((column) => ({ ...column, placed: placedBy(column.name, { moves, movedBy, isAnyGiven, saved: column.saved }) }));
  const laid = columnsKind.layOut(read, placed);
  return { ...laid, beneathTitle: { x: laid.box.x, y: laid.box.y, labels: [] }, said: start.said };
}

/** What `column` remembers besides its box: those of `REMEMBERED_KEYS` it has. */
const remembered = (column) => Object.fromEntries(REMEMBERED_KEYS.filter((key) => column[key] !== undefined).map((key) => [key, column[key]]));

/** The lines of the positions of the columns placed, one each, in the form `readColumnLines` reads. */
export const columnLines = (columns) => columns.map((column) => {
  const { name, kind, x, y, width, height } = column;
  return { name, kind, x, y, width, height, ...remembered(column) };
});

/**
 * The positions saved by `columnLines`, in `lines` (each line of JSON already read, as the command gives them), each name
 * called as `named` calls it now: `{ positions, problems }`. `positions` is a Map from name to `{ kind, x, y, width, height }`
 * and those of `REMEMBERED_KEYS` the line has,
 * undefined when a line does not read; `problems` says which do not, `{ index, problem }` by their index in `lines`: one
 * whose kind is none of the `kinds` of the columns says `saves`, what they save.
 */
export function readColumnLines(lines, named = (name) => name, { kinds, saves }) {
  const needs = [
    [(line) => kinds.includes(line?.kind) && typeof line.name === 'string' && line.name !== '', saves],
    [(line) => BOX_KEYS.every((key) => Number.isFinite(line[key])), 'it needs "x", "y", "width" and "height" as numbers'],
    ...REMEMBERED_KEYS.map((key) => [(line) => line[key] === undefined || Number.isFinite(line[key]), `its "${key}" is a number`]),
  ];
  const problems = lines.map((line, index) => ({ index, problem: needs.find(([holds]) => !holds(line))?.[1] })).filter(({ problem }) => problem !== undefined);
  const positions = problems.length === 0
    ? new Map(lines.map((line) => { const { name, kind, x, y, width, height } = line; return [named(name), { kind, x, y, width, height, ...remembered(line) }]; }))
    : undefined;
  return { positions, problems };
}
