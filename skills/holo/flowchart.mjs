// The drawer of a flowchart block of a holo text: it reads the block and draws it.
//
// Every drawer, one for each type of block (drawers.mjs), does two things:
//   read(written)    reads the lines of its block, `{ line, text }` with the line in the file, and gives what the block
//                    says and its problems, each `line N: …` (problem-at.mjs): `{ ...diagram, problems }`. The block is
//                    drawn only when there is none.
//   draw(diagram, { newPage, before, refuseBefore, hands, svgPath })
//                    draws what `read` gave on pages of holo.mjs of its own, each a blank one `newPage()` gives, in the
//                    coordinates of its block: from the positions it saved in the drawing before (`before`, the lines it
//                    gave then, one object each, read by the command; undefined at the first drawing) and with the hands
//                    of this launch that name its things (`hands`, `{ moves, bends }`: the --move and --bend of draw.mjs,
//                    in order). What the lines say is the drawer's alone: it gives the problems of those that do not
//                    read, each `line N of the positions: …`, to `refuseBefore`, which throws the Refusal naming where
//                    the command read them. It checks the drawing (MEASURED: `drawingFor` throws a Refusal) and gives
//                    `{ drawing, positions, saying }`: the drawing, the lines of the positions for the next one in the
//                    form of `before`, which the command saves (none for a drawer with no positions), and what to say:
//                    `saying`, the lines of text, ready, in the order draw.mjs prints them, one `console.log` each
//                    (`wider:`/`taller:`, `moved:`, `new:`, `dropped bends:`, `crosses:` in a flowchart). `svgPath`
//                    names the drawing in refusals.
//
// A flowchart is top-to-bottom: the part of Mermaid a holo draws of one. Every other line of the block is a problem with
// its line number in the file, so nothing is drawn by half.
//
// What the block can say, one statement per line:
//   name["text"] or name[text], optionally :::kind   a thing: a card, or one of KINDS (`<br>` breaks a line;
//                                                   a final `<small>…</small>` is a card's corner word)
//   subgraph name["label"] … end                      a fence around the things declared inside; only things go inside
//   a --> b, a -.-> b, with |label| or |"label"|      a solid or a dotted arrow between two declared names
//   classDef c …, class a,b c, style a …, linkStyle 0,1 …   colours, opacity and text size, in Mermaid's own form
//
// How it is drawn: the first time as layout.mjs lays it out, each arrow that passes over a thing, or then over the label
// of another or the name of a fence, turned around it when a detour clears it (detours.mjs), its bends kept as those of
// --bend; then where the drawing before put each thing, read back from what it saved (flowchart-positions.mjs, place-again.mjs),
// with what is new beside what ties it; `--move` moves one thing by its name, `--bend` makes an arrow pass through points
// (none: takes them away), each as often as given, in order, the last of one thing or arrow winning, and the bends stay in
// later drawings (bends.mjs). Then its arrows are drawn (arrow-ends.mjs). An arrow passing over a thing is a measure a
// first drawing does not fail, since Claude looks at it whole and retouches it: a drawing made again fails it only anew,
// and only when a hand brings it (a --move or a --bend given): what the same drawing made with no hand has too, whether
// the text brings it (a thing, a line, a word, an arrow) or placing things again puts it, passes, said.

import { arrowPaths } from './arrow-ends.mjs';
import { bendArrows, nameOfArrow, withBends } from './bends.mjs';
import { detoured } from './detours.mjs';
import { footprint, placeThings } from './layout.mjs';
import { moveThing, placeAgain } from './place-again.mjs';
import { positionLines, positionsOf, readPositionLines } from './flowchart-positions.mjs';
import { at } from './problem-at.mjs';
import { crossingSaid, sameCrossing } from './refusals.mjs';

const KINDS = { slot: 'slot', persona: 'person', claude: 'claude', text: 'text', legend: 'legend' };
const NAME = '[A-Za-z0-9_]+';
const LABEL = '\\["([^"]*)"\\]|\\[([^\\]"]*)\\]';
const STATEMENTS = {
  header: /^flowchart\s+(?:TB|TD)$/,
  subgraph: new RegExp(`^subgraph\\s+(${NAME})\\s*(?:${LABEL})?$`),
  end: /^end$/,
  thing: new RegExp(`^(${NAME})\\s*(?:${LABEL})(?::::(${NAME}))?$`),
  arrow: new RegExp(`^(${NAME})\\s*(-->|-\\.->)\\s*(?:\\|(?:"([^"]*)"|([^|"]*))\\|)?\\s*(${NAME})$`),
  classDef: new RegExp(`^classDef\\s+(${NAME})\\s+(.+)$`),
  class: new RegExp(`^class\\s+(${NAME}(?:,${NAME})*)\\s+(${NAME})$`),
  style: new RegExp(`^style\\s+(${NAME})\\s+(.+)$`),
  linkStyle: /^linkStyle\s+(\d+(?:,\d+)*)\s+(.+)$/,
};
const COLOUR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const PROPERTIES = {
  fill: (value) => colour(value),
  stroke: (value) => colour(value),
  color: (value) => colour(value),
  opacity: (value) => (/^(0|1|0?\.\d+|1\.0+)$/.test(value) ? Math.round(Number(value) * 100) : undefined),
  'font-size': (value) => (/^\d+(\.\d+)?px$/.test(value) ? Number.parseFloat(value) : undefined),
};
const STYLE_NAMES = { fill: 'fill', stroke: 'stroke', color: 'color', opacity: 'opacity', 'font-size': 'fontSize' };

function colour(value) {
  const digits = COLOUR.exec(value)?.[1];
  const full = digits?.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits;
  return full === undefined ? undefined : `#${full.toLowerCase()}`;
}

/** The words of a label, with `<br>` as a line break and a final `<small>…</small>` as its corner word. */
function wordsOf(raw, line, problems) {
  const broken = raw.replace(/<br\s*\/?>/gi, '\n');
  const corner = /<small>([^<]*)<\/small>$/.exec(broken);
  const text = corner ? broken.slice(0, corner.index).replace(/\n$/, '') : broken;
  if (/<\/?[a-z][^>]*>/i.test(text)) problems.push(at(line, 'a label holds words, <br> and a final <small> corner word; no other tag'));
  return { text, corner: corner?.[1] };
}

/** The properties of a classDef, style or linkStyle, by their name in a holo; a property holo does not read is a problem. */
function propertiesOf(list, line, problems) {
  const style = {};
  for (const pair of list.split(',').map((written) => written.trim())) {
    const [key, value = ''] = pair.split(':').map((part) => part.trim());
    const read = PROPERTIES[key]?.(value);
    if (!(key in PROPERTIES)) problems.push(at(line, `holo does not draw "${key}"; it reads ${Object.keys(PROPERTIES).join(', ')}`));
    else if (read === undefined) problems.push(at(line, `"${pair}": colours are #rgb or #rrggbb, opacity goes from 0 to 1, font-size is in px`));
    else style[STYLE_NAMES[key]] = read;
  }
  return style;
}

/** The statements of the block, one per line, as they are written; the problems of their form. */
function statementsOf(written, problems) {
  const statements = [];
  const inside = [];
  const startsWithHeader = written.length > 0 && STATEMENTS.header.test(written[0].text);
  if (written.length > 0 && !startsWithHeader) problems.push(at(written[0].line, 'the block starts with "flowchart TB": holo draws top to bottom'));
  for (const { line, text } of startsWithHeader ? written.slice(1) : written) {
    const [kind, match] = Object.entries(STATEMENTS).map(([name, form]) => [name, form.exec(text)]).find(([, found]) => found) ?? [];
    if (kind === undefined || kind === 'header') problems.push(at(line, `holo does not read "${text}"`));
    else if (inside.length > 0 && !['subgraph', 'end', 'thing'].includes(kind)) {
      problems.push(at(line, 'a subgraph holds only things; write this line after the end of every subgraph'));
    } else if (kind === 'end' && inside.length === 0) problems.push(at(line, '"end" closes no subgraph'));
    else {
      statements.push({ kind, match, line, parent: inside.at(-1)?.name ?? null });
      if (kind === 'subgraph') inside.push({ name: match[1], line });
      if (kind === 'end') inside.pop();
    }
  }
  inside.forEach(({ name, line }) => problems.push(at(line, `subgraph "${name}" has no end`)));
  return statements;
}

/** Each name declared once, as a thing or a fence; a second declaration that says something else is a problem. */
function declarationsOf(statements, problems) {
  const declared = new Map();
  for (const { kind, match, line, parent } of statements.filter(({ kind }) => kind === 'thing' || kind === 'subgraph')) {
    const fence = kind === 'subgraph';
    const raw = match[2] ?? match[3] ?? match[1];
    const thing = { name: match[1], ...wordsOf(raw, line, problems), parent, line, fence, declaredClass: fence ? undefined : match[4] };
    const before = declared.get(thing.name);
    const same = before && ['text', 'corner', 'parent', 'fence', 'declaredClass'].every((field) => before[field] === thing[field]);
    if (before && !same) problems.push(at(line, `"${thing.name}" is declared again, differently from line ${before.line}: one name, one thing`));
    if (!before) declared.set(thing.name, thing);
  }
  return declared;
}

function arrowsOf(statements, declared, problems) {
  return statements.filter(({ kind }) => kind === 'arrow').map(({ match, line }) => {
    const [, from, link, quoted, plain, to] = match;
    for (const name of [from, to]) {
      if (!declared.has(name)) problems.push(at(line, `the arrow names "${name}", which no thing declares`));
      else if (declared.get(name).declaredClass === 'legend') problems.push(at(line, `"${name}" is a legend entry: an arrow goes between things`));
    }
    if (from === to) problems.push(at(line, `an arrow from "${from}" to itself cannot be drawn straight`));
    const label = quoted ?? plain?.trim();
    return { from, to, dotted: link === '-.->', label: label ? wordsOf(label, line, problems).text : undefined, line };
  });
}

/** Kinds and styles from classes and styles: classDefs in the order the classes are given, then style lines, as Mermaid does. */
function styledThings(statements, declared, arrows, problems) {
  const classDefs = new Map(statements.filter(({ kind }) => kind === 'classDef')
    .map(({ match, line }) => [match[1], propertiesOf(match[2], line, problems)]));
  const classes = new Map([...declared.values()].map(({ name, declaredClass, line }) => [name, declaredClass ? [[declaredClass, line]] : []]));
  const named = (name, line, statement) => {
    const known = declared.has(name);
    if (!known) problems.push(at(line, `${statement} names "${name}", which no thing declares`));
    return known;
  };
  for (const { match, line } of statements.filter(({ kind }) => kind === 'class')) {
    match[1].split(',').filter((name) => named(name, line, 'class')).forEach((name) => classes.get(name).push([match[2], line]));
  }
  const styles = new Map();
  for (const { match, line } of statements.filter(({ kind, match, line }) => kind === 'style' && named(match[1], line, 'style'))) {
    styles.set(match[1], { ...styles.get(match[1]), ...propertiesOf(match[2], line, problems) });
  }
  for (const { match, line } of statements.filter(({ kind }) => kind === 'linkStyle')) {
    const style = propertiesOf(match[2], line, problems);
    for (const index of match[1].split(',').map(Number)) {
      if (index < arrows.length) arrows[index].color = style.stroke ?? arrows[index].color;
      else problems.push(at(line, `linkStyle ${index}, but the block has ${arrows.length} arrows, counted from 0`));
    }
  }
  return [...declared.values()].map(({ name, text, corner, parent, line, fence }) => {
    const given = classes.get(name);
    given.filter(([className]) => !(className in KINDS) && !classDefs.has(className))
      .forEach(([className, classLine]) => problems.push(at(classLine, `class "${className}" has no classDef`)));
    const kinds = [...new Set(given.map(([className]) => KINDS[className]).filter(Boolean))];
    const kind = fence ? 'fence' : kinds[0] ?? 'card';
    if (fence && kinds.length > 0) problems.push(at(line, `"${name}" is a subgraph, a fence: it takes no ${kinds.join(' or ')} class`));
    if (!fence && kinds.length > 1) problems.push(at(line, `"${name}" is given two kinds of mark: ${kinds.join(' and ')}`));
    if (corner !== undefined && kind !== 'card') problems.push(at(line, `"${name}" is a ${kind}: only a card has a corner word`));
    if (kind === 'legend' && parent !== null) problems.push(at(line, `"${name}" is a legend entry inside the fence "${parent}": a legend belongs to the drawing, not to a fence`));
    const style = Object.assign({}, ...given.map(([className]) => classDefs.get(className)), styles.get(name));
    return { name, kind, text, corner, parent, style };
  });
}


/**
 * What a flowchart block says, from its `written` lines (`{ line, text }`: the line in the file and its trimmed words, with
 * no blank line and no comment): `{ things, arrows, problems }`.
 * A thing is `{ name, kind, text, corner, parent, style }`, in the order the block declares it, with kind one of
 * card, slot, person, claude, text, legend, fence and parent the name of its fence or null; its style has the
 * fill, stroke, color, opacity (0–100) and fontSize the block gives it. An arrow is `{ from, to, dotted, label, color }`,
 * in the order the block writes them. The block is drawn only when `problems` is empty: each says the line to fix.
 */
export function readFlowchart(written) {
  const problems = [];
  const statements = statementsOf(written, problems);
  const declared = declarationsOf(statements, problems);
  const arrows = arrowsOf(statements, declared, problems);
  const things = styledThings(statements, declared, arrows, problems);
  return { things, arrows: arrows.map(({ line, ...arrow }) => arrow), problems };
}

const CARD_COLOR = '#2b3340';
const FENCE_COLOR = '#1f4e8c';

const figureAt = (thing, box) => {
  const [dx, dy] = footprint(thing).at;
  return [box.x + dx, box.y + dy];
};

// What a thing tells the page of itself: its name, its fence in the text, and where its place is fixed (`placed`).
const named = ({ name, parent }, placed) => ({ name, fence: parent, placed });

// How each kind of thing is drawn on the page in its box, telling the page which thing of the text it is.
const DRAWN_AS = {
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
 * The page of a flowchart block: its things and arrows, as `readFlowchart` gives them (the arrows with their `bends`, if
 * any), drawn on the blank page `newPage()` gives, where `placeThings` puts each thing; `placedIn` gives, by the name of a
 * thing, where its place is fixed when that is not the text (a --move, a position saved before), or undefined when the
 * text places it; `bentIn` gives the same for the bends of an arrow of the text (a --bend), when it has any.
 */
export function drawText({ things, arrows }, { boxes, legends }, newPage, placedIn = () => undefined, bentIn = () => undefined) {
  const page = newPage();
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  for (const thing of [...drawn.filter(({ kind }) => kind === 'fence'), ...drawn.filter(({ kind }) => kind !== 'fence')]) {
    DRAWN_AS[thing.kind](page, thing, boxes.get(thing.name), placedIn(thing.name));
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
const detouredIn = (text, places, bentNow, newPage) => detoured(text.arrows, places.boxes, (arrows) => drawText({ ...text, arrows }, places, newPage).crossings(), bentNow);

/**
 * Where each thing stands: as laid out the first time (`firstPlaces`), else where the drawing before (`before`, as `readPositionLines` gives it) puts it; then moved.
 * `moves` are the `--move` of this drawing, applied in order; `bentNow` is the arrows of `text` that any `--bend` bent in it.
 * `text` is the text as placed: a first drawing turns its arrows around what they pass over once the things stand where they stand moved.
 * `said` is what placing them again has to say, as `placeAgain` gives it: nothing of the thing moved by name, whose place is given.
 * `placedIn` and `bentIn`, for `drawText`, say where a refusal fixes a thing and the bends of an arrow, by who placed it (`fixedIn`).
 */
function placesFor(text, before, moves, bentNow, newPage) {
  const { places: again, kept, ...said } = before === undefined ? firstPlaces(text) : placeAgain(text, before);
  const { places, arrows: carried, byHand } = moves.reduce((placed, move) => {
    const next = moveThing(placed.places, text.things, move, placed.arrows, bentNow);
    return { places: next.places, arrows: next.arrows, byHand: [...placed.byHand, [move, [...placedBetween(placed.places.boxes, next.places.boxes)]]] };
  }, { places: again, arrows: text.arrows, byHand: [] });
  const arrows = before === undefined ? detouredIn({ ...text, arrows: carried }, places, bentNow, newPage) : carried;
  const unmoved = (things) => things.filter(({ name }) => !moves.some((move) => move.name === name));
  const placers = {
    thing: placersOf(['layout', [...places.boxes.keys()]], ['saved', kept], ...byHand),
    bend: placersOf(['layout', arrows], ['saved', carried.filter(({ bends }) => bends.length > 0)], ['hand', bentNow]),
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
// --move that placed the thing, the --bend of the arrow); `saved`, the --move that would put the thing elsewhere, or the --bend that would bend the arrow again, but only when
// no hand of this drawing placed anything, since what a drawing before kept passed, and the hand is what spoils it; `layout`: nothing,
// the text places it.
function fixedIn({ thing, bend, handed }) {
  const say = (says, who, ...args) => (who === 'saved' && handed ? undefined : says[typeof who === 'string' ? who : 'hand']?.(...args));
  const thingSays = { hand: (name) => moveGiven(thing.get(name)), saved: (name) => `the position of ${name} (--move ${name} <x> <y>)` };
  const bendSays = { hand: bendsOf, saved: bendsOf };
  return {
    placedIn: (name) => say(thingSays, thing.get(name), name),
    bentIn: (arrow, arrows) => say(bendSays, bend.get(arrow), arrow, arrows),
  };
}

/**
 * What the arrows of `read` pass over in the drawing of it with no hand of this launch (no --move, no --bend): where placing
 * things again puts each thing, the bends as the drawing before kept them. It is the measure of what the hands have broken.
 */
function crossingsWithoutHands(read, before, newPage) {
  const { text, places } = placesFor(read, before, [], [], newPage);
  return drawText(text, places, newPage).crossings();
}

/**
 * The drawing of `page` for `path`, checked, and what its arrows pass over (`crossings`). Claude looks at a first drawing
 * (no `before`) whole, so all it passes over stands, said; a drawing made again from `before` (as `readPositionLines` gives it)
 * keeps what that one passed over, says what passes over anew when the drawing with no hand of this launch has it too
 * (`unhanded`, as `crossingsWithoutHands` gives it), and refuses the rest, which a hand brings there now.
 * `crossings` is what `page` passes over, measured once by the caller.
 */
function checkedDrawing(page, path, before, crossings, unhanded) {
  const seen = before === undefined ? crossings : [...before.crossings, ...crossings.filter((crossing) => unhanded.some(sameCrossing(crossing)))];
  return { drawing: page.drawingFor(path, seen), crossings };
}

/**
 * The drawing of the flowchart `read` (as `readFlowchart` gives it) for `svgPath`, on pages `newPage()` gives: placed the
 * first time with no `before`, else again from the positions `before` (as `readPositionLines` gives them), then moved by each
 * of `moves` and bent by each of `bends` as the command line gives them, in order; checked, so a Refusal is thrown when it
 * fails a measure. `{ text, places, said, dropped, drawing, crossings }`: the text with the bends of its arrows, where each
 * thing stands, what placing them again has to say, the bends kept in `before` that no arrow of the text took, the drawing
 * and what its arrows pass over.
 */
export function drawingOf(read, before, { moves = [], bends = [] }, svgPath, newPage) {
  const { arrows: kept, dropped } = withBends(read.arrows, before?.arrows ?? []);
  const { arrows, bentNow } = bendArrows(kept, bends);
  const { text, places, said, placedIn, bentIn } = placesFor({ ...read, arrows }, before, moves, bentNow, newPage);
  const page = drawText(text, places, newPage, placedIn, bentIn);
  const handed = moves.length > 0 || bends.length > 0;
  const crossings = page.crossings();
  // Only a drawing made again compares with the one with no hand: a first drawing says all it passes over.
  const unhanded = before !== undefined && handed ? crossingsWithoutHands({ ...read, arrows: kept }, before, newPage) : crossings;
  return { text, places, said, dropped, ...checkedDrawing(page, svgPath, before, crossings, unhanded) };
}

const provisional = (where) => `in a provisional place ${where}`;

// What a flowchart says of each thing placed again, by the list `placeAgain` gives it in; the lines come in this order.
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

/** The lines a flowchart says, as text: what placing again says (`said`), the bends dropped and what its arrows pass over. */
const sayingOf = (lists) => Object.entries(SAYS).flatMap(([list, say]) => lists[list].flatMap(say));

/** The drawer's `draw` of a flowchart block, by the contract at the top of this file. */
export function drawFlowchart(diagram, { newPage, before, refuseBefore, hands, svgPath }) {
  const positions = before === undefined ? undefined : readPositionLines(before, refuseBefore);
  const { text, places, said, dropped, drawing, crossings } = drawingOf(diagram, positions, hands, svgPath, newPage);
  return {
    drawing,
    positions: positionLines(positionsOf(places, text.things, text.arrows, crossings)),
    saying: sayingOf({ ...said, dropped, crosses: crossings }),
  };
}
