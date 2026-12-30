// Where the arrows of a holo text start and end, once its things are placed: from the border of one thing to the border
// of the other, so each end lands on what it names (MEASURED in THE-WAY.md), through the
// points of its `bends` when the arrow has them, which Claude gives in the command (`--bend`).
import { drawnLine, leftOf } from './drawn-line.mjs';
import { endsApart } from './ends-apart.mjs';
import { ARROW_LABEL_SIZE, measure } from './holo.mjs';
import { remembered } from './remembered.mjs';
import { contains, distance, passingOver } from './strokes.mjs';
import { FILLED_KINDS } from './thing-kinds.mjs';
import { bounds, centre, nameBoxAt, partsAt } from './thing-room.mjs';

const PARALLEL_SPACING = 14; // between two arrows that join the same two things, plus the height of their labels
const NOT_SHIFTED = [0, 0];

const inside = ({ x, y, width, height }, [px, py]) => px >= x && px <= x + width && py >= y && py <= y + height;

const bendsOf = ({ bends = [] }) => bends;
const inWholePixels = (points) => points.map((point) => point.map(Math.round));
/** How long these straight arrows are, all together. */
const lengthOf = (ends) => ends.reduce((total, [start, end]) => total + distance(start, end), 0);
/** Whether two opposite ones of `arrows`, whose `ends` these are, end on the same point of a thing, where they would cross. */
const oppositeMeet = (arrows, ends) => arrows.some(({ from }, index) => arrows.some(({ to }, other) => from === to && String(ends[index][0]) === String(ends[other][1])));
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

/** What puts first, of the points of a thing, the nearest `target`. */
const nearestTo = (target) => (one, other) => distance(one, target) - distance(other, target);
/** What puts first the nearest the straight line through `from` and `target`; of those as near it, the nearest `target`. */
function nearestToWay(from, target) {
  const [acrossX, acrossY] = leftOf(from, target);
  const aside = ([x, y]) => Math.abs((x - from[0]) * acrossX + (y - from[1]) * acrossY);
  return (one, other) => aside(one) - aside(other) || nearestTo(target)(one, other);
}

/**
 * Where the ray from the point `from`, inside what is drawn by `lines`, toward `target` leaves it: the farthest place it crosses
 * one of them, since a shape is seen from its middle; when it crosses none, the point of the lines that `byNearness` puts first.
 */
function linesToward(lines, from, target, byNearness = nearestTo(target)) {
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
    : lines.flat().sort(byNearness)[0];
}

const drawnLinesOf = (parts) => parts.flatMap((part) => part.lines ?? []);
const middleShifted = (box, shift) => centre(box).map((value, axis) => value + shift[axis]);

/**
 * The point of a thing where an arrow toward `target` leaves it: on the `lines` its parts are drawn by, seen from the middle of the whole
 * thing, so an arrow from its side meets the part that stands at that height; when it has none, on the border of the part nearest the target.
 */
function endOn(parts, shift, target) {
  const lines = drawnLinesOf(parts);
  return lines.length > 0 ? linesToward(lines, middleShifted(bounds(parts), shift), target)
    : parts.map((part) => borderToward(part, middleShifted(part, shift), target)).sort(nearestTo(target))[0];
}

/**
 * `endOn` for one of some opposite arrows, on the one piece of the thing they all land on (`piecesOf`): one that passes beside it ends
 * where it is nearest its way, so no two change sides.
 */
function endOnItsWay(piece, shift, target) {
  const from = middleShifted(piece, shift);
  return piece.lines === undefined ? borderToward(piece, from, target) : linesToward(piece.lines, from, target, nearestToWay(from, target));
}

/** What opposite arrows can all land on, of the `parts` of a thing: the whole of it when they are drawn by lines, and so seen as one thing; else each part. */
function piecesOf(parts) {
  const lines = drawnLinesOf(parts);
  return lines.length > 0 ? [{ ...bounds(parts), lines }] : parts;
}

/**
 * The ways some arrows can land on two things, `parts` of each, `[{ on, beside }]`: `on` says for each thing the `box` it is seen as and
 * `endToward(shift, target)`, where an arrow leaves it; `beside` is what of the two things no arrow should pass over to get there.
 * Arrows that all go one way land each on the part nearest its target; opposite ones on one piece of each thing (`piecesOf`), any two.
 */
function landingsOf(parts, areOpposite) {
  const [ofFirst, ofSecond] = parts.map(piecesOf);
  const onPiece = (piece) => ({ box: piece, endToward: (shift, target) => endOnItsWay(piece, shift, target) });
  const besides = (chosen) => [...ofFirst, ...ofSecond].filter((piece) => !chosen.includes(piece));
  return areOpposite ? ofFirst.flatMap((one) => ofSecond.map((other) => ({ on: [one, other].map(onPiece), beside: besides([one, other]) })))
    : [{ on: parts.map((all) => ({ box: bounds(all), endToward: (shift, target) => endOn(all, shift, target) })), beside: [] }];
}

/** What an arrow that ends at the point `end` stands on, of the `parts` of a thing, as `endsApart` (ends-apart.mjs) asks it: the lines the parts are drawn by, or the part it touches. */
function landingAt(parts, end) {
  const lines = drawnLinesOf(parts);
  const away = ({ x, y, width, height }) => Math.hypot(Math.max(x - end[0], 0, end[0] - x - width), Math.max(y - end[1], 0, end[1] - y - height));
  const part = parts.reduce((nearest, other) => (away(other) < away(nearest) ? other : nearest));
  // Past the point, inside the thing, as far as its middle stands.
  const beyond = (start, point) => point.map((value, axis) => value + (value - start[axis]) * (distance(point, centre(bounds(parts))) / (distance(start, point) || 1)));
  return lines.length > 0 ? { box: bounds(parts), onto: (start, point) => linesToward(lines, beyond(start, point), start) } : { box: part, onto: (start, point) => point };
}

/**
 * What the arrows find among `things` placed in `boxes`: `partsByName`, the parts they land on, by the name of each thing (a legend has none), and
 * `barringBut(names)`, what a line between the two things `names` may not pass over, the parts of the other things and the names of the fences.
 */
function groundAmong(things, boxes) {
  const drawn = things.filter(({ kind }) => kind !== 'legend');
  const partsByName = new Map(drawn.map((thing) => [thing.name, partsAt(thing, boxes.get(thing.name))]));
  const filled = drawn.filter(({ kind }) => FILLED_KINDS.has(kind));
  // A line over the name of a fence hides it, whatever the arrow joins (`crossingsAmong`, strokes.mjs).
  const fenceNames = drawn.filter(({ kind }) => kind === 'fence').map((fence) => nameBoxAt(fence, boxes.get(fence.name)));
  return { partsByName, barringBut: (names) => [...filled.filter(({ name }) => !names.includes(name)).flatMap(({ name }) => partsByName.get(name)), ...fenceNames] };
}

/** What an arrow that ends at a point of a thing stands on, `(name, end) => landing`, among the parts of `groundAmong`. */
function landingAmong({ partsByName }) {
  const landingOnce = remembered(([name, end]) => landingAt(partsByName.get(name), end), ([name, end]) => `${name} ${end}`);
  return (name, end) => landingOnce([name, end]);
}

/** The ends of an arrow with bends: it leaves toward its first and arrives from its last. */
const bentEnds = ({ from, to, bends }, partsByName) => inWholePixels(
  [endOn(partsByName.get(from), NOT_SHIFTED, bends[0]), endOn(partsByName.get(to), NOT_SHIFTED, bends.at(-1))],
);

/**
 * The arrows with no bends between the same two things in the order they stand side by side, as `straightEnds` places them: those from
 * the first of the two, by name, then those from the second, each way in the order of the text. An arrow bows to its left
 * (drawn-line.mjs), so each way stands on the side it bows to, and two opposite arrows open away from each other.
 */
const inSideOrder = (together) => [...together].sort((one, other) => Number(one.from > one.to) - Number(other.from > other.to));

/**
 * The ends of each of `together`, the arrows with no bends between the two things `names` (sorted), side by side, in their order,
 * the last on the side the arrows from the second bow to.
 * Each thing is seen at its middle; by opposite arrows, at the middle of the piece of it they all land on: were each to land on a part of
 * its own, their ways would not be side by side, and two could cross. The two pieces are chosen together, since the way runs from one to
 * the other: first those with room for the arrows to end apart (`oppositeMeet`), then those no arrow passes over another part of the two
 * things to reach, then those that make the arrows shortest.
 * But a fence that holds the other is seen at a point of its border, since from inside it an arrow reaches it there and not on the way to
 * its own middle: of the point of each side nearest the middle of the other, the nearest that all of `together` reach passing over nothing
 * of `barringBut(names)`, judged on the lines the page draws (MEASURED in THE-WAY.md); the nearest when none is free, and the measure says it.
 */
function straightEnds(together, names, { partsByName, barringBut }) {
  const boxes = names.map((name) => bounds(partsByName.get(name)));
  const middles = new Map(names.map((name, index) => [name, centre(boxes[index])]));
  const holding = boxes.findIndex((box, index) => contains(box, boxes[1 - index]));
  const ways = holding < 0 ? [middles]
    : borderPointsNearest(boxes[holding], middles.get(names[1 - holding])).map((point) => new Map([...middles, [names[holding], point]]));
  const spacing = PARALLEL_SPACING + Math.max(0, ...together.filter(({ label }) => label).map(({ label }) => measure(label, ARROW_LABEL_SIZE).height));

  const landings = landingsOf(names.map((name) => partsByName.get(name)), together.some(({ from }) => from !== together[0].from));

  const endsLanding = (on, way) => {
    const landedOn = new Map(names.map((name, index) => [name, on[index]]));
    const seenAt = new Map(names.map((name) => [name, name === names[holding] ? way.get(name) : centre(landedOn.get(name).box)]));
    const [first, second] = names.map((name) => seenAt.get(name));
    const across = leftOf(second, first);
    return together.map(({ from, to }, place) => {
      const shift = across.map((value) => value * (place - (together.length - 1) / 2) * spacing);
      const seen = (name) => seenAt.get(name).map((value, axis) => value + shift[axis]);
      // The holder ends the arrow at the very point it is seen at: a point of its border nearer the other may be on a barred side.
      const endOf = (name, target) => (name === names[holding] ? seen(name) : landedOn.get(name).endToward(shift, target));
      const start = endOf(from, seen(to));
      return inWholePixels([start, endOf(to, start)]);
    });
  };
  const endsSeen = (way) => {
    const landed = landings.map(({ on, beside }) => {
      const ends = endsLanding(on, way);
      return { ends, meeting: oppositeMeet(together, ends), passing: beside.some((part) => ends.some((path) => passingOver(drawnLine(path))(part))) };
    });
    return landed.sort((one, other) => one.meeting - other.meeting || one.passing - other.passing || lengthOf(one.ends) - lengthOf(other.ends))[0].ends;
  };
  const nearestFree = () => {
    const barring = barringBut(names);
    return ways.find((way) => !endsSeen(way).some((ends) => barring.some(passingOver(drawnLine(ends)))));
  };

  return endsSeen((ways.length > 1 ? nearestFree() : undefined) ?? ways[0]);
}

/**
 * The start and end of each arrow, `[[x, y], [x, y]]` in whole pixels, for the things of a flowchart block (as
 * `readFlowchart` gives them) placed in `boxes` (by name). Arrows that join the same two things, in either
 * direction, run side by side instead of one on the other (`inSideOrder`), a label apart if they carry one; those that join one thing to different
 * ones are parted by `pathsApart`, for the page to judge before it takes them (flowchart-page.mjs). An arrow with `bends`
 * (`[[x, y], ...]`, in the order it passes them) leaves toward its first bend and arrives from its last, and takes no
 * place among those side by side.
 */
export const arrowEnds = (arrows, things, boxes) => arrowEndsOn(groundAmong(things, boxes))(arrows);

/** `arrowEnds` on `ground` (`groundAmong`), for who asks more than once, `(arrows) => ends`: what does not move from one time to the next is found once. */
function arrowEndsOn(ground) {
  const namesOf = remembered(({ from, to, label }) => JSON.stringify([from, to, label]));
  const pairOnce = remembered(pairOf);
  const endsOfBent = remembered((arrow) => bentEnds(arrow, ground.partsByName), (arrow) => `${namesOf(arrow)} ${arrow.bends}`);
  const endsSideBySide = remembered((together) => straightEnds(together, [together[0].from, together[0].to].sort(), ground), (together) => together.map(namesOf).join());
  return (arrows) => {
    const sideBySide = new Map();
    for (const arrow of arrows.filter((one) => bendsOf(one).length === 0)) sideBySide.set(pairOnce(arrow), [...(sideBySide.get(pairOnce(arrow)) ?? []), arrow]);
    const endsOfStraight = new Map([...sideBySide.values()].map(inSideOrder).flatMap((together) => together.map((arrow, place) => [arrow, endsSideBySide(together)[place]])));
    return arrows.map((arrow) => endsOfStraight.get(arrow) ?? endsOfBent(arrow));
  };
}

/**
 * What gives the points arrows pass among `things` placed in `boxes`, for however many are asked about, `{ aimed, apart }`: `aimed(arrows)`, `[start, ...bends, end]`
 * in whole pixels for each, in the same order; `apart(paths, arrows)`, those paths ending apart from the ones beside them (`endsApart`, ends-apart.mjs).
 */
export function pathsAmong(things, boxes) {
  const ground = groundAmong(things, boxes);
  const endsOf = arrowEndsOn(ground);
  const landingOf = landingAmong(ground);
  return {
    aimed: (arrows) => endsOf(arrows).map(([start, end], index) => [start, ...bendsOf(arrows[index]).map((bend) => bend.map(Math.round)), end]),
    apart: (paths, arrows) => {
      const ends = endsApart(paths.map((path) => [path[0], path.at(-1)]), arrows, landingOf);
      return paths.map((path, index) => [ends[index][0], ...path.slice(1, -1), ends[index][1]]);
    },
  };
}

/** The two of `pathsAmong`, for who asks once. */
export const arrowPaths = (arrows, things, boxes) => pathsAmong(things, boxes).aimed(arrows);
export const pathsApart = (paths, arrows, things, boxes) => pathsAmong(things, boxes).apart(paths, arrows);
