// Where the arrows of a holo text start and end, once its things are placed: from the border of one thing to the border
// of the other, so each end lands on what it names (MEASURED in THE-WAY.md), through the
// points of its `bends` when the arrow has them, which Claude gives in the command (`--bend`).
import { drawnLine } from './drawn-line.mjs';
import { ARROW_LABEL_SIZE, measure } from './holo.mjs';
import { contains, passingOver } from './strokes.mjs';
import { FILLED_KINDS } from './thing-kinds.mjs';
import { bounds, nameBoxAt, partsAt } from './thing-room.mjs';

const PARALLEL_SPACING = 14; // between two arrows that join the same two things, plus the height of their labels
const NOT_SHIFTED = [0, 0];

const centre = ({ x, y, width, height }) => [x + width / 2, y + height / 2];
const inside = ({ x, y, width, height }, [px, py]) => px >= x && px <= x + width && py >= y && py <= y + height;
const distance = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
const bendsOf = ({ bends = [] }) => bends;
const inWholePixels = (points) => points.map((point) => point.map(Math.round));
/** The two things an arrow joins, in either direction: arrows with the same one run side by side (`arrowEnds`). */
export const pairOf = ({ from, to }) => [from, to].sort().join('\u0000');

/** The point of each side of `box` nearest `target`, the nearest first. */
const borderPointsNearest = (box, target) => [
  [box.x, target[1]], [box.x + box.width, target[1]], [target[0], box.y], [target[0], box.y + box.height],
].sort((one, other) => distance(one, target) - distance(other, target));

/** Where the straight line from a point of `box` toward `target` crosses its border; on the border nearest a target inside. */
function borderToward(box, from, target) {
  const start = [Math.min(Math.max(from[0], box.x), box.x + box.width), Math.min(Math.max(from[1], box.y), box.y + box.height)];
  const exits = [0, 1].map((axis) => {
    const [low, size] = axis === 0 ? [box.x, box.width] : [box.y, box.height];
    const step = target[axis] - start[axis];
    return step === 0 ? Infinity : ((step > 0 ? low + size : low) - start[axis]) / step;
  });
  const along = Math.min(...exits);
  return inside(box, target) ? borderPointsNearest(box, target)[0] : start.map((value, axis) => value + along * (target[axis] - value));
}

/**
 * Where the ray from the point `from`, inside what is drawn by `lines`, toward `target` leaves it: the farthest place it crosses
 * one of them, since a shape is seen from its middle; the point of the lines nearest the target when it crosses none.
 */
function linesToward(lines, from, target) {
  const [dx, dy] = [target[0] - from[0], target[1] - from[1]];
  const exits = lines.flatMap((line) => line.slice(1).flatMap(([toX, toY], index) => {
    const [fromX, fromY] = line[index];
    const [edgeX, edgeY] = [toX - fromX, toY - fromY];
    const cross = dx * edgeY - dy * edgeX;
    const [gapX, gapY] = [fromX - from[0], fromY - from[1]];
    const onRay = (gapX * edgeY - gapY * edgeX) / cross;
    const onEdge = (gapX * dy - gapY * dx) / cross;
    return cross !== 0 && onRay > 0 && onEdge >= 0 && onEdge <= 1 ? [onRay] : [];
  }));
  return exits.length > 0 ? [from[0] + Math.max(...exits) * dx, from[1] + Math.max(...exits) * dy]
    : lines.flat().sort((one, other) => distance(one, target) - distance(other, target))[0];
}

/**
 * The point of a thing where an arrow toward `target` leaves it: on the `lines` its parts are drawn by, seen from the middle of the whole
 * thing, so an arrow from its side meets the part that stands at that height; when it has none, on the border of the part nearest the target.
 */
function endOn(parts, shift, target) {
  const lines = parts.flatMap((part) => part.lines ?? []);
  const middleOf = (box) => centre(box).map((value, axis) => value + shift[axis]);
  return lines.length > 0 ? linesToward(lines, middleOf(bounds(parts)), target)
    : parts.map((part) => borderToward(part, middleOf(part), target)).sort((one, other) => distance(one, target) - distance(other, target))[0];
}

/** The ends of an arrow with bends: it leaves toward its first and arrives from its last. */
const bentEnds = ({ from, to, bends }, partsByName) => inWholePixels(
  [endOn(partsByName.get(from), NOT_SHIFTED, bends[0]), endOn(partsByName.get(to), NOT_SHIFTED, bends.at(-1))],
);

/**
 * The ends of each of `together`, the arrows with no bends between the two things `names` (sorted), side by side, in their order.
 * Each thing is seen at its middle. But a fence that holds the other is seen at a point of its border, since from inside it
 * an arrow reaches it there and not on the way to its own middle: of the point of each side nearest the middle of the other,
 * the nearest that all of `together` reach passing over none of `barring`, the parts of the other things and the names of
 * the fences, judged on the lines the page draws (MEASURED in THE-WAY.md); the nearest when none is free, and the measure says it.
 */
function straightEnds(together, names, partsByName, barring) {
  const boxes = names.map((name) => bounds(partsByName.get(name)));
  const middles = new Map(names.map((name, index) => [name, centre(boxes[index])]));
  const holding = boxes.findIndex((box, index) => contains(box, boxes[1 - index]));
  const ways = holding < 0 ? [middles]
    : borderPointsNearest(boxes[holding], middles.get(names[1 - holding])).map((point) => new Map([...middles, [names[holding], point]]));
  const spacing = PARALLEL_SPACING + Math.max(0, ...together.filter(({ label }) => label).map(({ label }) => measure(label, ARROW_LABEL_SIZE).height));

  const endsSeen = (way) => {
    const [first, second] = names.map((name) => way.get(name));
    const length = distance(first, second) || 1;
    const across = [-(second[1] - first[1]) / length, (second[0] - first[0]) / length];
    return together.map(({ from, to }, place) => {
      const shift = across.map((value) => value * (place - (together.length - 1) / 2) * spacing);
      const seen = (name) => way.get(name).map((value, axis) => value + shift[axis]);
      // The holder ends the arrow at the very point it is seen at: a point of its border nearer the other may be on a barred side.
      const endOf = (name, target) => (name === names[holding] ? seen(name) : endOn(partsByName.get(name), shift, target));
      const start = endOf(from, seen(to));
      return inWholePixels([start, endOf(to, start)]);
    });
  };
  const isFree = (way) => !endsSeen(way).some((ends) => barring.some(passingOver(drawnLine(ends))));

  return endsSeen((ways.length > 1 ? ways.find(isFree) : undefined) ?? ways[0]);
}

/**
 * The start and end of each arrow, `[[x, y], [x, y]]` in whole pixels, for the things of a flowchart block (as
 * `readFlowchart` gives them) placed in `boxes` (by name). Arrows that join the same two things, in either
 * direction, run side by side instead of one on the other, a label apart if they carry one. An arrow with `bends`
 * (`[[x, y], ...]`, in the order it passes them) leaves toward its first bend and arrives from its last, and takes no
 * place among those side by side.
 */
export function arrowEnds(arrows, things, boxes) {
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  const partsByName = new Map(drawn.map((thing) => [thing.name, partsAt(thing, boxes.get(thing.name))]));
  const filled = drawn.filter(({ kind }) => FILLED_KINDS.has(kind));
  // A line over the name of a fence hides it, whatever the arrow joins (`crossingsAmong`, strokes.mjs).
  const fenceNames = drawn.filter(({ kind }) => kind === 'fence').map((fence) => nameBoxAt(fence, boxes.get(fence.name)));

  const pairs = arrows.map(pairOf);
  return arrows.map((arrow, index) => {
    const together = arrows.filter((other, otherIndex) => pairs[otherIndex] === pairs[index] && bendsOf(other).length === 0);
    const names = [arrow.from, arrow.to].sort();
    const barring = [...filled.filter(({ name }) => !names.includes(name)).flatMap(({ name }) => partsByName.get(name)), ...fenceNames];
    return bendsOf(arrow).length > 0 ? bentEnds(arrow, partsByName) : straightEnds(together, names, partsByName, barring)[together.indexOf(arrow)];
  });
}

/** The points each arrow passes, `[start, ...bends, end]` in whole pixels, for each of `arrows`, in the same order. */
export function arrowPaths(arrows, things, boxes) {
  return arrowEnds(arrows, things, boxes).map(([start, end], index) => [start, ...bendsOf(arrows[index]).map((bend) => bend.map(Math.round)), end]);
}
