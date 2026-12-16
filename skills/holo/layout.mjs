// Where each thing of a holo text stands when the text gives no positions: the first drawing, which Claude then retouches.
// The rules are the ones the drawings made by hand from a text followed:
// - the chain the arrows make, from the first arrow the block writes, goes down a column in the middle;
// - a thing tied to one of the column stands beside it, at its height: persons, and what goes to a person, on the left,
//   the rest on the right; a thing tied to nothing stands beside the last one of the column declared before it;
// - a fence wraps its things with a margin, nested too, and its label stays left of the column the arrows come down;
// - two or more scenes, sibling fences no arrow crosses, stand side by side, the same things in the same place;
// - a card is as wide as its words; the label of an arrow down the column stands beside it.
// Every thing is placed in a column or in a lane beside it, below the one before, so none overlaps another and none
// crosses a fence it is not in: the drawing passes the measures of refusals.mjs at the first go. An arrow that passes
// over a thing it does not join stays where it is laid out too: the first drawing turns it around that thing with a bend
// (detours.mjs), and draw.mjs says by name the ones no detour clears, for Claude to retouch with --move or --bend.
import { fencesAround } from './fences.mjs';
import {
  ARROW_LABEL_SIZE, cardHeight, cardWidth, claudeParts, fenceLabelBox, legendSize, measure, personParts, slotSize,
} from './holo.mjs';

/** The room the first drawing leaves, which a drawing made again keeps for what it adds. */
export const ORIGIN = 20;
export const COLUMN_GAP = 60;      // between two things of the column: the arrow between them
export const LANE_GAP = 24;        // between two things one above the other beside the column
export const SIDE_GAP = 80;        // between the column and what stands beside it, if no label asks for more
export const FENCE_MARGIN = 24;    // between the border of a fence and what it holds
const BELOW_LABEL = 14;     // between the label of a fence and what it holds
const LABEL_CLEARANCE = 20; // between the label of a fence and the column that comes down through it
const SCENE_GAP = 40;
const TOP = -1;             // the anchor of what stands above the column: titles, the legend, what nothing ties

const boxAt = ([x, y], { width, height }) => ({ x, y, width, height });
const shifted = (box, dx, dy) => ({ ...box, x: box.x + dx, y: box.y + dy });

/** The smallest box around these boxes; a box of nothing at (0, 0) for none. */
export function bounds(boxes) {
  const left = Math.min(...boxes.map(({ x }) => x));
  const top = Math.min(...boxes.map(({ y }) => y));
  const right = Math.max(...boxes.map(({ x, width }) => x + width));
  const bottom = Math.max(...boxes.map(({ y, height }) => y + height));
  return boxes.length === 0 ? { x: 0, y: 0, width: 0, height: 0 } : { x: left, y: top, width: right - left, height: bottom - top };
}

const single = (width, height) => ({ width, height, parts: [{ x: 0, y: 0, width, height }], at: [0, 0] });
function fromParts(parts) {
  const { x, y, width, height } = bounds(parts);
  return { width, height, parts: parts.map((part) => shifted(part, -x, -y)), at: [-x, -y] };
}
const FIGURE_PARTS = { person: personParts, claude: claudeParts };
const FOOTPRINTS = {
  card: ({ text, corner }) => single(cardWidth(text, { corner }), cardHeight(text, { corner })),
  slot: ({ text }) => { const { width, height } = slotSize(text); return single(width, height); },
  text: ({ text, style }) => { const { width, height } = measure(text, style.fontSize ?? 18); return single(width, height); },
  person: ({ text }) => fromParts(FIGURE_PARTS.person(text)),
  claude: ({ text }) => fromParts(FIGURE_PARTS.claude(text)),
};

/**
 * The room a thing that is not a fence takes: its width and height, the parts an arrow lands on (relative to its
 * top left corner), and `at`, where the page's call puts it (for a person and Claude, the figure, not the corner).
 */
export function footprint(thing) {
  return FOOTPRINTS[thing.kind](thing);
}

/** The parts an arrow lands on, for a thing placed in `box`: the figure and caption of a person or Claude, else the box. */
export function partsAt(thing, box) {
  return thing.kind in FIGURE_PARTS ? footprint(thing).parts.map((part) => shifted(part, box.x, box.y)) : [box];
}

/** How far below the top of a fence what it holds starts, below its label. */
export const headerOf = (fence) => { const label = fenceLabelBox(fence.text); return label.y + label.height + BELOW_LABEL; };
/** The narrowest a fence can be and still hold its label. */
export const labelRoom = (fence) => { const label = fenceLabelBox(fence.text); return label.x + label.width + 14; };

/** The page in which a layout works: the things by name, the children of each fence (null: the top), the arrows, the order. */
function contextOf(things, arrows) {
  const childrenOf = new Map([[null, []], ...things.map(({ name }) => [name, []])]);
  things.forEach((thing) => childrenOf.get(thing.parent).push(thing));
  return { byName: new Map(things.map((thing) => [thing.name, thing])), childrenOf, arrows, order: new Map(things.map(({ name }, index) => [name, index])) };
}

const namesUnder = (thing, context) => [thing.name, ...context.childrenOf.get(thing.name).flatMap((child) => namesUnder(child, context))];

// A block is something placed whole: a thing, a fence with what it holds, a legend, a unit. placeAt writes its boxes.
function thingBlock(thing, context) {
  return thing.kind === 'fence' ? fenceBlock(thing, unitBlock(context.childrenOf.get(thing.name), context)) : leafBlock(thing);
}

function leafBlock(thing) {
  const { width, height } = footprint(thing);
  return { width, height, placeAt: (x, y, out) => out.boxes.set(thing.name, { x, y, width, height }) };
}

function fenceBlock(fence, inside) {
  const header = headerOf(fence);
  const width = Math.max(inside.width + 2 * FENCE_MARGIN, labelRoom(fence));
  const height = header + inside.height + FENCE_MARGIN;
  return {
    width, height,
    placeAt(x, y, out) {
      out.boxes.set(fence.name, { x, y, width, height });
      inside.placeAt(x + FENCE_MARGIN, y + header, out);
    },
  };
}

/** The width and height of the legend of these legend entries of a holo text, each shown as a card of its colour. */
export const legendFootprint = (items) => legendSize(items.map(({ text }) => ({ sample: 'card', text })));
/** The gap between a thing and what stands beside it, wide enough for the labels of the arrows that join them. */
export const sideGap = (arrows) => Math.max(SIDE_GAP, ...arrows.filter(({ label }) => label).map(({ label }) => measure(label, ARROW_LABEL_SIZE).width + 40));

function legendBlock(items) {
  const { width, height } = legendFootprint(items);
  return { width, height, placeAt: (x, y, out) => out.legends.push({ x, y, items }) };
}

/** Blocks already placed, as one block whose top left corner is where the first of them starts. */
function placedBlock(placed) {
  const { x: left, y: top, width, height } = bounds(placed.map(({ block, x, y }) => boxAt([x, y], block)));
  return { width, height, placeAt: (x, y, out) => placed.forEach((item) => item.block.placeAt(x + item.x - left, y + item.y - top, out)) };
}

/** The first chain of the arrows: from the first that starts or ends on a thing that is not a person, the longest of the shortest roads. */
function chainOf(links, context) {
  const walks = (name) => context.byName.get(name).kind !== 'person';
  const start = links.map(({ from, to }) => [from, to].find(walks)).find(Boolean);
  const distance = new Map(start === undefined ? [] : [[start, 0]]);
  const previous = new Map();
  const queue = [...distance.keys()];
  while (queue.length > 0) {
    const at = queue.shift();
    for (const { from, to } of links.filter((link) => link.from === at && walks(link.to) && !distance.has(link.to))) {
      distance.set(to, distance.get(at) + 1);
      previous.set(to, from);
      queue.push(to);
    }
  }
  const [last] = [...distance.keys()].sort((one, other) => distance.get(other) - distance.get(one) || context.order.get(one) - context.order.get(other));
  const chain = [];
  for (let at = last; at !== undefined; at = previous.get(at)) chain.unshift(at);
  return chain;
}

/** What the steps of a column layout share: the unit's things, its arrows, and the thing each name stands for. */
function unitOf(items, arrows, context) {
  const inUnit = new Set(items.flatMap((item) => namesUnder(item, context)));
  const named = new Set(arrows.flatMap(({ from, to }) => [from, to]));
  const standsFor = new Map();
  const visit = (thing, closed) => {
    const whole = closed ?? (thing.kind === 'fence' && named.has(thing.name) ? thing.name : undefined);
    standsFor.set(thing.name, whole ?? thing.name);
    context.childrenOf.get(thing.name).forEach((child) => visit(child, whole));
  };
  items.forEach((item) => visit(item, undefined));
  const fenceInUnit = (name) => {
    const parent = context.byName.get(name).parent;
    return inUnit.has(parent) ? parent : null;
  };
  // Outermost first, as the steps of the layout read them.
  const fencesInUnitAround = (name) => fencesAround(name, fenceInUnit).reverse();
  return { items, arrows, context, standsFor, fencesAround: fencesInUnitAround };
}

/** The column: the chain of the arrows, stopped where it would go back into a fence it has left (a fence is one rectangle). */
function columnOf({ arrows, context, standsFor, fencesAround }) {
  const links = arrows.map((arrow) => ({ ...arrow, from: standsFor.get(arrow.from), to: standsFor.get(arrow.to) })).filter(({ from, to }) => from !== to);
  const chain = chainOf(links, context);
  const left = new Set();
  let end = chain.length;
  chain.reduce((before, name, index) => {
    const around = fencesAround(name);
    before.filter((fence) => !around.includes(fence)).forEach((fence) => left.add(fence));
    if (end === chain.length && around.some((fence) => left.has(fence))) end = index;
    return around;
  }, []);
  const names = chain.slice(0, end);
  return {
    names,
    index: new Map(names.map((name, index) => [name, index])),
    fences: new Set(names.flatMap(fencesAround)),
    blocks: new Map(names.map((name) => [name, thingBlock(context.byName.get(name), context)])),
  };
}

/**
 * What stands beside the column, each with its container (null: the unit; else the column fence it is in), its anchor
 * (the index of the column thing it stands beside, or TOP), its side and its gap from the column.
 * The anchor: the highest column thing an arrow ties it to, else the anchor of a side thing it is tied to, else the
 * last column thing declared before it; within a column fence, one of that fence's.
 */
function sidesOf({ items, arrows, context, standsFor, fencesAround }, column) {
  const childrenIn = (container) => (container === null ? items : context.childrenOf.get(container));
  const sides = [null, ...column.fences].flatMap((container) => childrenIn(container)
    .filter(({ name }) => !column.index.has(name) && !column.fences.has(name))
    .map((thing) => {
      const inside = new Set(namesUnder(thing, context));
      const crossing = arrows.filter(({ from, to }) => inside.has(from) !== inside.has(to))
        .map(({ from, to, label }) => ({ other: inside.has(from) ? to : from, outward: inside.has(from), label }));
      return { thing, container, inside, crossing, block: thingBlock(thing, context) };
    }));
  const ownerOf = new Map(sides.flatMap((side) => [...side.inside].map((name) => [name, side])));
  const anchors = new Map(sides.map((side) => {
    const tied = side.crossing.map(({ other }) => column.index.get(standsFor.get(other))).filter((index) => index !== undefined);
    return [side, tied.length === 0 ? undefined : Math.min(...tied)];
  }));
  let found = true;
  while (found) {
    const through = sides.filter((side) => anchors.get(side) === undefined)
      .map((side) => [side, side.crossing.map(({ other }) => anchors.get(ownerOf.get(other))).find((anchor) => anchor !== undefined)])
      .filter(([, anchor]) => anchor !== undefined);
    through.forEach(([side, anchor]) => anchors.set(side, anchor));
    found = through.length > 0;
  }
  const declaredBefore = (side) => {
    const before = column.names.filter((name) => context.order.get(name) < context.order.get(side.thing.name));
    return before.length === 0 ? TOP : column.index.get(before.at(-1));
  };
  const withinContainer = (side, anchor) => {
    const range = column.names.map((name, index) => [name, index]).filter(([name]) => fencesAround(name).includes(side.container)).map(([, index]) => index);
    return side.container === null ? anchor : Math.min(Math.max(anchor, range[0]), range.at(-1));
  };
  return sides.map((side) => {
    const toPerson = side.crossing.some(({ other, outward }) => outward && context.byName.get(other).kind === 'person');
    return {
      ...side,
      anchor: withinContainer(side, anchors.get(side) ?? declaredBefore(side)),
      side: side.thing.kind === 'person' || toPerson ? 'left' : 'right',
      gap: sideGap(side.crossing),
    };
  });
}

/**
 * Top to bottom: the column, each column fence opening above its first thing and closing below its last and its
 * lanes; each side thing at the height of its anchor, below the one before it in its lane. Gives each placed thing
 * its y, each column fence its top and bottom, and the room the labels of the column's arrows take beside it.
 */
function stackDown({ arrows, context, standsFor, fencesAround }, column, sides) {
  const ys = new Map();
  const spans = new Map();
  const laneBottom = new Map();
  const lane = (container, side) => `${container}\u0000${side}`;
  const labels = [];
  const close = (fence, y) => {
    const span = spans.get(fence);
    const inside = [
      ...column.names.filter((name) => fencesAround(name).includes(fence)).map((name) => ys.get(name) + column.blocks.get(name).height),
      ...['left', 'right'].map((side) => laneBottom.get(lane(fence, side)) ?? -Infinity),
      ...[...column.fences].filter((other) => fencesAround(other).includes(fence)).map((other) => spans.get(other).bottom),
    ];
    span.bottom = Math.max(...inside) + FENCE_MARGIN;
    return Math.max(y, span.bottom + COLUMN_GAP);
  };
  let y = 0;
  const open = [];
  column.names.forEach((name, index) => {
    const around = fencesAround(name);
    while (open.length > 0 && !around.includes(open.at(-1))) y = close(open.pop(), y);
    const opening = around.filter((fence) => !open.includes(fence));
    let top = opening.length > 0 ? y - COLUMN_GAP / 2 : y;
    for (const fence of opening) {
      spans.set(fence, { top });
      top += headerOf(context.byName.get(fence));
      open.push(fence);
    }
    ys.set(name, top);
    for (const side of sides.filter(({ container, anchor }) => anchor === index && (container === null || around.includes(container)))) {
      const floor = side.container === null ? -Infinity : spans.get(side.container).top + headerOf(context.byName.get(side.container));
      const sideY = Math.max(top, (laneBottom.get(lane(side.container, side.side)) ?? -Infinity) + LANE_GAP, floor);
      ys.set(side.thing.name, sideY);
      laneBottom.set(lane(side.container, side.side), sideY + side.block.height);
    }
    const next = column.names[index + 1];
    const between = arrows.filter(({ from, to, label }) => label && [standsFor.get(from), standsFor.get(to)].sort().join() === [name, next].sort().join());
    const labelHeight = Math.max(0, ...between.map(({ label }) => measure(label, ARROW_LABEL_SIZE).height));
    const bottom = top + column.blocks.get(name).height;
    y = bottom + Math.max(COLUMN_GAP, labelHeight + 2 * LANE_GAP);
    between.forEach(({ label }) => labels.push({
      ends: [name, next], ...boxAt([0, (bottom + y) / 2 - labelHeight / 2], { width: measure(label, ARROW_LABEL_SIZE).width + 30, height: labelHeight }),
    }));
  });
  while (open.length > 0) y = close(open.pop(), y);
  return { ys, spans, labels };
}

/**
 * Left and right: the column in the middle, each lane beside what it stands next to, column fences from the innermost
 * out, each wrapping what it holds, its label left of the column when the column comes down into it.
 * Gives each placed thing its x, and each column fence its box.
 */
function spreadAcross({ context, fencesAround }, column, sides, { ys, spans, labels }) {
  const xs = new Map(column.names.map((name) => [name, -column.blocks.get(name).width / 2]));
  const fenceBoxes = new Map();
  const boxOf = (name, block) => boxAt([xs.get(name), ys.get(name)], block);
  const depth = (fence) => fencesAround(fence).length;
  for (const container of [...[...column.fences].sort((one, other) => depth(other) - depth(one)), null]) {
    const direct = (name) => (fencesAround(name).at(-1) ?? null) === container;
    const held = [
      ...column.names.filter(direct).map((name) => boxOf(name, column.blocks.get(name))),
      ...[...column.fences].filter(direct).map((fence) => fenceBoxes.get(fence)),
    ];
    const lanes = sides.filter((side) => side.container === container && side.anchor !== TOP);
    for (const side of lanes) {
      const y = ys.get(side.thing.name);
      const beside = [...held, ...labels].filter((box) => box.y < y + side.block.height + LANE_GAP / 2 && y - LANE_GAP / 2 < box.y + box.height);
      xs.set(side.thing.name, side.side === 'right'
        ? Math.max(0, ...beside.map((box) => box.x + box.width)) + side.gap
        : Math.min(0, ...beside.map((box) => box.x)) - side.gap - side.block.width);
    }
    if (container !== null) {
      const fence = context.byName.get(container);
      const ownLabels = labels.filter(({ ends }) => ends.every((name) => fencesAround(name).includes(container)));
      const contents = bounds([...held, ...ownLabels, ...lanes.map((side) => boxOf(side.thing.name, side.block))]);
      const comesDown = column.names.findIndex((name) => fencesAround(name).includes(container)) > 0;
      const leftEdge = Math.min(contents.x - FENCE_MARGIN, comesDown ? -(labelRoom(fence) + LABEL_CLEARANCE) : Infinity);
      const rightEdge = Math.max(contents.x + contents.width + FENCE_MARGIN, leftEdge + labelRoom(fence));
      const { top, bottom } = spans.get(container);
      fenceBoxes.set(container, { x: leftEdge, y: top, width: rightEdge - leftEdge, height: bottom - top });
    }
  }
  return { xs, fenceBoxes };
}

/**
 * The column and what stands beside it, for the things of one unit (the top, or what a fence holds): the blocks
 * placed, and the blocks that stand above the column (titles, what nothing ties), with their order.
 * A fence an arrow names is placed whole, as one thing; a fence the column goes through opens around it.
 */
function columnLayout(items, arrows, context) {
  const unit = unitOf(items, arrows, context);
  const column = columnOf(unit);
  const sides = sidesOf(unit, column);
  const down = stackDown(unit, column, sides);
  const { xs, fenceBoxes } = spreadAcross(unit, column, sides, down);
  const at = (name) => ({ x: xs.get(name), y: down.ys.get(name) });
  const fenceBlock = (name, { width, height }) => ({ width, height, placeAt: (x, y, out) => out.boxes.set(name, { x, y, width, height }) });
  const placed = [
    ...column.names.map((name) => ({ block: column.blocks.get(name), ...at(name) })),
    ...sides.filter(({ anchor }) => anchor !== TOP).map(({ thing, block }) => ({ block, ...at(thing.name) })),
    ...[...fenceBoxes].map(([name, box]) => ({ block: fenceBlock(name, box), x: box.x, y: box.y })),
    ...down.labels.map(({ x, y, width, height }) => ({ block: { width, height, placeAt: () => {} }, x, y })), // room kept for the label
  ];
  const above = sides.filter(({ anchor }) => anchor === TOP).map(({ thing, block }) => ({ order: context.order.get(thing.name), block }));
  return { placed, above };
}

/**
 * Sibling fences no arrow crosses, as variants: one layout of all their things, keyed by what they are and where.
 * The keys start with the names of the scenes, so the keys of scenes inside scenes never meet the names around them.
 */
function scenesBlock(scenes, context) {
  const keyOf = new Map();
  const merged = [];
  const sceneNames = scenes.map(({ name }) => name);
  for (const scene of scenes) {
    const seen = new Map();
    const walk = (thing, parentKey) => {
      const what = JSON.stringify([sceneNames, thing.kind, thing.text, thing.corner, thing.style.fontSize, parentKey]);
      const key = `${what}#${seen.get(what) ?? 0}`;
      seen.set(what, (seen.get(what) ?? 0) + 1);
      keyOf.set(thing.name, key);
      if (!merged.some(({ name }) => name === key)) merged.push({ ...thing, name: key, parent: parentKey });
      context.childrenOf.get(thing.name).forEach((child) => walk(child, key));
    };
    context.childrenOf.get(scene.name).forEach((child) => walk(child, null));
  }
  const arrows = context.arrows.filter(({ from, to }) => keyOf.has(from) && keyOf.has(to))
    .map((arrow) => ({ ...arrow, from: keyOf.get(arrow.from), to: keyOf.get(arrow.to) }));
  const mergedContext = contextOf(merged, arrows);
  const inside = unitBlock(mergedContext.childrenOf.get(null), mergedContext);
  const widest = Math.max(inside.width + 2 * FENCE_MARGIN, ...scenes.map(labelRoom));
  const variants = scenes.map((scene) => {
    const frame = fenceBlock(scene, { ...inside, width: widest - 2 * FENCE_MARGIN });
    return {
      ...frame,
      placeAt(x, y, out) {
        const all = { boxes: new Map(), legends: [] };
        frame.placeAt(x, y, all);
        const own = namesUnder(scene, context);
        own.filter((name) => context.byName.get(name).kind !== 'legend')
          .forEach((name) => out.boxes.set(name, all.boxes.get(name === scene.name ? name : keyOf.get(name))));
        const ownKeys = new Map(own.map((name) => [keyOf.get(name), context.byName.get(name)]));
        all.legends.map((legend) => ({ ...legend, items: legend.items.filter(({ name }) => ownKeys.has(name)).map(({ name }) => ownKeys.get(name)) }))
          .filter(({ items }) => items.length > 0).forEach((legend) => out.legends.push(legend));
      },
    };
  });
  return placedBlock(variants.map((block, index) => ({ block, x: index * (widest + SCENE_GAP), y: 0 })));
}

/** The things of one unit, in one block: above, the titles and the legend; the column and what is beside it; below, the scenes. */
function unitBlock(items, context) {
  const inUnit = new Set(items.flatMap((item) => namesUnder(item, context)));
  const arrows = context.arrows.filter(({ from, to }) => inUnit.has(from) && inUnit.has(to));
  const isolated = items.filter((item) => {
    const inside = new Set(namesUnder(item, context));
    return item.kind === 'fence' && arrows.every(({ from, to }) => inside.has(from) === inside.has(to));
  });
  const scenes = isolated.length >= 2 ? isolated : [];
  const legend = items.filter(({ kind }) => kind === 'legend');
  const { placed, above } = columnLayout(items.filter((item) => !scenes.includes(item) && item.kind !== 'legend'), arrows, context);
  const heading = [...above, ...(legend.length > 0 ? [{ order: context.order.get(legend[0].name), block: legendBlock(legend) }] : [])]
    .sort((one, other) => one.order - other.order);
  const body = bounds(placed.map(({ block, x, y }) => boxAt([x, y], block)));
  const stacked = [];
  let y = 0;
  for (const { block } of heading) {
    stacked.push({ block, x: body.x, y });
    y += block.height + LANE_GAP;
  }
  const headingHeight = stacked.length === 0 ? 0 : stacked.at(-1).y + stacked.at(-1).block.height + COLUMN_GAP;
  const below = body.y + body.height + (placed.length > 0 ? COLUMN_GAP : 0);
  return placedBlock([
    ...stacked,
    ...placed.map((item) => ({ ...item, y: item.y - body.y + headingHeight })),
    ...(scenes.length > 0 ? [{ block: scenesBlock(scenes, context), x: body.x, y: below - body.y + headingHeight }] : []),
  ]);
}

/**
 * Where every thing of a flowchart block stands, `{ things, arrows }` as `readFlowchart` gives them:
 * `{ boxes, legends }`, with `boxes` a box
 * `{ x, y, width, height }` by name for every thing but legend entries, and `legends` the legends `{ x, y, items }`.
 */
export function placeThings({ things, arrows }) {
  const context = contextOf(things, arrows);
  const out = { boxes: new Map(), legends: [] };
  unitBlock(context.childrenOf.get(null), context).placeAt(ORIGIN, ORIGIN, out);
  return out;
}
