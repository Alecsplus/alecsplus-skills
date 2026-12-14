// Where the arrows of a holo text start and end, once its things are placed: from the border of one thing to the border
// of the other, so each end lands on what it names (MEASURED in THE-WAY.md); straight, or through the points of its
// `bends` when the arrow has them, which Claude puts by hand.
import { ARROW_LABEL_SIZE, measure } from './holo.mjs';
import { bounds, partsAt } from './layout.mjs';

const PARALLEL_SPACING = 14; // between two arrows that join the same two things, plus the height of their labels

const centre = ({ x, y, width, height }) => [x + width / 2, y + height / 2];
const inside = ({ x, y, width, height }, [px, py]) => px >= x && px <= x + width && py >= y && py <= y + height;
const distance = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
const bendsOf = ({ bends = [] }) => bends;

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

/** The point of the parts of a thing where an arrow toward `target` leaves it: on the part nearest the target. */
function endOn(parts, shift, target) {
  return parts.map((part) => borderToward(part, centre(part).map((value, axis) => value + shift[axis]), target))
    .sort((one, other) => distance(one, target) - distance(other, target))[0];
}


/**
 * The start and end of each arrow, `[[x, y], [x, y]]` in whole pixels, for the things read by `readHoloText` placed in
 * `boxes` (by name). Arrows that join the same two things, in either direction, run side by side instead of one on
 * the other, a label apart if they carry one. An arrow with `bends` (`[[x, y], ...]`, in the order it passes them)
 * leaves toward its first bend and arrives from its last, and takes no place among those side by side.
 */
export function arrowEnds(arrows, things, boxes) {
  const partsByName = new Map(things.filter(({ kind }) => kind !== 'legend').map((thing) => [thing.name, partsAt(thing, boxes.get(thing.name))]));
  const pairOf = ({ from, to }) => [from, to].sort().join('\u0000');
  return arrows.map((arrow) => {
    const bends = bendsOf(arrow);
    const together = arrows.filter((other) => pairOf(other) === pairOf(arrow) && bendsOf(other).length === 0);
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
}

/** The points each arrow passes, `[start, ...bends, end]` in whole pixels, for each of `arrows`, in the same order. */
export function arrowPaths(arrows, things, boxes) {
  return arrowEnds(arrows, things, boxes).map(([start, end], index) => [start, ...bendsOf(arrows[index]).map((bend) => bend.map(Math.round)), end]);
}

/**
 * The lines each arrow is drawn as, `[[from, to], ...]` for each of `arrows`, in the same order: what the arrow
 * occupies on the page, for whoever asks if a place is free of it. An arrow is a line for each stretch between its points.
 */
export function arrowStrokes(arrows, things, boxes) {
  return arrowPaths(arrows, things, boxes).map((path) => path.slice(1).map((point, index) => [path[index], point]));
}
