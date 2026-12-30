import { convexMeet } from './convex.mjs';
import { fencesAround } from './fences.mjs';
import { remembered } from './remembered.mjs';
import { FILLED_KINDS } from './thing-kinds.mjs';

// What an arrow passes over on the page, judged on the line the page draws for it (drawn-line.mjs): one judgment of
// what an arrow of a text may not pass over for the place chosen for a thing (place-again.mjs), the drawing refused
// (refusals.mjs) and the place of a label (holo.mjs, drawn-line.mjs). The label of an arrow is one of the things the page
// keeps clear, and it keeps clear of them too, of the name of a fence, of the border of a fence and of every line.

/** How far two points, `[x, y]`, are from each other. */
export const distance = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);

/** The straight lines between the points of `path`, `[[from, to], ...]`, one for each stretch. */
export const strokesOf = (path) => path.slice(1).map((point, index) => [path[index], point]);

/** How long the way through the points of `path` is. */
export const lengthOf = (path) => strokesOf(path).reduce((sum, [from, to]) => sum + distance(from, to), 0);

// A box may have an `outline`, the points of the convex shape drawn in it, when that leaves its corners empty (`judgedBox`,
// card-shapes.mjs): then what passes over it or overlaps it is judged on the outline.

/** Whether the segment from `from` to `to` lies wholly on one side of `box`, left, right, above or below: most do, and need no more judging. */
const isBeside = ({ x, y, width, height }, [from, to]) => (from[0] <= x && to[0] <= x) || (from[0] >= x + width && to[0] >= x + width)
  || (from[1] <= y && to[1] <= y) || (from[1] >= y + height && to[1] >= y + height);

function crossesBox(box, [from, to]) {
  const [enterX, leaveX] = spanAlong(box.x, box.width, from[0], to[0]);
  const [enterY, leaveY] = spanAlong(box.y, box.height, from[1], to[1]);
  return Math.max(0, enterX, enterY) < Math.min(1, leaveX, leaveY);
}

/** Whether the segment `stroke`, `[from, to]`, passes through the inside of `box`, not only along its border. */
export const crosses = (box, stroke) => !isBeside(box, stroke) && crossesBox(box, stroke) && (box.outline === undefined || convexMeet(box.outline, stroke));

const dot = ([ax, ay], [bx, by]) => ax * bx + ay * by;

/**
 * How far `box` moves along the unit step `way` until the line drawn through the points `line` passes over it no more:
 * the farthest distance, negative when behind it, at which one of its straight lines still meets the inside of the box;
 * -Infinity if none meets it whichever way it moves.
 * A straight line meets a box where their shadows overlap on the two axes and on the way square to the line, all three.
 */
export function distanceToClear(line, box, way) {
  const middle = [box.x + box.width / 2, box.y + box.height / 2];
  const leaving = strokesOf(line).map(([from, to]) => {
    const spans = [[1, 0], [0, 1], [from[1] - to[1], to[0] - from[0]]].map((axis) => {
      const [start, end, at] = [dot(from, axis), dot(to, axis), dot(middle, axis)];
      const low = Math.min(start, end);
      const reach = (Math.abs(axis[0]) * box.width + Math.abs(axis[1]) * box.height) / 2;
      return spanAlong(low - reach, Math.max(start, end) - low + 2 * reach, at, at + dot(way, axis));
    });
    const [[enterX, leaveX], [enterY, leaveY], [enterSquare, leaveSquare]] = spans;
    const leave = Math.min(leaveX, leaveY, leaveSquare);
    return Math.max(enterX, enterY, enterSquare) < leave ? leave : -Infinity;
  });
  return Math.max(...leaving);
}

/** Along one axis, the stretch of the way from `from` to `to`, as fractions of it, that lies between `low` and `low + size`. */
function spanAlong(low, size, from, to) {
  const step = to - from;
  const still = from > low && from < low + size ? [-Infinity, Infinity] : [Infinity, -Infinity];
  const [enter, leave] = [(low - from) / step, (low + size - from) / step];
  return step === 0 ? still : [Math.min(enter, leave), Math.max(enter, leave)];
}

/** The smallest rectangle that holds all `points`, `{ left, top, right, bottom }`. */
export function rectangleAround(points) {
  const [xs, ys] = [0, 1].map((axis) => points.map((point) => point[axis]));
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

/** Whether `box` lies wholly outside `rectangle`, touching its border at most: no line inside the rectangle crosses it. */
const isApart = (box, rectangle) => box.x + box.width <= rectangle.left || box.x >= rectangle.right
  || box.y + box.height <= rectangle.top || box.y >= rectangle.bottom;

const boxesOverlap = (one, other) => one.x < other.x + other.width && other.x < one.x + one.width
  && one.y < other.y + other.height && other.y < one.y + one.height;
const shapeOf = ({ x, y, width, height, outline = [[x, y], [x + width, y], [x + width, y + height], [x, y + height]] }) => outline;
/** Whether the boxes `one` and `other` share some of their inside: touching borders do not. */
export const overlaps = (one, other) => boxesOverlap(one, other)
  && ((one.outline === undefined && other.outline === undefined) || convexMeet(shapeOf(one), shapeOf(other)));
/** Whether the box `inner` stands wholly inside the box `outer`, its border included. */
export const contains = (outer, inner) => inner.x >= outer.x && inner.y >= outer.y
  && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;

/** Whether `box` stands across the border of the box `fence`: on part of it and not wholly inside it. */
export const crossesBorder = (box, fence) => overlaps(box, fence) && !contains(fence, box);

const fencesAmong = (things) => things.filter(({ kind }) => kind === 'fence');

// What gives what is written or drawn filled on a page where something is, `isOver(box)` saying whether it is over a box, `(isOver) => (labels) => written`,
// each `{ box }`: of the `things` (`{ kind, box }`) those of `FILLED_KINDS` and the legends, then of the labels `labels` of the page, then of the names of the
// fences of `things` that give the box they are written in (`nameBox`), as `{ kind: 'fence name', name, box }` with the name of its fence. The things
// are judged once, for however many labels are asked about.
function writtenAmong(things) {
  const drawn = things.filter(({ kind }) => FILLED_KINDS.has(kind) || kind === 'legend');
  const names = fencesAmong(things).filter(({ nameBox }) => nameBox !== undefined).map((fence) => ({ ...fence, kind: 'fence name', box: fence.nameBox }));
  return (isOver) => {
    const under = (written) => written.filter(({ box }) => isOver(box));
    const [drawnUnder, namesUnder] = [under(drawn), under(names)];
    return (labels) => [...drawnUnder, ...under(labels), ...namesUnder];
  };
}

// What gives what the box of a label stands on among `things`, but the lines, `(box) => { written, borders }`, each box judged once: `written(labels)` what it
// overlaps (`writtenAmong`), and `borders` the fences across whose border it stands.
function underLabelAmong(things) {
  const writtenUnder = writtenAmong(things);
  const fences = fencesAmong(things);
  return remembered((box) => ({ written: writtenUnder((other) => overlaps(box, other)), borders: fences.filter((fence) => crossesBorder(box, fence.box)) }));
}

/** Whether the line drawn through the points `line` (`drawnLine`) passes over a box: a judgment of boxes, `(box) => boolean`. */
export const passingOver = (line) => {
  const rectangle = rectangleAround(line);
  // Most lines are apart from every box they are asked about.
  let strokes;
  return (box) => !isApart(box, rectangle) && (strokes ??= strokesOf(line)).some((stroke) => crosses(box, stroke));
};

/**
 * What judges the boxes of a label among the same `things`, however many are asked about: `({ labels, passing }) => { covers, coversWritten }`, each of
 * the two `(box) => boolean`, as the two below say them.
 */
function judgedAmong(things) {
  const underLabel = underLabelAmong(things);
  return ({ labels, passing }) => {
    const labelsAround = labels.map((label) => ({ box: label }));
    const coversWritten = (box) => underLabel(box).written(labelsAround).length > 0;
    return {
      covers: (box) => underLabel(box).borders.length > 0 || coversWritten(box) || passing.some((passesOver) => passesOver(box)),
      coversWritten,
    };
  };
}

/**
 * Whether the box of a label `box` overlaps one of `things` (`{ kind, box }`) an arrow may not pass over, the name of a
 * fence of `things` (`nameBox`) or one of the boxes `labels`, stands across the border of a fence of `things`, or a line
 * drawn on the page passes over it, `passing`
 * being what each line passes over (`passingOver`).
 */
export const covers = (box, { things, ...around }) => judgedAmong(things)(around).covers(box);

/**
 * Whether the box of a label `box` overlaps something written or drawn filled: one of `things` an arrow may not pass over,
 * the name of a fence of `things` (`nameBox`) or one of the boxes `labels`. A line over it, or the border of a fence across
 * it, is not: a label with a line over it is still read, and one over a word is not.
 */
export const coversWritten = (box, { things, ...around }) => judgedAmong(things)(around).coversWritten(box);

/**
 * What gives where a label stands among `things`, `(places, { labels, passing }) => place`: of the `places` it may stand in, in the order it prefers them
 * (`labelBoxes`, drawn-line.mjs), asked no further than it needs, the first that `covers` nothing around it (the things, and `labels` and `passing` as
 * `covers` takes them); else the first that `coversWritten` nothing, since a label with a line over it is still read and one over a word, a thing or
 * another label is not; else the first.
 */
export function labelPlaceAmong(things) {
  const judgedWith = judgedAmong(things);
  return (places, around) => {
    const judged = judgedWith(around);
    const covered = [];
    let free;
    for (const place of places) {
      free = judged.covers(place) ? undefined : place;
      if (free !== undefined) break;
      covered.push(place);
    }
    return free ?? covered.find((place) => !judged.coversWritten(place)) ?? covered[0];
  };
}

/** How far `box` is from the line drawn through the points `line`, which does not pass over it. */
function distanceFrom(line, { x, y, width, height }) {
  const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]];
  const toBox = ([pointX, pointY]) => Math.hypot(Math.max(x - pointX, 0, pointX - x - width), Math.max(y - pointY, 0, pointY - y - height));
  const toStroke = ([from, to], corner) => {
    const way = [to[0] - from[0], to[1] - from[1]];
    const share = dot([corner[0] - from[0], corner[1] - from[1]], way) / (dot(way, way) || 1);
    const along = Math.min(1, Math.max(0, share));
    return distance([from[0] + along * way[0], from[1] + along * way[1]], corner);
  };
  return Math.min(...line.map(toBox), ...strokesOf(line).flatMap((stroke) => corners.map((corner) => toStroke(stroke, corner))));
}

const widenedBy = (margin, { x, y, width, height }) => ({ x: x - margin, y: y - margin, width: width + 2 * margin, height: height + 2 * margin });

// How many times farther than its own line every other must be from a label for it to be read as of its own: twice, else as far at least.
const TIMES_FARTHER = [2, 1];

/**
 * Where a label that stands in `standing` (`labelPlaceAmong`) is read as of its own arrow, whose line is `own`, and not of another: there when every
 * other line is `TIMES_FARTHER`, else in the first of its `places` where every other is and that `covers` nothing `around` it (as `covers` takes it,
 * `passing` the lines but its own); in `standing` when there is none, or when it covers something, since then none of its places was free.
 */
export function placeOfItsOwn(standing, places, own, { things, ...around }) {
  const { covers: isCovered } = judgedAmong(things)({ ...around, passing: [passingOver(own), ...around.passing] });
  const isItsOwn = (times) => (place) => {
    const reach = widenedBy(times * distanceFrom(own, place), place);
    return !around.passing.some((passesOver) => passesOver(reach));
  };
  const stays = isCovered(standing) || isItsOwn(TIMES_FARTHER[0])(standing);
  const free = stays ? [] : [standing, ...places].filter((place) => !isCovered(place));
  return TIMES_FARTHER.map((times) => free.find(isItsOwn(times))).find((place) => place !== undefined) ?? standing;
}

/**
 * What the arrows of a holo text pass over, `[{ arrow, part, over }]`, an item of `arrows` whose `part` passes over `over`:
 * first, arrow by arrow in their order, the line of an arrow (`part` 'line') over an item of `things` it does not join,
 * over a legend, one of `things` too, over the label of an arrow, its own too, `{ kind: 'label', box, arrow }`, or over the name of a fence, any fence,
 * `{ kind: 'fence name', name, box }`; then, label by label, the label of an arrow (`part` 'label') over an item of
 * `things` an arrow may not pass over, one of the two its arrow joins too, over the label of an arrow before it, over the
 * name of a fence, and over the border of a fence of `things`, the fence given as `over`.
 * `arrows` are `{ from, to, line, back, labelBox }`, the names of the two things an arrow joins,
 * the line the page draws for it and, by end, the part of it that can pass back over the thing there (`arrowOnPage`,
 * drawn-line.mjs; none: an arrow with no bends) and the box its label is drawn in (none: no label); `things`
 * are `{ name, kind, fence, box }`, with the name of the
 * fence the text puts a thing in (null: none) and the box it is drawn in, a fence also `nameBox`, the box its name is
 * written in (none: its name is not judged). An arrow with no bends joins its two things and what stands in a fence it
 * joins, at any depth: it passes over none of them. But when one of the two is a fence that holds the other, the arrow
 * runs inside it, and passes over what else stands there. An arrow with bends can go anywhere: it joins its two things
 * alone, and passes over one of them when its line comes `back` over it. The name of a fence is read by everyone, so no
 * arrow is excused from it.
 */
export const crossingsAmong = (things, arrows) => crossingsJudgedAmong(things)(arrows);

/** `crossingsAmong` for who asks more than once about the same `things`, `(arrows) => crossings`: what the line of an arrow passes over of them is judged once for each line. */
export function crossingsJudgedAmong(things) {
  const fenceOf = new Map(things.map(({ name, fence }) => [name, fence]));
  const fenceNamed = (name) => fenceOf.get(name);
  const underLabel = underLabelAmong(things);
  const writtenUnder = writtenAmong(things);
  // Whose line it is, and what that excuses, is judged after.
  const underLine = remembered((line) => writtenUnder(passingOver(line)));

  /** What says whether the line of `arrow`, which passes over something, may not: `(over) => boolean`. */
  const isNotExcused = (arrow) => {
    const ends = [arrow.from, arrow.to];
    const joined = ends.filter((end) => !ends.some((other) => fencesAround(other, fenceNamed).includes(end)));
    const hasBends = arrow.back !== undefined;
    const joinsThing = (name) => (hasBends ? ends.includes(name)
      : [name, ...fencesAround(name, fenceNamed)].some((holder) => joined.includes(holder)));
    const passesBackOver = (over) => hasBends
      && ['from', 'to'].some((end) => over.name === arrow[end] && passingOver(arrow.back[end])(over.box));
    return (over) => !FILLED_KINDS.has(over.kind) || !joinsThing(over.name) || passesBackOver(over);
  };
  return (arrows) => {
    const labels = arrows.filter(({ labelBox }) => labelBox !== undefined).map((arrow) => ({ kind: 'label', box: arrow.labelBox, arrow }));
    const lines = arrows.flatMap((arrow) => {
      const under = underLine(arrow.line)(labels);
      return (under.length > 0 ? under.filter(isNotExcused(arrow)) : []).map((over) => ({ arrow, part: 'line', over }));
    });
    const coveredLabels = labels.flatMap((label, index) => {
      const { written, borders } = underLabel(label.box);
      return [...written(labels.slice(0, index)), ...borders].map((over) => ({ arrow: label.arrow, part: 'label', over }));
    });
    return [...lines, ...coveredLabels];
  };
}
