// Where the arrows of a holo text start and end, once its things are placed: from the border of one thing to the border
// of the other, so each end lands on what it names (MEASURED in THE-WAY.md), through the
// points of its `bends` when the arrow has them, which Claude gives in the command (`--bend`).
import { arrivalsApart } from './arrivals.mjs';
import { ARROW_LABEL_SIZE, measure } from './holo.mjs';
import { bounds, centre, partsAt } from './thing-room.mjs';

const PARALLEL_SPACING = 14; // between two arrows that join the same two things, plus the height of their labels


const inside = ({ x, y, width, height }, [px, py]) => px >= x && px <= x + width && py >= y && py <= y + height;
const distance = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
const bendsOf = ({ bends = [] }) => bends;
/** The two things an arrow joins, in either direction: arrows with the same one run side by side (`arrowEnds`). */
export const pairOf = ({ from, to }) => [from, to].sort().join('\u0000');

/** Where the straight line from a point of `box` toward `target` crosses its border; on the border nearest a target inside. */
function borderToward(box, from, target) {
  const start = [Math.min(Math.max(from[0], box.x), box.x + box.width), Math.min(Math.max(from[1], box.y), box.y + box.height)];
  const exits = [0, 1].map((axis) => {
    const [low, size] = axis === 0 ? [box.x, box.width] : [box.y, box.height];
    const step = target[axis] - start[axis];
    return step === 0 ? Infinity : ((step > 0 ? low + size : low) - start[axis]) / step;
  });
  const along = Math.min(...exits);
  const nearest = [
    [box.x, target[1]], [box.x + box.width, target[1]], [target[0], box.y], [target[0], box.y + box.height],
  ].sort((one, other) => distance(one, target) - distance(other, target))[0];
  return inside(box, target) ? nearest : start.map((value, axis) => value + along * (target[axis] - value));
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

/** What an arrow that ends at the point `end` lands on, of the `parts` of a thing, as `arrivalsApart` (arrivals.mjs) asks it: the lines the parts are drawn by, or the part it touches. */
function landingAt(parts, end) {
  const lines = parts.flatMap((part) => part.lines ?? []);
  const away = ({ x, y, width, height }) => Math.hypot(Math.max(x - end[0], 0, end[0] - x - width), Math.max(y - end[1], 0, end[1] - y - height));
  const part = parts.reduce((nearest, other) => (away(other) < away(nearest) ? other : nearest));
  // Past the point, inside the thing, as far as its middle stands.
  const beyond = (start, point) => point.map((value, axis) => value + (value - start[axis]) * (distance(point, centre(bounds(parts))) / (distance(start, point) || 1)));
  return lines.length > 0 ? { box: bounds(parts), onto: (start, point) => linesToward(lines, beyond(start, point), start) } : { box: part, onto: (start, point) => point };
}

/** The parts an arrow lands on, by the name of each thing of `things` placed in `boxes`; a legend has none. */
const partsAmong = (things, boxes) => new Map(things.filter(({ kind }) => kind !== 'legend').map((thing) => [thing.name, partsAt(thing, boxes.get(thing.name))]));

/**
 * The start and end of each arrow, `[[x, y], [x, y]]` in whole pixels, for the things of a flowchart block (as
 * `readFlowchart` gives them) placed in `boxes` (by name). Arrows that join the same two things, in either
 * direction, run side by side instead of one on the other, a label apart if they carry one; those that come side by side from different
 * things to one land apart on it (arrivals.mjs). An arrow with `bends`
 * (`[[x, y], ...]`, in the order it passes them) leaves toward its first bend and arrives from its last, and takes no
 * place among those side by side. `partsByName`, `partsAmong` of those things, is given by who asks more than once.
 */
export function arrowEnds(arrows, things, boxes, partsByName = partsAmong(things, boxes)) {
  const pairs = arrows.map(pairOf);
  const ends = arrows.map((arrow, index) => {
    const bends = bendsOf(arrow);
    const together = arrows.filter((other, otherIndex) => pairs[otherIndex] === pairs[index] && bendsOf(other).length === 0);
    const [firstCentre, secondCentre] = [arrow.from, arrow.to].sort().map((name) => centre(bounds(partsByName.get(name))));
    const length = distance(firstCentre, secondCentre) || 1;
    const across = [-(secondCentre[1] - firstCentre[1]) / length, (secondCentre[0] - firstCentre[0]) / length];
    const spacing = PARALLEL_SPACING + Math.max(0, ...together.filter(({ label }) => label).map(({ label }) => measure(label, ARROW_LABEL_SIZE).height));
    const offset = bends.length > 0 ? 0 : (together.indexOf(arrow) - (together.length - 1) / 2) * spacing;
    const shift = across.map((value) => value * offset);
    const toward = bends.length > 0 ? bends[0] : centre(bounds(partsByName.get(arrow.to))).map((value, axis) => value + shift[axis]);
    const start = endOn(partsByName.get(arrow.from), shift, toward);
    const end = endOn(partsByName.get(arrow.to), shift, bends.length > 0 ? bends.at(-1) : start);
    return [start, end].map((point) => point.map(Math.round));
  });
  return arrivalsApart(ends, arrows, (name, end) => landingAt(partsByName.get(name), end));
}

/** What gives the points each arrow passes among `things` placed in `boxes`, `(arrows) => paths`: `[start, ...bends, end]` in whole pixels for each, in the same order. */
export function arrowPathsAmong(things, boxes) {
  const partsByName = partsAmong(things, boxes);
  return (arrows) => arrowEnds(arrows, things, boxes, partsByName).map(([start, end], index) => [start, ...bendsOf(arrows[index]).map((bend) => bend.map(Math.round)), end]);
}

/** The points each of `arrows` passes, as `arrowPathsAmong` gives them, for who asks once. */
export const arrowPaths = (arrows, things, boxes) => arrowPathsAmong(things, boxes)(arrows);
