// Builds an .excalidraw file from a script: holo({ says, sources }) returns a page that collects elements,
// save() checks them (refusals.mjs) and writes them with the sentence the drawing says and where the source says so.
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertDrawable } from './refusals.mjs';

const CHARACTER_WIDTH = 0.55;
const LINE_HEIGHT = 1.25;
const PADDING = 16;
const CORNER_INSET = 12;
const CORNER_SIZE = 13;
const FIGURE = { head: 16, arms: 22, armsFrom: -4, armsTo: 20, hips: 34, feet: 46 };
const BURST = { rays: 12, outer: 26, inner: 7, shortBy: 6, color: '#d97757' };
const DASHED_GRAY = '#9a9a9a';
const renderPath = fileURLToPath(new URL('./render.mjs', import.meta.url));

function lightTint(color) {
  const channels = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
  return `#${channels.map((channel) => Math.round(channel + (255 - channel) * 0.6).toString(16).padStart(2, '0')).join('')}`;
}

const boxOf = ({ x, y, width, height }) => ({ x, y, width, height });

function measure(text, size) {
  const lines = text.split('\n');
  const longest = Math.max(...lines.map((line) => line.length));
  return { width: CHARACTER_WIDTH * size * longest, height: LINE_HEIGHT * size * lines.length };
}

/** How tall `page.card` draws a card with this text, corner word and size: known before drawing it. */
export function cardHeight(content, { corner, size = 18 } = {}) {
  const cornerHeight = corner ? measure(corner, CORNER_SIZE).height : 0;
  return measure(content, size).height + 2 * PADDING + cornerHeight;
}

export function holo({ says, sources, background = '#121212' } = {}) {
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

  function text(x, y, content, options) {
    const element = unmarkedText(x, y, content, options);
    marks.push({ kind: 'text', name: content, box: boxOf(element) });
    return element;
  }

  function card(x, y, width, content, { color, corner, opacity = 100, size = 18 } = {}) {
    const words = measure(content, size);
    const cornerWords = corner ? measure(corner, CORNER_SIZE) : { width: 0, height: 0 };
    const height = cardHeight(content, { corner, size });
    add('rectangle', x, y, width, height, {
      strokeColor: color, backgroundColor: color, roundness: { type: 3 }, opacity,
    });
    unmarkedText(x + PADDING, y + PADDING, content, { size, opacity });
    if (corner) unmarkedText(x + width - CORNER_INSET, y + height - cornerWords.height - 8, corner, { size: CORNER_SIZE, color: lightTint(color), align: 'right', opacity });
    marks.push({
      kind: 'card', name: content, box: { x, y, width, height },
      words: [
        { text: content, width: words.width, room: width - 2 * PADDING },
        ...(corner ? [{ text: corner, width: cornerWords.width, room: width - PADDING - CORNER_INSET }] : []),
      ],
    });
    return height;
  }

  function fence(x, y, width, height, label, { color, opacity = 18 } = {}) {
    add('rectangle', x, y, width, height, { backgroundColor: color, roundness: { type: 3 }, opacity });
    add('rectangle', x, y, width, height, { strokeColor: color, strokeWidth: 2, roughness: 1, roundness: { type: 3 } });
    unmarkedText(x + 14, y + 10, label, { size: 16 });
    marks.push({ kind: 'fence', name: label, box: { x, y, width, height } });
  }

  function slot(x, y, width, height, content) {
    add('rectangle', x, y, width, height, {
      strokeColor: DASHED_GRAY, strokeStyle: 'dashed', fillStyle: 'hachure', roughness: 1, roundness: { type: 3 },
    });
    const { height: textHeight } = measure(content, 14);
    unmarkedText(x + width / 2, y + (height - textHeight) / 2, content, { size: 14, color: DASHED_GRAY, align: 'center' });
    marks.push({ kind: 'slot', name: content, box: { x, y, width, height } });
  }

  function unmarkedLine(from, to, { color = '#6f6f6f', width = 3, opacity = 100 } = {}) {
    return add('line', from[0], from[1], Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]), {
      points: [[0, 0], [to[0] - from[0], to[1] - from[1]]], strokeColor: color, strokeWidth: width, opacity,
      roundness: null, startArrowhead: null, endArrowhead: null,
    });
  }

  function line(from, to, options) {
    const element = unmarkedLine(from, to, options);
    marks.push({ kind: 'line', from, to });
    return element;
  }

  function person(x, y, caption, { color = '#e6e6e6' } = {}) {
    const { head, arms, armsFrom, armsTo, hips, feet } = FIGURE;
    const spine = x + head / 2;
    const limb = { color, width: 2 };
    add('ellipse', x, y, head, head, { strokeColor: color, strokeWidth: 2, roughness: 1 });
    unmarkedLine([spine, y + head], [spine, y + hips], limb);
    unmarkedLine([x + armsFrom, y + arms], [x + armsTo, y + arms], limb);
    unmarkedLine([spine, y + hips], [x, y + feet], limb);
    unmarkedLine([spine, y + hips], [x + head, y + feet], limb);
    if (caption) text(x + 30, y + head / 2 - measure(caption, 15).height / 2, caption, { size: 15, color });
    marks.push({ kind: 'person', name: caption, box: { x: x + armsFrom, y, width: armsTo - armsFrom, height: feet } });
  }

  /** The Claude mark: its terracotta burst centred on (x, y), the caption to its left. One mark for the checks, as `person`. */
  function claude(x, y, caption) {
    const { rays, outer, inner, shortBy, color } = BURST;
    for (let ray = 0; ray < rays; ray += 1) {
      const angle = (ray / rays) * 2 * Math.PI, length = outer - (ray % 2) * shortBy;
      unmarkedLine([x + inner * Math.cos(angle), y + inner * Math.sin(angle)], [x + length * Math.cos(angle), y + length * Math.sin(angle)], { color, width: 5 });
    }
    text(x - outer - 8, y - 9, caption, { size: 15, color, align: 'right' });
    marks.push({ kind: 'claude', name: caption, box: { x: x - outer, y: y - outer, width: 2 * outer, height: 2 * outer } });
  }

  function arrow(from, to, { dotted = false, color = '#f2f2f2', width = 2, label } = {}) {
    add('arrow', from[0], from[1], Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]), {
      points: [[0, 0], [to[0] - from[0], to[1] - from[1]]], strokeColor: color, strokeWidth: width,
      strokeStyle: dotted ? 'dotted' : 'solid', roughness: 1, roundness: null, startArrowhead: null, endArrowhead: 'arrow',
    });
    if (label) {
      const { height } = measure(label, 14);
      unmarkedText((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 8 - height, label, { size: 14, color, align: 'center' });
    }
    marks.push({ kind: 'arrow', name: label, from, to });
  }

  function legend(x, y, items) {
    let cursor = y;
    for (const { sample, color, text: label } of items) {
      const rowHeight = sample === 'person' ? FIGURE.feet : 26;
      if (sample === 'card') add('rectangle', x, cursor, 60, 26, { strokeColor: color, backgroundColor: color, roundness: { type: 3 } });
      if (sample === 'fence') {
        add('rectangle', x, cursor, 60, 26, { backgroundColor: color, roundness: { type: 3 }, opacity: 18 });
        add('rectangle', x, cursor, 60, 26, { strokeColor: color, strokeWidth: 2, roughness: 1, roundness: { type: 3 } });
      }
      if (sample === 'dashed') add('rectangle', x, cursor, 60, 26, { strokeColor: color ?? DASHED_GRAY, strokeStyle: 'dashed', roughness: 1, roundness: { type: 3 } });
      if (sample === 'person') person(x + 22, cursor, '', { color });
      unmarkedText(x + 76, cursor + (rowHeight - measure(label, 16).height) / 2, label, { size: 16 });
      cursor += rowHeight + 12;
    }
    return cursor - y - 12;
  }

  /** The drawing `save` writes to `path`, checked first (refusals.mjs): throws listing every problem; writes nothing. */
  function drawingFor(path) {
    assertDrawable(path, { says, sources, marks });
    return {
      type: 'excalidraw', version: 2, source: 'holo', holo: { says, sources },
      appState: { viewBackgroundColor: background }, elements,
    };
  }

  function save(path, { render = false } = {}) {
    writeFileSync(path, JSON.stringify(drawingFor(path), null, 2));
    if (render) process.stdout.write(execFileSync(process.execPath, [renderPath, path], { encoding: 'utf8' }));
    process.stdout.write([`says: ${says}`, ...sources.map((source) => `source: ${source}`)].join('\n').concat('\n'));
    return path;
  }

  return { measure, text, card, fence, slot, person, claude, arrow, line, legend, drawingFor, save };
}
