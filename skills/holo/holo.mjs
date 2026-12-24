// Builds an .excalidraw file from a script: holo({ says, sources }) returns a page that collects elements,
// save() checks them (refusals.mjs) and writes them with the sentence the drawing says and where the source says so.
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertDrawable, clashesOf, crossingsOf, marksJudged } from './refusals.mjs';
import { drawnLine, handDrawnPoints, labelBoxes } from './drawn-line.mjs';
import { labelPlaceAmong, passingOver } from './strokes.mjs';
import { CARD_SHAPES, PADDING } from './card-shapes.mjs';

const CHARACTER_WIDTH = 0.55;
const LINE_HEIGHT = 1.25;
const CORNER_INSET = 12;
const CORNER_SIZE = 13;
const FIGURE = { head: 16, arms: 22, armsFrom: -4, armsTo: 20, hips: 34, feet: 46 };
const BURST = { rays: 12, outer: 26, inner: 7, shortBy: 6, color: '#d97757' };
const DASHED_GRAY = '#9a9a9a';
const DOT_RADIUS = 7;
const RING_RADIUS = 11;
/** How wide and tall `page.dot` and `page.bullseye` draw their mark: known before drawing it. */
export const DOT_SIZE = 2 * DOT_RADIUS;
export const BULLSEYE_SIZE = 2 * RING_RADIUS;
const CAPTION_SIZE = 15;
const SLOT_SIZE = 14;
/** Titles are written larger than the words of a card (18), the title of a block the largest. */
const FENCE_LABEL_SIZE = 20;
const BLOCK_TITLE_SIZE = 24;
const BLOCK_TITLE_GAP = 10;
/** The colour of a card, and of a bar of a chart, when the drawing does not choose one. */
export const CARD_COLOR = '#2b3340';
/**
 * The colour of an arrow and that of its label, when the drawing does not choose one for both, and the size of that label: greyer than
 * the words of a card, to be told from them, and lighter than `DASHED_GRAY`, to be read inside a grey fence too.
 */
const ARROW_COLOR = '#f2f2f2';
const ARROW_LABEL_COLOR = '#a8b0bc';
export const ARROW_LABEL_SIZE = 14;
/** How the stroke of an arrow is drawn, by its name: its dash and its width. */
const ARROW_STROKES = { solid: { style: 'solid', width: 2 }, dotted: { style: 'dotted', width: 2 }, thick: { style: 'solid', width: 4 } };
/** What stands at an end of an arrow, by its name, as Excalidraw draws it: an open head or a filled one; a cross is two strokes of its own, none the head. */
const ARROWHEADS = { arrow: 'arrow', triangle: 'triangle' };
/** How far from where an arrow ends each of the two strokes of a cross at its end reaches, along each axis. */
const CROSS_REACH = 9;
const renderPath = fileURLToPath(new URL('./render.mjs', import.meta.url));

function lightTint(color) {
  const channels = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
  return `#${channels.map((channel) => Math.round(channel + (255 - channel) * 0.6).toString(16).padStart(2, '0')).join('')}`;
}

const boxOf = ({ x, y, width, height }) => ({ x, y, width, height });

/** The width and height a text takes at a size: 0.55 × size per character of its longest line, 1.25 × size per line. */
export function measure(text, size) {
  const lines = text.split('\n');
  const longest = Math.max(...lines.map((line) => line.length));
  return { width: CHARACTER_WIDTH * size * longest, height: LINE_HEIGHT * size * lines.length };
}

/**
 * How tall `page.card` draws a card with this text, corner word, size and shape (a key of `CARD_SHAPES`), known before drawing it: as its words
 * need, or as its shape asks at that `width` when it is taller; with no `width`, the narrowest that holds the words.
 */
export function cardHeight(content, { corner, size = 18, shape = 'plain', width = 0 } = {}) {
  const { around, heightFor = () => 0 } = CARD_SHAPES[shape];
  const cornerHeight = corner ? measure(corner, CORNER_SIZE).height : 0;
  return Math.max(around(measure(content, size)).height, heightFor(width)) + cornerHeight;
}

/** The narrowest card of that shape that holds its text and its corner word, in whole pixels. */
export function cardWidth(content, { corner, size = 18, shape = 'plain' } = {}) {
  const forText = CARD_SHAPES[shape].around(measure(content, size)).width;
  return corner ? Math.max(forText, Math.ceil(measure(corner, CORNER_SIZE).width) + PADDING + CORNER_INSET) : forText;
}

/** The smallest dashed box `page.slot` needs for its words, padded as a card. */
export function slotSize(content) {
  const { width, height } = measure(content, SLOT_SIZE);
  return { width: Math.ceil(width) + 2 * PADDING, height: Math.ceil(height) + 2 * PADDING };
}

const fenceLabelAt = (x, y) => [x + 14, y + 10];

/** Where `page.fence` writes its label, as a box relative to the fence's top left corner. */
export function fenceLabelBox(label) {
  const [x, y] = fenceLabelAt(0, 0);
  return { x, y, ...measure(label, FENCE_LABEL_SIZE) };
}

/** The room `page.blockTitle` takes above a block for its `title`: as tall as its words, and the gap below them. */
export const blockTitleRoom = (title) => measure(title, BLOCK_TITLE_SIZE).height + BLOCK_TITLE_GAP;

/** The box of the room `page.blockTitle` takes for its `title` above a block whose top left corner is (x, y). */
export const blockTitleBox = (title, x, y) => ({ x, y: y - blockTitleRoom(title), width: measure(title, BLOCK_TITLE_SIZE).width, height: blockTitleRoom(title) });

const personCaptionAt = (x, y, caption) => [x + 30, y + FIGURE.head / 2 - measure(caption, CAPTION_SIZE).height / 2];
const claudeCaptionEnd = (x, y) => [x - BURST.outer - 8, y - 9];

/** Where `page.person(x, y, caption)` draws, as boxes relative to (x, y): its figure, then its caption if it has one. */
export function personParts(caption) {
  const { head, armsFrom, armsTo, feet } = FIGURE;
  const figure = { x: armsFrom, y: 0, width: armsTo - armsFrom, height: feet };
  if (!caption) return [figure];
  const [left, top] = personCaptionAt(0, 0, caption);
  return [figure, { x: left, y: top, ...measure(caption, CAPTION_SIZE) }];
}

/** Where `page.claude(x, y, caption)` draws, as boxes relative to (x, y): its burst, then its caption. */
export function claudeParts(caption) {
  const { outer } = BURST;
  const [right, top] = claudeCaptionEnd(0, 0);
  const words = measure(caption, CAPTION_SIZE);
  return [{ x: -outer, y: -outer, width: 2 * outer, height: 2 * outer }, { x: right - words.width, y: top, ...words }];
}

const legendRowHeight = (sample) => (sample === 'person' ? FIGURE.feet : 26);

/** The width and height `page.legend` takes for these items. */
export function legendSize(items) {
  const width = 76 + Math.max(...items.map(({ text: label }) => measure(label, 16).width));
  const height = items.reduce((total, { sample }) => total + legendRowHeight(sample) + 12, 0) - 12;
  return { width, height };
}

/** What a saved drawing prints, for Claude to hand over word for word: the sentence it says, then each source, a line each. */
export function spokenSentence({ says, sources }) {
  return [`says: ${says}`, ...sources.map((source) => `source: ${source}`)].join('\n').concat('\n');
}

/**
 * A page to draw on; `writtenIn` names where the drawing is written, for its refusals: the script, or the text it comes from.
 * A drawing made from a text gives each card, segment, fence, slot, person, Claude mark, text, dot and bullseye the option
 * `thing: { name, fence, placed }`, the thing's name in the text, the fence the text puts it in (null: none) and, when its
 * place is not the text's, where that place is fixed (a --move of draw.mjs), so the checks hold the drawing to what the
 * text says and a refusal names where each thing is fixed.
 */
export function holo({ says, sources, background = '#121212', writtenIn = 'the script' } = {}) {
  const elements = [];
  const marks = [];
  let counter = 0;

  function add(type, x, y, width, height, fields) {
    counter += 1;
    const element = {
      id: `holo-${counter}`, type, x, y, width, height, angle: 0,
      strokeColor: 'transparent', backgroundColor: 'transparent', fillStyle: 'solid',
      strokeWidth: 1, strokeStyle: 'solid', roughness: 0, opacity: 100, groupIds: [],
      seed: counter, version: 1, versionNonce: counter, isDeleted: false, ...fields,
    };
    elements.push(element);
    return element;
  }

  function unmarkedText(x, y, content, { size = 18, color = '#ffffff', opacity = 100, align = 'left' } = {}) {
    const { width, height } = measure(content, size);
    const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
    return add('text', left, y, width, height, {
      text: content, fontSize: size, fontFamily: 5, textAlign: align, verticalAlign: 'top',
      lineHeight: LINE_HEIGHT, strokeColor: color, opacity,
    });
  }

  /**
   * A text; its `room`, when it has one, is the box the measure keeps its words in. It takes the box its words take, or
   * `width` and `height` when whoever placed it gives them.
   */
  function text(x, y, content, { width, height, ...options } = {}) {
    const element = unmarkedText(x, y, content, options);
    const box = { ...boxOf(element), width: width ?? element.width, height: height ?? element.height };
    marks.push({ kind: 'text', name: content, boxes: [box], thing: options.thing, room: options.room });
    return element;
  }

  /**
   * Writes the caption of a figure from `at` and gives the box its figure's mark keeps for it (`captionBox`) when the figure
   * is a thing of a text, so the checks judge figure and caption as one thing (refusals.mjs). The caption of a figure a script
   * drew, which has no thing, is a word of the script: a text of its own, and the figure keeps no box for it.
   */
  function figureCaption([x, y], content, options, thing) {
    const drawnByAScript = thing === undefined;
    const element = (drawnByAScript ? text : unmarkedText)(x, y, content, options);
    return drawnByAScript ? undefined : boxOf(element);
  }

  /** Marks a figure ('person' or 'claude') drawn in the box `figure`, with the box of its caption when it keeps one (`figureCaption`). */
  function markFigure(kind, caption, figure, captionBox, thing) {
    marks.push({ kind, name: caption, boxes: [figure, captionBox].filter((box) => box !== undefined), captionBox, thing });
  }

  /** A line through `points` (from the top left corner of the box that holds them), as one element: its first point is where it starts. */
  function path(x, y, points, fields) {
    const [[startX, startY]] = points;
    const [xs, ys] = [0, 1].map((axis) => points.map((point) => point[axis]));
    return add('line', x + startX, y + startY, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), {
      points: points.map(([pointX, pointY]) => [pointX - startX, pointY - startY]), roundness: null, startArrowhead: null, endArrowhead: null, ...fields,
    });
  }

  /** The body of a card of a shape with an outline: a closed line filled with its colour, and the lines inside it. */
  function shapedBody(x, y, width, height, form, { color, opacity }) {
    path(x, y, form.outline(width, height), { polygon: true, strokeColor: color, backgroundColor: color, opacity });
    for (const points of form.details?.(width, height) ?? []) {
      path(x, y, points, { strokeColor: color ? lightTint(color) : DASHED_GRAY, strokeWidth: 2, roughness: 1, opacity });
    }
  }

  /** A card, `width` wide and as high as its words and its shape need (`cardHeight`), or `height` when whoever placed it gives one. */
  function card(x, y, width, content, { color, corner, opacity = 100, size = 18, shape = 'plain', height = cardHeight(content, { corner, size, shape, width }), thing } = {}) {
    const form = CARD_SHAPES[shape];
    const words = measure(content, size);
    const cornerWords = corner ? measure(corner, CORNER_SIZE) : { width: 0, height: 0 };
    if (form.outline) shapedBody(x, y, width, height, form, { color, opacity });
    else add('rectangle', x, y, width, height, { strokeColor: color, backgroundColor: color, roundness: { type: 3 }, opacity });
    const judged = form.judgedByOutline ? { outline: form.outline(width, height).map(([across, down]) => [x + across, y + down]) } : {};
    const room = form.inner(width, height, words);
    if (form.centred) unmarkedText(x + room.x + room.width / 2, y + room.y + (room.height - words.height) / 2, content, { size, opacity, align: 'center' });
    else unmarkedText(x + room.x, y + room.y, content, { size, opacity });
    if (corner) unmarkedText(x + width - CORNER_INSET, y + height - cornerWords.height - 8, corner, { size: CORNER_SIZE, color: color ? lightTint(color) : DASHED_GRAY, align: 'right', opacity });
    marks.push({
      kind: 'card', name: content, boxes: [{ x, y, width, height, ...judged }], thing,
      words: [
        { text: content, width: words.width, room: room.width },
        ...(corner ? [{ text: corner, width: cornerWords.width, room: width - PADDING - CORNER_INSET }] : []),
      ],
    });
    return height;
  }

  function fence(x, y, width, height, label, { color, opacity = 18, thing } = {}) {
    add('rectangle', x, y, width, height, { backgroundColor: color, roundness: { type: 3 }, opacity });
    add('rectangle', x, y, width, height, { strokeColor: color, strokeWidth: 2, roughness: 1, roundness: { type: 3 } });
    const written = unmarkedText(...fenceLabelAt(x, y), label, { size: FENCE_LABEL_SIZE });
    const nameBox = boxOf(written);
    marks.push({ kind: 'fence', name: label, boxes: [{ x, y, width, height }], nameBox, words: [{ text: label, width: nameBox.width, room: x + width - nameBox.x }], thing });
  }

  /** A segment, a stretch of a bar: a filled rectangle with no words, which only a drawing made from a text has, so its name is that of its `thing`. */
  function segment(x, y, width, height, { color = CARD_COLOR, opacity = 100, thing }) {
    add('rectangle', x, y, width, height, { strokeColor: color, backgroundColor: color, roundness: { type: 3 }, opacity });
    marks.push({ kind: 'segment', name: thing.name, boxes: [{ x, y, width, height }], thing });
  }

  function slot(x, y, width, height, content, { thing } = {}) {
    add('rectangle', x, y, width, height, {
      strokeColor: DASHED_GRAY, strokeStyle: 'dashed', fillStyle: 'hachure', roughness: 1, roundness: { type: 3 },
    });
    const { height: textHeight } = measure(content, SLOT_SIZE);
    unmarkedText(x + width / 2, y + (height - textHeight) / 2, content, { size: SLOT_SIZE, color: DASHED_GRAY, align: 'center' });
    marks.push({ kind: 'slot', name: content, boxes: [{ x, y, width, height }], thing });
  }

  function unmarkedLine(from, to, { color = '#6f6f6f', width = 3, opacity = 100, roughness = 0, style = 'solid' } = {}) {
    return add('line', from[0], from[1], Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]), {
      points: [[0, 0], [to[0] - from[0], to[1] - from[1]]], strokeColor: color, strokeWidth: width, strokeStyle: style, opacity, roughness,
      roundness: null, startArrowhead: null, endArrowhead: null,
    });
  }

  function line(from, to, options) {
    const element = unmarkedLine(from, to, options);
    marks.push({ kind: 'line', from, to });
    return element;
  }

  /**
   * A bar of a chart: a filled rectangle in its colour, which draws nothing when it has no height, and the measure still
   * has it. `name` is what the bar is of (its category); `room` is the box of its column, which it must stay in.
   */
  function bar(x, y, width, height, { color = CARD_COLOR, name, room } = {}) {
    if (height > 0) add('rectangle', x, y, width, height, { strokeColor: color, backgroundColor: color, roundness: { type: 3 } });
    marks.push({ kind: 'bar', name, boxes: [{ x, y, width, height }], room });
  }

  /**
   * The line of a chart through `points`, drawn by hand as one element: no word may stand under it. `name` is what it is of;
   * `placed` is where the place of what it passes through is fixed when that is not the text's (a --move, or a list of them).
   */
  function trace(points, { color = ARROW_COLOR, width = 3, name, placed } = {}) {
    path(0, 0, points, { strokeColor: color, strokeWidth: width, roughness: 1 });
    marks.push({ kind: 'trace', name, line: points, placed });
  }

  /**
   * The lifeline of a column of a sequence: a dashed line down from (x, top) to `bottom`, which a message ends on anywhere along it
   * (the page keeps it as the mark `lifeline`). `name` is the column's, `placed` where its place is fixed when that is not the text's.
   */
  function lifeline(x, top, bottom, { color = DASHED_GRAY, name, placed } = {}) {
    unmarkedLine([x, top], [x, bottom], { color, width: 2, style: 'dashed' });
    marks.push({ kind: 'lifeline', name, boxes: [{ x, y: top, width: 0, height: bottom - top }], placed });
  }

  // The box of a circle of `radius` centred on (x, y).
  const circleBox = (x, y, radius) => ({ x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius });

  /** A dot, filled, centred on (x, y), as a drawing only: its box. */
  function drawDot(x, y, color) {
    const box = circleBox(x, y, DOT_RADIUS);
    add('ellipse', box.x, box.y, box.width, box.height, { strokeColor: color, backgroundColor: color, roughness: 1 });
    return box;
  }

  /**
   * A dot, filled, centred on (x, y): where a moment stands on a line, where a state machine starts (the page keeps it as the mark
   * `dot`, which an arrow lands on). `name` is what it is of; `thing`, as for a card, when it is a thing of a text.
   */
  function dot(x, y, { color = ARROW_COLOR, name, thing } = {}) {
    marks.push({ kind: 'dot', name, boxes: [drawDot(x, y, color)], thing });
  }

  /**
   * A dot inside a ring, both centred on (x, y): where a state machine ends, as Mermaid draws it (the page keeps it as the mark
   * `bullseye`, which an arrow lands on, the ring and all). `name` is what it is of; `thing`, as for a card, when it is a thing of a text.
   */
  function bullseye(x, y, { color = ARROW_COLOR, name, thing } = {}) {
    const box = circleBox(x, y, RING_RADIUS);
    add('ellipse', box.x, box.y, box.width, box.height, { strokeColor: color, strokeWidth: 2, roughness: 1 });
    drawDot(x, y, color);
    marks.push({ kind: 'bullseye', name, boxes: [box], thing });
  }

  /**
   * The figure of a person with its caption, as a drawing only: no mark, so no arrow can land on it (a legend sample is one).
   * It gives the box of its caption as `figureCaption` does.
   */
  function drawPerson(x, y, caption, color = '#e6e6e6', thing = undefined) {
    const { head, arms, armsFrom, armsTo, hips, feet } = FIGURE;
    const spine = x + head / 2;
    const limb = { color, width: 2 };
    add('ellipse', x, y, head, head, { strokeColor: color, strokeWidth: 2, roughness: 1 });
    unmarkedLine([spine, y + head], [spine, y + hips], limb);
    unmarkedLine([x + armsFrom, y + arms], [x + armsTo, y + arms], limb);
    unmarkedLine([spine, y + hips], [x, y + feet], limb);
    unmarkedLine([spine, y + hips], [x + head, y + feet], limb);
    return caption ? figureCaption(personCaptionAt(x, y, caption), caption, { size: CAPTION_SIZE, color }, thing) : undefined;
  }

  function person(x, y, caption, { color, thing } = {}) {
    const captionBox = drawPerson(x, y, caption, color, thing);
    const [figure] = personParts(caption);
    markFigure('person', caption, { ...figure, x: x + figure.x, y: y + figure.y }, captionBox, thing);
  }

  /** The Claude mark: its terracotta burst centred on (x, y), the caption to its left. One mark for the checks, as `person`. */
  function claude(x, y, caption, { thing } = {}) {
    const { rays, outer, inner, shortBy, color } = BURST;
    for (let ray = 0; ray < rays; ray += 1) {
      const angle = (ray / rays) * 2 * Math.PI, length = outer - (ray % 2) * shortBy;
      unmarkedLine([x + inner * Math.cos(angle), y + inner * Math.sin(angle)], [x + length * Math.cos(angle), y + length * Math.sin(angle)], { color, width: 5 });
    }
    const captionBox = figureCaption(claudeCaptionEnd(x, y), caption, { size: CAPTION_SIZE, color, align: 'right' }, thing);
    const [burst] = claudeParts(caption);
    markFigure('claude', caption, { ...burst, x: x + burst.x, y: y + burst.y }, captionBox, thing);
  }

  /** The boxes where the labels of the arrows drawn on the page stand. */
  const arrowLabels = () => marks.filter(({ labelBox }) => labelBox !== undefined).map(({ labelBox }) => labelBox);

  /**
   * Where the label `content` of the arrow along `path` stands: of the places beside its longest stretch (`labelBoxes`,
   * drawn-line.mjs), the one `labelPlaceAmong` (strokes.mjs) takes around what is drawn on the page, as the checks judge
   * it (`marksJudged`), and the labels drawn before it, `passing` being what each line on the page passes over, its own
   * arrow's too.
   */
  function labelPlace(path, content, passing) {
    return labelPlaceAmong(labelBoxes(path, measure(content, ARROW_LABEL_SIZE)), { things: marksJudged(marks), labels: arrowLabels(), passing });
  }

  /**
   * Arrows drawn together, in order, each `{ from, to, ...options }` as `arrow` takes it: the label of each keeps clear of
   * the lines of the arrows on the page and of all of these, its own and those drawn after it.
   */
  function arrows(list) {
    const lines = list.map(({ from, to, bends = [] }) => drawnLine([from, ...bends, to]));
    const passing = [...marks.filter(({ kind }) => kind === 'arrow').map(({ line }) => line), ...lines].map(passingOver);
    list.forEach((one, index) => drawArrow(one, lines[index], passing));
  }

  /**
   * An arrow from `from` to `to`, through the points of `bends` in order, its `stroke` solid, dotted or thick and what stands at its
   * `start` and its `end`: null, 'arrow', 'triangle' or 'cross' (a head at its end and none at its start, by default); its label beside the middle of its longest stretch
   * (`labelPlace`), its box kept with the arrow as `labelBox`.
   * An arrow drawn from a holo text also gives `joins: { from, to, label, placed }`, the names of the two things it joins, its label in the text and, when
   * its bends are not the text's, where they are fixed (a --bend of draw.mjs), so the checks know what it may pass over.
   */
  const arrow = (from, to, options = {}) => arrows([{ from, to, ...options }]);

  // An arrow as `arrow` draws it, `pageLine` being the line the page draws for it, its label clear of `passing` if it can be.
  function drawArrow({ from, to, stroke = 'solid', start = null, end = 'arrow', color, label, bends = [], joins }, pageLine, passing) {
    const strokeColor = color ?? ARROW_COLOR;
    const path = [from, ...bends, to];
    const drawn = handDrawnPoints(path);
    const [left, top] = [0, 1].map((axis) => Math.min(...drawn.map((point) => point[axis])));
    const [right, bottom] = [0, 1].map((axis) => Math.max(...drawn.map((point) => point[axis])));
    add('arrow', from[0], from[1], right - left, bottom - top, {
      points: drawn.map(([x, y]) => [x - from[0], y - from[1]]), strokeColor, strokeWidth: ARROW_STROKES[stroke].width,
      strokeStyle: ARROW_STROKES[stroke].style, roughness: 1, roundness: { type: 2 },
      startArrowhead: ARROWHEADS[start] ?? null, endArrowhead: ARROWHEADS[end] ?? null,
    });
    // Excalidraw has no head that is a cross: it is two strokes, crossing where the arrow ends.
    for (const point of [[start, from], [end, to]].filter(([kind]) => kind === 'cross').map(([, place]) => place)) {
      for (const slope of [1, -1]) {
        unmarkedLine([point[0] - CROSS_REACH, point[1] - slope * CROSS_REACH], [point[0] + CROSS_REACH, point[1] + slope * CROSS_REACH], { color: strokeColor, width: ARROW_STROKES[stroke].width });
      }
    }
    const labelBox = label ? labelPlace(path, label, passing) : undefined;
    if (label) unmarkedText(labelBox.x, labelBox.y, label, { size: ARROW_LABEL_SIZE, color: color ?? ARROW_LABEL_COLOR });
    marks.push({ kind: 'arrow', name: label, from, to, bends, joins, line: pageLine, labelBox });
  }

  function legend(x, y, items) {
    let cursor = y;
    for (const { sample, color, text: label } of items) {
      const rowHeight = legendRowHeight(sample);
      if (sample === 'card') add('rectangle', x, cursor, 60, 26, { strokeColor: color, backgroundColor: color, roundness: { type: 3 } });
      if (sample === 'fence') {
        add('rectangle', x, cursor, 60, 26, { backgroundColor: color, roundness: { type: 3 }, opacity: 18 });
        add('rectangle', x, cursor, 60, 26, { strokeColor: color, strokeWidth: 2, roughness: 1, roundness: { type: 3 } });
      }
      if (sample === 'dashed') add('rectangle', x, cursor, 60, 26, { strokeColor: color ?? DASHED_GRAY, strokeStyle: 'dashed', roughness: 1, roundness: { type: 3 } });
      if (sample === 'person') drawPerson(x + 22, cursor, '', color);
      unmarkedText(x + 76, cursor + (rowHeight - measure(label, 16).height) / 2, label, { size: 16 });
      cursor += rowHeight + 12;
    }
    return cursor - y - 12;
  }

  /**
   * The title of a block of a page of more blocks, written above the block, whose top left corner is (x, y): it
   * takes `blockTitleRoom(title)` there. Marked as `title`, so the measure sees what of another block stands over it;
   * `placed` is where its place is fixed when that is not the text's (the --move of the block, or of its things: a place, or a list of them), as for a thing.
   */
  function blockTitle(x, y, title, { placed } = {}) {
    const written = unmarkedText(x, y - blockTitleRoom(title), title, { size: BLOCK_TITLE_SIZE, color: DASHED_GRAY });
    marks.push({ kind: 'title', name: title, boxes: [boxOf(written)], placed });
    return written;
  }

  /** What the arrows of a holo text drawn on the page pass over, as `crossingsOf` (refusals.mjs) gives it. */
  const crossings = () => crossingsOf(marks);

  /** What the measure refuses on the page because a block of it stands over another, as `clashesOf` (refusals.mjs) gives it; `seen` as `drawingFor` takes it. */
  const clashes = (seen) => clashesOf({ says, sources, marks, seen });

  /**
   * The drawing `save` writes to `path`, checked first (refusals.mjs): throws listing every problem; writes nothing.
   * The arrows of a holo text may pass over what `seen` has, as `crossings` gives it: whoever draws has been told of it.
   */
  function drawingFor(path, seen = []) {
    assertDrawable(path, { says, sources, marks, seen }, writtenIn);
    return {
      type: 'excalidraw', version: 2, source: 'holo', holo: { says, sources },
      appState: { viewBackgroundColor: background }, elements,
    };
  }

  function save(path, { render = false } = {}) {
    writeFileSync(path, JSON.stringify(drawingFor(path), null, 2));
    if (render) process.stdout.write(execFileSync(process.execPath, [renderPath, path], { encoding: 'utf8' }));
    process.stdout.write(spokenSentence({ says, sources }));
    return path;
  }

  return { measure, text, card, segment, fence, slot, person, claude, arrow, arrows, line, lifeline, dot, bullseye, bar, trace, legend, blockTitle, crossings, clashes, arrowLabels, drawingFor, save };
}
