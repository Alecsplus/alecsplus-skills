// The page a holo text is drawn on: holo({ says, sources }) returns a page that collects elements, drawingFor() checks them
// (refusals.mjs) and gives the Excalidraw drawing, with the sentence it says and where the source says so, for draw.mjs to write.
// The page draws the things of the text; what it writes of its own is in page-words.mjs.
import { assertDrawable, clashesOf, knownMark, marksJudged } from './refusals.mjs';
import { crossingsByArrowOf, crossingsOf, crossingsWithMore } from './crossings.mjs';
import { arrowOnPage, handDrawnPoints, labelBoxes } from './drawn-line.mjs';
import { remembered, replayed } from './remembered.mjs';
import { labelPlaceAmong, passingOver, placeOfItsOwn } from './strokes.mjs';
import { CARD_SHAPES, PADDING, judgedBox } from './card-shapes.mjs';
import { CARD_COLOR, DASHED_GRAY, INK } from './colors.mjs';
import { pageWords } from './page-words.mjs';
import {
  BURST, CAPTION_SIZE, CORNER_INSET, CORNER_SIZE, DOT_RADIUS, FENCE_LABEL_SIZE, FIGURE, FIGURE_NAME_GAP, LINE_HEIGHT, RING_RADIUS, SLOT_SIZE,
  boxOf, cardHeight, claudeCaptionEnd, claudeParts, fenceLabelAt, figureParts, measure, personCaptionAt, personParts,
} from './sizes.mjs';

export { CARD_COLOR } from './colors.mjs';
export { blockTitleBox, blockTitleRoom, cardHeight, cardWidth, claudeParts, fenceLabelBox, legendHeight, legendSize, measure, personParts } from './sizes.mjs';

const FENCE_COLOR = '#1f4e8c';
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

function lightTint(color) {
  const channels = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
  return `#${channels.map((channel) => Math.round(channel + (255 - channel) * 0.6).toString(16).padStart(2, '0')).join('')}`;
}

/** What a saved drawing prints, for Claude to hand over word for word: the sentence it says, then each source, a line each. */
export function spokenSentence({ says, sources }) {
  return [`says: ${says}`, ...sources.map((source) => `source: ${source}`)].join('\n').concat('\n');
}

/**
 * A page to draw on; `writtenIn` names the text the drawing comes from, for its refusals, and `signed` is that text as the
 * drawing carries it to be signed and stamped with (render.mjs): `{ textName, drawn }`, its file name and the imprint of
 * what it draws (zone.mjs).
 * Each card, segment, fence, slot, person, Claude mark, figure and bullseye is a thing of the text, and is given the option
 * `thing: { name, fence, placed }`, the thing's name in the text, the fence the text puts it in (null: none) and, when its
 * place is not the text's, where that place is fixed (a --move of draw.mjs), so the checks hold the drawing to what the
 * text says and a refusal names where each thing is fixed: without it the page stops. A text and a dot are given it when
 * they are a thing, and none when they are not (a message of a sequence, the point of a moment).
 */
export function holo({ says, sources, writtenIn = 'the text', signed } = {}) {
  const elements = [];
  const marks = [];
  const keep = (mark) => marks.push(knownMark(mark));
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
    keep({ kind: 'text', name: content, boxes: [box], thing: options.thing, room: options.room });
    return element;
  }

  /** Marks a figure ('person', 'claude' or 'figure') drawn in the box `figure`, with the box of its caption when it has one: the checks judge the two as one thing (refusals.mjs). */
  function markFigure(kind, caption, figure, captionBox, thing) {
    keep({ kind, name: caption, boxes: [figure, captionBox].filter((box) => box !== undefined), captionBox, thing });
  }

  /** A line through `points` (from the top left corner of the box that holds them), as one element: its first point is where it starts. */
  function path(x, y, points, fields) {
    const [[startX, startY]] = points;
    const [xs, ys] = [0, 1].map((axis) => points.map((point) => point[axis]));
    return add('line', x + startX, y + startY, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), {
      points: points.map(([pointX, pointY]) => [pointX - startX, pointY - startY]), roundness: null, startArrowhead: null, endArrowhead: null, ...fields,
    });
  }


  /** A card, `width` wide and as high as its words and its shape need (`cardHeight`), or `height` when whoever placed it gives one. */
  function card(x, y, width, content, { color = CARD_COLOR, corner, opacity = 100, size = 18, shape = 'plain', height = cardHeight(content, { corner, size, shape, width }), thing } = {}) {
    const form = CARD_SHAPES[shape];
    const words = measure(content, size);
    const cornerWords = corner ? measure(corner, CORNER_SIZE) : { width: 0, height: 0 };
    if (form.outline) path(x, y, form.outline(width, height), { polygon: true, strokeColor: color, backgroundColor: color, opacity });
    else add('rectangle', x, y, width, height, { strokeColor: color, backgroundColor: color, roundness: { type: 3 }, opacity });
    const room = form.inner(width, height, words);
    if (form.centred) unmarkedText(x + room.x + room.width / 2, y + room.y + (room.height - words.height) / 2, content, { size, opacity, align: 'center' });
    else unmarkedText(x + room.x, y + room.y, content, { size, opacity });
    if (corner) unmarkedText(x + width - CORNER_INSET, y + height - cornerWords.height - 8, corner, { size: CORNER_SIZE, color: lightTint(color), align: 'right', opacity });
    keep({
      kind: 'card', name: content, boxes: [judgedBox(shape, { x, y, width, height })], thing,
      words: [
        { text: content, width: words.width, room: room.width },
        ...(corner ? [{ text: corner, width: cornerWords.width, room: width - PADDING - CORNER_INSET }] : []),
      ],
    });
    return height;
  }

  function fence(x, y, width, height, label, { color = FENCE_COLOR, opacity = 18, thing } = {}) {
    add('rectangle', x, y, width, height, { backgroundColor: color, roundness: { type: 3 }, opacity });
    add('rectangle', x, y, width, height, { strokeColor: color, strokeWidth: 2, roughness: 1, roundness: { type: 3 } });
    const written = unmarkedText(...fenceLabelAt(x, y), label, { size: FENCE_LABEL_SIZE });
    const nameBox = boxOf(written);
    keep({ kind: 'fence', name: label, boxes: [{ x, y, width, height }], nameBox, words: [{ text: label, width: nameBox.width, room: x + width - nameBox.x }], thing });
  }

  /** A segment, a stretch of a bar: a filled rectangle with no words, so its name is that of its `thing`. */
  function segment(x, y, width, height, { color = CARD_COLOR, opacity = 100, thing } = {}) {
    add('rectangle', x, y, width, height, { strokeColor: color, backgroundColor: color, roundness: { type: 3 }, opacity });
    keep({ kind: 'segment', name: thing?.name, boxes: [{ x, y, width, height }], thing });
  }

  function slot(x, y, width, height, content, { thing } = {}) {
    add('rectangle', x, y, width, height, {
      strokeColor: DASHED_GRAY, strokeStyle: 'dashed', fillStyle: 'hachure', roughness: 1, roundness: { type: 3 },
    });
    const { height: textHeight } = measure(content, SLOT_SIZE);
    unmarkedText(x + width / 2, y + (height - textHeight) / 2, content, { size: SLOT_SIZE, color: DASHED_GRAY, align: 'center' });
    keep({ kind: 'slot', name: content, boxes: [{ x, y, width, height }], thing });
  }

  function unmarkedLine(from, to, { color = '#6f6f6f', width = 3, opacity = 100, roughness = 0, style = 'solid' } = {}) {
    return add('line', from[0], from[1], Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]), {
      points: [[0, 0], [to[0] - from[0], to[1] - from[1]]], strokeColor: color, strokeWidth: width, strokeStyle: style, opacity, roughness,
      roundness: null, startArrowhead: null, endArrowhead: null,
    });
  }

  function line(from, to, options) {
    const element = unmarkedLine(from, to, options);
    keep({ kind: 'line' });
    return element;
  }

  /**
   * A bar of a chart: a filled rectangle in its colour, which draws nothing when it has no height, and the measure still
   * has it. `name` is what the bar is of (its category); `room` is the box of its column, which it must stay in.
   */
  function bar(x, y, width, height, { color = CARD_COLOR, name, room } = {}) {
    if (height > 0) add('rectangle', x, y, width, height, { strokeColor: color, backgroundColor: color, roundness: { type: 3 } });
    keep({ kind: 'bar', name, boxes: [{ x, y, width, height }], room });
  }

  /**
   * The line of a chart through `points`, drawn by hand as one element: no word may stand under it. `name` is what it is of;
   * `placed` is where the place of what it passes through is fixed when that is not the text's (a --move, or a list of them).
   */
  function trace(points, { color = ARROW_COLOR, width = 3, name, placed } = {}) {
    path(0, 0, points, { strokeColor: color, strokeWidth: width, roughness: 1 });
    keep({ kind: 'trace', name, line: points, placed });
  }

  /**
   * The lifeline of a column of a sequence: a dashed line down from (x, top) to `bottom`, which a message ends on anywhere along it
   * (the page keeps it as the mark `lifeline`). `name` is the column's, `placed` where its place is fixed when that is not the text's.
   */
  function lifeline(x, top, bottom, { color = DASHED_GRAY, name, placed } = {}) {
    unmarkedLine([x, top], [x, bottom], { color, width: 2, style: 'dashed' });
    keep({ kind: 'lifeline', name, boxes: [{ x, y: top, width: 0, height: bottom - top }], placed });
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
   * `dot`, which an arrow lands on when it is a thing). `name` is what it is of; `thing`, as for a card, when it is a thing of a text.
   */
  function dot(x, y, { color = ARROW_COLOR, name, thing } = {}) {
    keep({ kind: 'dot', name, boxes: [drawDot(x, y, color)], thing });
  }

  /**
   * A dot inside a ring, both centred on (x, y): where a state machine ends, as Mermaid draws it (the page keeps it as the mark
   * `bullseye`, which an arrow lands on, the ring and all). `name` is what it is of; `thing` as for a card.
   */
  function bullseye(x, y, { color = ARROW_COLOR, name, thing } = {}) {
    const box = circleBox(x, y, RING_RADIUS);
    add('ellipse', box.x, box.y, box.width, box.height, { strokeColor: color, strokeWidth: 2, roughness: 1 });
    drawDot(x, y, color);
    keep({ kind: 'bullseye', name, boxes: [box], thing });
  }

  function person(x, y, caption, { color = INK, thing } = {}) {
    const { head, arms, armsFrom, armsTo, hips, feet } = FIGURE;
    const spine = x + head / 2;
    const limb = { color, width: 2 };
    add('ellipse', x, y, head, head, { strokeColor: color, strokeWidth: 2, roughness: 1 });
    unmarkedLine([spine, y + head], [spine, y + hips], limb);
    unmarkedLine([x + armsFrom, y + arms], [x + armsTo, y + arms], limb);
    unmarkedLine([spine, y + hips], [x, y + feet], limb);
    unmarkedLine([spine, y + hips], [x + head, y + feet], limb);
    const captionBox = caption ? boxOf(unmarkedText(...personCaptionAt(x, y, caption), caption, { size: CAPTION_SIZE, color })) : undefined;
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
    const captionBox = boxOf(unmarkedText(...claudeCaptionEnd(x, y), caption, { size: CAPTION_SIZE, color, align: 'right' }));
    const [burst] = claudeParts(caption);
    markFigure('claude', caption, { ...burst, x: x + burst.x, y: y + burst.y }, captionBox, thing);
  }

  /**
   * A figure drawn by its `strokes` (figure-strokes.mjs), the top left corner of their square at (x, y), its caption centred under it: its shapes
   * full of `color`, every stroke in its light tint. One mark for the checks, as `person`.
   */
  function figure(x, y, strokes, caption, { color = CARD_COLOR, opacity = 100, thing } = {}) {
    for (const { points, isFilled, isCurved } of strokes) {
      path(x, y, points, {
        strokeColor: lightTint(color), strokeWidth: 2, roughness: 1, opacity,
        ...(isFilled ? { polygon: true, backgroundColor: color } : {}), ...(isCurved ? { roundness: { type: 2 } } : {}),
      });
    }
    const [drawn, name] = figureParts(strokes, caption).map((part) => ({ ...boxOf(part), x: x + part.x, y: y + part.y }));
    unmarkedText(name.x + name.width / 2, name.y + FIGURE_NAME_GAP, caption, { size: CAPTION_SIZE, opacity, align: 'center' });
    markFigure('figure', caption, drawn, name, thing);
  }

  /** The boxes where the labels of the arrows drawn on the page stand. */
  const arrowLabels = () => marks.filter(({ labelBox }) => labelBox !== undefined).map(({ labelBox }) => labelBox);

  /**
   * What gives the marks of arrows drawn together (`arrows`) on the page as it is now, `(list) => marks`, as the page keeps them once it draws them, one for each of `list`: what it draws
   * (`arrowOnPage`, drawn-line.mjs) and the box its label stands in. Of the places beside its longest stretch (`labelBoxes`, drawn-line.mjs), a label takes the one
   * `labelPlaceAmong` (strokes.mjs) gives around what is drawn on the page, as the checks judge it (`marksJudged`), the labels of the
   * arrows before it, and every line, its own arrow's too.
   */
  function arrowMarks() {
    const passingBefore = marks.filter(({ kind }) => kind === 'arrow').map(({ line }) => passingOver(line));
    const placeOfLabel = labelPlaceAmong(marksJudged(marks));
    // An arrow asked about again with the same points is drawn the same.
    const drawnOnce = remembered((path) => {
      const drawn = arrowOnPage(path);
      return { drawn, passesOver: passingOver(drawn.line), placesOf: remembered((label) => replayed(labelBoxes(path, measure(label, ARROW_LABEL_SIZE), drawn.line))) };
    }, String);
    return (list) => {
      const onPage = list.map(({ from, to, bends = [] }) => drawnOnce([from, ...bends, to]));
      const passing = [...passingBefore, ...onPage.map(({ passesOver }) => passesOver)];
      const labels = arrowLabels();
      return list.map(({ from, to, bends = [], label, joins }, index) => {
        const { drawn, placesOf } = onPage[index];
        const labelBox = label ? placeOfLabel(placesOf(label), { labels, passing }) : undefined;
        if (label) labels.push(labelBox);
        return { kind: 'arrow', from, to, bends, joins, ...drawn, labelBox };
      });
    };
  }

  /**
   * The marks `placed` of arrows drawn together (`arrowMarks`), the label of each that stands nearer another arrow where it is read as of its own
   * (`placeOfItsOwn`, strokes.mjs). Once every label has its place, and not before, so that none takes the place of one that has no other: nothing
   * more is covered.
   */
  function labelsByTheirOwn(placed) {
    const things = marksJudged(marks);
    return placed.reduce((current, { from, to, bends, line, labelBox }, index) => {
      const others = [...marks.filter(({ kind }) => kind === 'arrow'), ...current.filter((_, other) => other !== index)];
      const own = () => placeOfItsOwn(labelBox, labelBoxes([from, ...bends, to], labelBox, line), line, {
        things, labels: others.flatMap((other) => other.labelBox ?? []), passing: others.map((other) => passingOver(other.line)),
      });
      return labelBox === undefined ? current : current.map((mark, at) => (at === index ? { ...mark, labelBox: own() } : mark));
    }, placed);
  }

  /**
   * Arrows drawn together, in order, each `{ from, to, ...options }`: from `from` to `to`, through the points of `bends` in order,
   * its `stroke` solid, dotted or thick and what stands at its `start` and its `end`: null, 'arrow', 'triangle' or 'cross' (a head
   * at its end and none at its start, by default); its label beside the middle of its longest stretch (`arrowMarks`), clear of
   * the lines of the arrows on the page and of all of these, its own and those drawn after it, and nearer its own than any other
   * (`labelsByTheirOwn`), its box kept with the arrow as `labelBox`.
   * Each always takes `joins: { from, to, label, placed }`, the names of the two things it joins, its label in the text and, when
   * its bends are not the text's, where they are fixed (a --bend of draw.mjs), so the checks know what it may pass over.
   */
  function arrows(list) {
    labelsByTheirOwn(arrowMarks()(list)).forEach((mark, index) => {
      drawArrow(list[index], mark.labelBox);
      keep(mark);
    });
  }

  // One of `arrows`, with its label in `labelBox`.
  function drawArrow({ from, to, stroke = 'solid', start = null, end = 'arrow', color, label, bends = [] }, labelBox) {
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
    if (label) unmarkedText(labelBox.x, labelBox.y, label, { size: ARROW_LABEL_SIZE, color: color ?? ARROW_LABEL_COLOR });
  }

  /** What the arrows of a holo text drawn on the page pass over, as `crossingsOf` (crossings.mjs) gives it. */
  const crossings = () => crossingsOf(marks);
  /** The same arrow by arrow, also of those between the same things, as `crossingsByArrowOf` (crossings.mjs) gives it. */
  const crossingsByArrow = () => crossingsByArrowOf(marks);

  /**
   * What says what `crossings` would give with more arrows drawn too on the page as it is now, `(list) => crossings`, `list` as `arrows` takes it, before their
   * labels go by their own (`labelsByTheirOwn`), which covers nothing more; they are not drawn.
   */
  function crossingsWithArrows() {
    const [marksOf, crossingsWithMarks] = [arrowMarks(), crossingsWithMore(marks)];
    return (list) => crossingsWithMarks(marksOf(list));
  }

  /** What the measure refuses on the page because a block of it stands over another, as `clashesOf` (refusals.mjs) gives it; `seen` as `drawingFor` takes it. */
  const clashes = (seen) => clashesOf({ says, sources, marks, seen });

  /**
   * The drawing to be written at `path`, checked first (refusals.mjs): throws listing every problem; writes nothing.
   * The arrows of a holo text may pass over what `seen` has, as `crossings` or `crossingsByArrow` gives it: whoever draws has been told of it.
   */
  function drawingFor(path, seen = []) {
    assertDrawable(path, { says, sources, marks, seen }, writtenIn);
    return {
      type: 'excalidraw', version: 2, source: 'holo', holo: { says, sources, ...(signed && { signed }) },
      appState: { viewBackgroundColor: '#121212' }, elements,
    };
  }

  return { text, card, segment, fence, slot, person, claude, figure, arrows, line, lifeline, dot, bullseye, bar, trace, ...pageWords({ add, unmarkedText, unmarkedLine, keep }), crossings, crossingsByArrow, crossingsWithArrows, clashes, arrowLabels, drawingFor };
}
