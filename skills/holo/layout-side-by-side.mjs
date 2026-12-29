// The fences a first drawing puts side by side across its direction (layout.mjs): those of a row (fence-rows.mjs), and the scenes, sibling
// fences no arrow crosses. What each holds is laid out by whoever asks, with the function it gives.
import { withFenceRows } from './fence-rows.mjs';
import { fenceBlock, keptRoom, laidOut, laidOutBlock } from './layout-blocks.mjs';
import { frameBoxAt } from './layout-column.mjs';
import { contextOf, directionIn, hasRow, heldIn, namesUnder, roomBefore } from './layout-things.mjs';
import { fenceRoom } from './thing-room.mjs';

const FENCE_GAP = 40; // between two fences side by side

/**
 * The fences of a row side by side across `direction`, all as long as the longest, what each holds, as `insideBlock(fence, context,
 * direction)` lays it out, at its start.
 */
export function rowBlock(row, context, direction, insideBlock) {
  const fences = context.childrenOf.get(row.name).map((fence) => ({ fence, inside: insideBlock(fence, context, direction) }));
  const longest = Math.max(...fences.map(({ fence, inside }) => direction.frameSize(fenceBlock(fence, inside)).length));
  let across = 0;
  return laidOutBlock(fences.map(({ fence, inside }) => {
    const { alongStart, alongEnd } = fenceRoom(fence, direction);
    const whole = frameBoxAt([0, 0], { ...direction.frameSize(inside), length: longest - (alongStart + alongEnd) });
    const lengthened = laidOutBlock([laidOut(inside, [0, 0], direction), { block: keptRoom(direction.pageBox(whole)), ...whole }], direction);
    const placed = laidOut(fenceBlock(fence, lengthened), [0, across], direction);
    across += placed.breadth + FENCE_GAP;
    return placed;
  }), direction);
}

/**
 * Sibling fences no arrow crosses, as variants: one layout of all their things, keyed by what they are and where, along
 * the direction they say, side by side across `direction`.
 * `unitBlock(things, context, direction)` lays them out.
 * The keys start with the names of the scenes, so the keys of scenes inside scenes never meet the names around them.
 */
export function scenesBlock(scenes, context, direction, unitBlock) {
  const keyOf = new Map();
  const merged = [];
  const sceneNames = scenes.map(({ name }) => name);
  for (const scene of scenes) {
    const seen = new Map();
    const walk = (thing, parentKey) => {
      const what = JSON.stringify([sceneNames, thing.kind, thing.shape, thing.figure, thing.text, thing.corner, thing.style.fontSize, thing.direction, parentKey]);
      const key = `${what}#${seen.get(what) ?? 0}`;
      seen.set(what, (seen.get(what) ?? 0) + 1);
      keyOf.set(thing.name, key);
      if (!merged.some(({ name }) => name === key)) merged.push({ ...thing, name: key, parent: parentKey });
      heldIn(thing.name, context).forEach((child) => walk(child, key));
    };
    heldIn(scene.name, context).forEach((child) => walk(child, null));
  }
  const arrows = context.arrows.filter(({ from, to }) => keyOf.has(from) && keyOf.has(to))
    .map((arrow) => ({ ...arrow, from: keyOf.get(arrow.from), to: keyOf.get(arrow.to) }));
  // The scenes laid out as one keep the rows they have; scenes with none get none from being merged.
  const haveRows = scenes.some((scene) => hasRow(scene, context));
  // What is one in the scenes has before it the most room any of them has.
  const room = [...keyOf].reduce((most, [name, key]) => most.set(key, Math.max(most.get(key) ?? 0, roomBefore([name], context))), new Map());
  const mergedContext = contextOf(haveRows ? withFenceRows(merged, arrows) : merged, arrows, room);
  const inside = unitBlock(mergedContext.childrenOf.get(null), mergedContext, directionIn(scenes[0], direction));
  const broadest = Math.max(...scenes.map((scene) => direction.frameSize(fenceBlock(scene, inside)).breadth));
  const variants = scenes.map((scene) => {
    const room = fenceRoom(scene, direction);
    const insideSize = { ...direction.frameSize(inside), breadth: broadest - (room.acrossStart + room.acrossEnd) };
    const { width, height } = direction.pageBox(frameBoxAt([0, 0], insideSize));
    const frame = fenceBlock(scene, { ...inside, width, height });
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
  return laidOutBlock(variants.map((block, index) => laidOut(block, [0, index * (broadest + FENCE_GAP)], direction)), direction);
}
