#!/usr/bin/env node
// Draws a holo text: `node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]...
// [--bend <from> <to> [<label>] [<x>,<y> ...]]...` reads the text (holo-text.mjs) and places what it says: the first time as
// layout.mjs lays it out, each arrow that passes over a thing, or then over the label of another or the name of a fence,
// turned around it when a detour clears it (detours.mjs), its bends kept as those of --bend; then where the drawing before put each thing, read back from its SVG (positions.mjs,
// place-again.mjs), with what is new beside what ties it; `--move` moves one thing by its name, `--bend` makes an arrow
// pass through points (none: takes them away), each as often as given, in order, the last of one thing or arrow winning, and the bends stay in later drawings (bends.mjs). Then it draws its
// arrows (arrow-ends.mjs) on a page of holo.mjs and
// writes beside the text `<name>.svg` carrying the positions, `<name>.png` for Claude to look at unless `--no-png`,
// and `<name>.excalidraw` with `--excalidraw`; it says by name each thing made wider or taller for its words and
// standing where it stood, each thing whose words took more room and that had to stand elsewhere, each new thing, but
// nothing of a thing moved by hand, each bend kept from the drawing before that no arrow of the text takes now
// (`dropped bends:`), each arrow that passes over a thing it does not join, over a label, its own too, or over the name of
// a fence, any arrow, also one that joins the fence or goes into it, each label over another label, over a thing, across
// the border of a fence or over the name of a fence, and the sentence and its sources.
// A text holo does not read, a drawing that fails a measure, or an SVG beside the text that does not carry readable
// positions is refused with every problem listed; nothing is written. An arrow passing over a thing is a measure a first
// drawing does not fail, since Claude looks at it whole and retouches it: a drawing made again fails it only anew, and
// only when a hand brings it (a --move or a --bend given): what the same drawing made with no hand has too, whether
// the text brings it (a thing, a line, a word, an arrow) or placing things again puts it, passes, said.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { holo, spokenSentence } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { arrowPaths } from './arrow-ends.mjs';
import { bendArrows, nameOfArrow, withBends } from './bends.mjs';
import { isLaunchedAsCommand } from './command.mjs';
import { detoured } from './detours.mjs';
import { footprint, placeThings } from './layout.mjs';
import { moveThing, placeAgain } from './place-again.mjs';
import { positionsMarkup, readPositions } from './positions.mjs';
import { Refusal, assertNoProblems, sameCrossing } from './refusals.mjs';
import { renderSvg, writePng } from './render.mjs';

const CARD_COLOR = '#2b3340';
const FENCE_COLOR = '#1f4e8c';

const figureAt = (thing, box) => {
  const [dx, dy] = footprint(thing).at;
  return [box.x + dx, box.y + dy];
};

// What a thing tells the page of itself: its name, its fence in the text, and where its place is fixed (`placed`).
const named = ({ name, parent }, placed) => ({ name, fence: parent, placed });

// How each kind of thing is drawn on the page in its box, telling the page which thing of the text it is.
const DRAWERS = {
  fence: (page, thing, box, placed) => page.fence(box.x, box.y, box.width, box.height, thing.text, { color: thing.style.fill ?? FENCE_COLOR, thing: named(thing, placed) }),
  card: (page, thing, box, placed) => page.card(box.x, box.y, box.width, thing.text, {
    color: thing.style.fill ?? CARD_COLOR, corner: thing.corner, opacity: thing.style.opacity, thing: named(thing, placed),
  }),
  slot: (page, thing, box, placed) => page.slot(box.x, box.y, box.width, box.height, thing.text, { thing: named(thing, placed) }),
  text: (page, thing, box, placed) => page.text(box.x, box.y, thing.text, {
    size: thing.style.fontSize, color: thing.style.color, opacity: thing.style.opacity, thing: named(thing, placed),
  }),
  person: (page, thing, box, placed) => page.person(...figureAt(thing, box), thing.text, { color: thing.style.fill, thing: named(thing, placed) }),
  claude: (page, thing, box, placed) => page.claude(...figureAt(thing, box), thing.text, { thing: named(thing, placed) }),
};

/**
 * The page of a holo text read by `readHoloText` (its arrows with their `bends`, if any), drawn where `placeThings` puts each thing; `writtenIn` names the text
 * for refusals; `placedIn` gives, by the name of a thing, where its place is fixed when that is not the text
 * (a --move, a position of the SVG), or undefined when the text places it; `bentIn` gives the same for the bends of an arrow
 * of the text (a --bend), when it has any.
 */
export function drawText({ says, sources, things, arrows }, { boxes, legends }, writtenIn, placedIn = () => undefined, bentIn = () => undefined) {
  const page = holo({ says, sources, writtenIn });
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  for (const thing of [...drawn.filter(({ kind }) => kind === 'fence'), ...drawn.filter(({ kind }) => kind !== 'fence')]) {
    DRAWERS[thing.kind](page, thing, boxes.get(thing.name), placedIn(thing.name));
  }
  for (const { x, y, items } of legends) page.legend(x, y, items.map(({ text, style: { fill } }) => ({ sample: 'card', color: fill ?? CARD_COLOR, text })));
  page.arrows(arrowPaths(arrows, things, boxes).map((path, index) => {
    const { from, to, dotted, label, color } = arrows[index];
    return { from: path[0], to: path.at(-1), dotted, color, label, bends: path.slice(1, -1), joins: { from, to, label, placed: bentIn(arrows[index], arrows) } };
  }));
  return page;
}

const sameBox = (one, other) => one !== undefined && ['x', 'y', 'width', 'height'].every((side) => one[side] === other[side]);
// The names of the things the boxes `to` (a Map by name) put where the boxes `from` do not.
const placedBetween = (from, to) => new Set([...to].filter(([name, box]) => !sameBox(from.get(name), box)).map(([name]) => name));

/** The first drawing of `text` before anything is moved: where layout.mjs lays each thing out. */
const firstPlaces = (text) => ({ places: placeThings(text), kept: [], news: [], stayed: [], moved: [] });

/**
 * The arrows of `text` of a first drawing, each one that passes over a thing it does not join turned around it (detours.mjs) where
 * the things stand in `places`, but for those any `--bend` bent (`bentNow`), which the hand places.
 */
const detouredIn = (text, places, bentNow) => detoured(text.arrows, places.boxes, (arrows) => drawText({ ...text, arrows }, places).crossings(), bentNow);

/**
 * Where each thing stands: as laid out the first time (`firstPlaces`), else where the drawing before (`before`, as `readPositions` gives it) puts it; then moved.
 * `moves` are the `--move` of this drawing, applied in order; `bentNow` is the arrows of `text` that any `--bend` bent in it.
 * `text` is the text as placed: a first drawing turns its arrows around what they pass over once the things stand where they stand moved.
 * `said` is what placing them again has to say, as `placeAgain` gives it: nothing of the thing moved by name, whose place is given.
 * `placedIn` and `bentIn`, for `drawText`, say where a refusal fixes a thing and the bends of an arrow, by who placed it (`fixedIn`).
 */
function placesFor(text, before, moves, bentNow) {
  const { places: again, kept, ...said } = before === undefined ? firstPlaces(text) : placeAgain(text, before);
  const { places, byHand } = moves.reduce((placed, move) => {
    const next = moveThing(placed.places, text.things, move);
    return { places: next, byHand: [...placed.byHand, [move, [...placedBetween(placed.places.boxes, next.boxes)]]] };
  }, { places: again, byHand: [] });
  const arrows = before === undefined ? detouredIn(text, places, bentNow) : text.arrows;
  const unmoved = (things) => things.filter(({ name }) => !moves.some((move) => move.name === name));
  const placers = {
    thing: placersOf(['layout', [...places.boxes.keys()]], ['svg', kept], ...byHand),
    bend: placersOf(['layout', arrows], ['svg', text.arrows.filter(({ bends }) => bends.length > 0)], ['hand', bentNow]),
    handed: byHand.some(([, names]) => names.length > 0) || bentNow.length > 0,
  };
  return {
    text: { ...text, arrows },
    places,
    said: Object.fromEntries(Object.entries(said).map(([list, things]) => [list, unmoved(things)])),
    ...fixedIn(placers),
  };
}

// Who placed each one: every one is `layout`'s (laid out now: the text's) until a later `[who, ones]` says it was placed by another,
// the last to say winning; a thing a hand placed has for who the `--move` that placed it.
const placersOf = (...lists) => new Map(lists.flatMap(([who, ones]) => ones.map((one) => [one, who])));

const moveGiven = ({ name, x, y, size }) => `--move ${[name, x, y, ...size].join(' ')}`;
const bendsOf = (arrow, arrows) => {
  const { from, to, label } = nameOfArrow(arrow, arrows);
  return `the bends of the arrow (--bend ${[from, to, label, '<x>,<y> ...'].filter((word) => word !== undefined).join(' ')})`;
};

// What a refusal says to fix, by who placed a thing (`placedIn`) or the bends of an arrow (`bentIn`): `hand`, what the hand gave (the
// --move that placed the thing, the --bend of the arrow); `svg`, the --move that would put the thing elsewhere, or the --bend that would bend the arrow again, but only when
// no hand of this drawing placed anything, since what a drawing before kept passed, and the hand is what spoils it; `layout`: nothing,
// the text places it.
function fixedIn({ thing, bend, handed }) {
  const say = (says, who, ...args) => (who === 'svg' && handed ? undefined : says[typeof who === 'string' ? who : 'hand']?.(...args));
  const thingSays = { hand: (name) => moveGiven(thing.get(name)), svg: (name) => `the position of ${name} (--move ${name} <x> <y>)` };
  const bendSays = { hand: bendsOf, svg: bendsOf };
  return {
    placedIn: (name) => say(thingSays, thing.get(name), name),
    bentIn: (arrow, arrows) => say(bendSays, bend.get(arrow), arrow, arrows),
  };
}

const provisional = (where) => `in a provisional place ${where}`;
// A label by its words and the arrow it belongs to: two arrows can have the same words.
const labelSaid = ({ from, to, label }) => `label "${label}" of ${from} → ${to}`;

// What an arrow or its label passes over, by the one key of a crossing that names it: a thing by its name, the border of
// a fence, a label by its words and its arrow, the name of a fence by its fence.
const OVER_SAID = {
  over: (name) => name,
  border: (fence) => `the border of ${fence}`,
  overLabel: labelSaid,
  overFenceName: ({ fence }) => `the name of ${fence}`,
};
const overSaid = (over) => {
  const [[key, named]] = Object.entries(over);
  return OVER_SAID[key](named);
};

/** The line the command says for what an arrow or its label passes over, as `crossingsOf` (refusals.mjs) gives it. */
export const crossingSaid = ({ from, to, label, ...over }) => `crosses: ${label === undefined ? `arrow ${from} → ${to}` : labelSaid({ from, to, label })} over ${overSaid(over)}`;
// What the command says of each thing placed again, as lines, by the list `placeAgain` gives it in, in this order;
// then of each arrow passing over a thing, a label or the name of a fence, and each label over a label, a thing, the
// border of a fence or the name of a fence, by `crossingsOf` (refusals.mjs).
const SAYS = {
  stayed: ({ name, was, size }) => [
    ...(size.width > was.width ? [`wider: ${name}, ${size.width} px so its words fit`] : []),
    ...(size.height > was.height ? [`taller: ${name}, ${size.height} px so its words fit`] : []),
  ],
  moved: ({ name, where }) => [`moved: ${name}, ${provisional(where)}`],
  news: ({ name, where }) => [`new: ${name}, ${provisional(where)}`],
  dropped: ({ from, to, label }) => [`dropped bends: arrow ${from} → ${to}${label === undefined ? '' : ` labelled "${label}"`}`],
  crosses: (crossing) => [crossingSaid(crossing)],
};

/**
 * What the arrows of `text` pass over in the drawing of it with no hand of this launch (no --move, no --bend): where placing
 * things again puts each thing, the bends as the SVG before kept them. It is the measure of what the hands have broken.
 */
function crossingsWithoutHands(read, before, writtenIn) {
  const { text, places } = placesFor(read, before, [], []);
  return drawText(text, places, writtenIn).crossings();
}

/**
 * The drawing of `page` for `path`, checked, and what its arrows pass over (`crossings`). Claude looks at a first drawing
 * (no `before`) whole, so all it passes over stands, said; a drawing made again from `before` (as `readPositions` gives it)
 * keeps what that one passed over, says what passes over anew when the drawing with no hand of this launch has it too
 * (`unhanded`, as `crossingsWithoutHands` gives it), and refuses the rest, which a hand brings there now.
 * `crossings` is what `page` passes over, measured once by the caller.
 */
function checkedDrawing(page, path, before, crossings, unhanded) {
  const seen = before === undefined ? crossings : [...before.crossings, ...crossings.filter((crossing) => unhanded.some(sameCrossing(crossing)))];
  return { drawing: page.drawingFor(path, seen), crossings };
}

/**
 * What draw.mjs writes for the holo text `read` by `readHoloText` at `svgPath`, `writtenIn` naming it for refusals: placed the
 * first time with no `before`, else again from the positions `before` (as `readPositions` gives them), then moved by each of `moves`
 * and bent by each of `bends` as the command line gives them, in order; checked, so a Refusal is thrown when it fails a measure.
 * `{ text, places, said, dropped, drawing, crossings }`: the text with the bends of its arrows, where each thing stands, what placing
 * them again has to say, the bends kept in `before` that no arrow of the text took, the drawing and what its arrows pass over.
 */
export function drawingOf(read, before, { moves = [], bends = [] }, svgPath, writtenIn) {
  const { arrows: kept, dropped } = withBends(read.arrows, before?.arrows ?? []);
  const { arrows, bentNow } = bendArrows(kept, bends);
  const { text, places, said, placedIn, bentIn } = placesFor({ ...read, arrows }, before, moves, bentNow);
  const page = drawText(text, places, writtenIn, placedIn, bentIn);
  const handed = moves.length > 0 || bends.length > 0;
  const crossings = page.crossings();
  // Only a drawing made again compares with the one with no hand: a first drawing says all it passes over.
  const unhanded = before !== undefined && handed ? crossingsWithoutHands({ ...read, arrows: kept }, before, writtenIn) : crossings;
  return { text, places, said, dropped, ...checkedDrawing(page, svgPath, before, crossings, unhanded) };
}

function draw({ textPath, png, excalidraw, moves, bends }) {
  const base = textPath.slice(0, -'.holo.md'.length);
  const svgPath = `${base}.svg`;
  const writtenIn = `the text ${textPath}`;
  const read = readHoloText(readFileSync(textPath, 'utf8'));
  assertNoProblems(svgPath, writtenIn, read.problems);
  const before = existsSync(svgPath) ? readPositions(readFileSync(svgPath, 'utf8'), svgPath) : undefined;
  const { text, places, said, dropped, drawing, crossings } = drawingOf(read, before, { moves, bends }, svgPath, writtenIn);
  const rendered = renderSvg(drawing, { metadata: positionsMarkup(places, text.things, text.arrows, crossings) });
  writeFileSync(svgPath, rendered.svg);
  console.log(svgPath);
  if (png) writePng(rendered, `${base}.png`);
  if (excalidraw) {
    writeFileSync(`${base}.excalidraw`, JSON.stringify(drawing, null, 2));
    console.log(`${base}.excalidraw`);
  }
  const saying = { ...said, dropped, crosses: crossings };
  Object.entries(SAYS).forEach(([list, say]) => saying[list].flatMap(say).forEach((line) => console.log(line)));
  process.stdout.write(spokenSentence(text));
}

const USAGE = 'usage: node draw.mjs <name>.holo.md [--no-png] [--excalidraw] [--move <name> <x> <y> [<width> [<height>]]]... [--bend <from> <to> [<label>] [<x>,<y> ...]]... (--move and --bend can be repeated)';
const FLAGS = ['--no-png', '--excalidraw'];
const POINT = /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/;

/** What `--move` takes, `{ name, x, y, size }`, or null when its words are not a move. */
function moveOf([name, ...numbers]) {
  const [x, y, ...size] = numbers.map(Number);
  return name !== undefined && numbers.length >= 2 && numbers.length <= 4 && [x, y, ...size].every(Number.isFinite) ? { name, x, y, size } : null;
}

/** What `--bend` takes, `{ from, to, label, points }`, or null when its words are not a bend: the label is the word before the points that is not one. */
function bendOf([from, to, ...rest]) {
  const labelled = rest.length > 0 && !POINT.test(rest[0]);
  const [label, points] = labelled ? [rest[0], rest.slice(1)] : [undefined, rest];
  return from !== undefined && to !== undefined && points.every((point) => POINT.test(point))
    ? { from, to, label, points: points.map((point) => point.split(',').map(Number)) } : null;
}

// The flags that take words after them, up to the next flag, and how each reads them.
const WORDED = { '--move': moveOf, '--bend': bendOf };

/** The words of the command line: the ones beside no flag, the flags that take none, and each flag that takes words with its words. */
function sorted(args) {
  const loose = [];
  const flags = [];
  const worded = [];
  let taking;
  for (const word of args) {
    if (Object.hasOwn(WORDED, word)) {
      taking = { flag: word, words: [] };
      worded.push(taking);
    } else if (word.startsWith('--')) {
      taking = undefined;
      flags.push(word);
    } else if (taking !== undefined) {
      taking.words.push(word);
    } else {
      loose.push(word);
    }
  }
  return { loose, flags, worded };
}

/** What the command line asks: the text, the outputs, the things to move and the arrows to bend, in the order given; or the problem that stops it. */
function commandOf(args) {
  const { loose, flags, worded } = sorted(args);
  const asked = (flag) => worded.filter((each) => each.flag === flag).map(({ words }) => WORDED[flag](words));
  const [moves, bends] = ['--move', '--bend'].map(asked);
  const [textPath] = loose;
  const formed = !moves.includes(null) && !bends.includes(null) && loose.length === 1 && textPath.endsWith('.holo.md') && flags.every((flag) => FLAGS.includes(flag));
  return {
    textPath,
    png: !flags.includes('--no-png'),
    excalidraw: flags.includes('--excalidraw'),
    moves,
    bends,
    problem: !formed ? USAGE : !existsSync(textPath) ? `file not found: ${textPath}` : undefined,
  };
}

function drawFromCommandLine(args) {
  const command = commandOf(args);
  if (command.problem === undefined) {
    draw(command);
  } else {
    process.stderr.write(`draw.mjs: ${command.problem}\n`);
    process.exitCode = 1;
  }
}

function reportRefusal(error) {
  if (error instanceof Refusal) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}

if (isLaunchedAsCommand(import.meta.url)) {
  try {
    drawFromCommandLine(process.argv.slice(2));
  } catch (error) {
    reportRefusal(error);
  }
}
