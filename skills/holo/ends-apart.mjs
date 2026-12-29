// Where the arrows that join one thing to different things end on it, so that two that run side by side are read as two, one that arrives
// and one that leaves as much as two that arrive: each is drawn toward the middle of the thing (arrow-ends.mjs), or toward its bend, so two
// that join it to things near each other would end one on the other. Two that leave it may start at one point: they are read as two past it.
import { distance } from './strokes.mjs';
import { centre } from './thing-room.mjs';

const APART = 24;   // between the ends of two arrows that run side by side: the head of each has its room
const BACK = 48;    // how far from their ends two arrows that run side by side are still nearer than `APART`
const CORNER = 8;   // between an end so moved and the corner of the side it stands on


// Below, an end of an arrow is `{ index, side, thing, far, point, toward }`: the `index` of the arrow, its start or its end by `side` (0 or 1), the
// `thing` it stands on and the `far` one the arrow joins it to, the `point` it stands at and the next one the arrow passes, `toward`.

/** The two ends of each of `arrows`, which stand at `ends`. */
const endsOf = (arrows, ends) => arrows.flatMap(({ from, to, bends = [] }, index) => {
  const [start, end] = ends[index];
  return [
    { index, side: 0, thing: from, far: to, point: start, toward: bends[0] ?? end },
    { index, side: 1, thing: to, far: from, point: end, toward: bends.at(-1) ?? start },
  ];
});
const isArrival = ({ side }) => side === 1;

/** Whether two ends are to be told apart, on one thing and one of them an arrival; those of arrows between the same two things already are (`arrowEnds`, arrow-ends.mjs). */
const areEndsToldApart = (one, other) => one.thing === other.thing && one.far !== other.far && (isArrival(one) || isArrival(other));
const NOWHERE = [[]];
/** Whether two arrows have two such ends, wherever they stand. */
export const areToldApart = (one, other) => endsOf([one], NOWHERE).some((end) => endsOf([other], NOWHERE).some((otherEnd) => areEndsToldApart(end, otherEnd)));

/** The point `BACK` from an end along its arrow; the next the arrow passes when that is nearer. */
const pastEnd = ({ point, toward }) => {
  const share = Math.min(1, BACK / (distance(point, toward) || 1));
  return point.map((value, axis) => value + share * (toward[axis] - value));
};
const runSideBySide = (one, other) => areEndsToldApart(one, other)
  && distance(one.point, other.point) < APART && distance(pastEnd(one), pastEnd(other)) < APART;

/** The side of `box` the point `end` stands by, seen from its middle: the `axis` of the page along it (0 across, 1 down) and whether it is the farther one. */
function sideOf(box, [endX, endY]) {
  const [x, y] = centre(box);
  const axis = Math.abs(endX - x) * box.height > Math.abs(endY - y) * box.width ? 1 : 0;
  return { axis, isFarther: axis === 1 ? endX > x : endY > y };
}

/**
 * The `places` along a side, in order, moved as little as they need for each to be `gaps[index]` or more after the one before, from
 * `low` to `high`: all nearer by the same share when so much has no room.
 */
function spreadOut(places, gaps, low, high) {
  const asked = gaps.reduce((sum, gap) => sum + gap, 0);
  const share = asked > high - low ? (high - low) / asked : 1;
  const offsets = gaps.map((_, index) => share * gaps.slice(0, index + 1).reduce((sum, gap) => sum + gap, 0));
  // Those that must move together stand about the middle of where they stood.
  const together = places.map((place, index) => [place - offsets[index]]).reduce((groups, group) => {
    const middle = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const joined = [...groups, group];
    while (joined.length > 1 && middle(joined.at(-2)) > middle(joined.at(-1))) joined.push(joined.splice(-2).flat());
    return joined.map((values) => values.map(() => middle(values)));
  }, []).flat();
  return together.map((value, index) => Math.min(Math.max(value, low), high - offsets.at(-1)) + offsets[index]);
}

/** Where each of the ends `here`, on one side of `box`, stands along that side: `[one, place]` for those that move. */
function placesApart(here, { box, side: { axis } }) {
  const inOrder = [...here].sort((one, other) => one.point[axis] - other.point[axis] || one.toward[axis] - other.toward[axis]);
  const places = inOrder.map(({ point }) => point[axis]);
  const gaps = inOrder.map((one, index) => (index === 0 ? 0
    : runSideBySide(inOrder[index - 1], one) ? APART : Math.min(APART, places[index] - places[index - 1])));
  const [start, size] = axis === 1 ? [box.y, box.height] : [box.x, box.width];
  const spread = spreadOut(places, gaps, Math.min(start + CORNER, places[0]), Math.max(start + size - CORNER, places.at(-1)));
  return inOrder.map((one, index) => [one, spread[index]]).filter(([, place], index) => Math.round(place) !== places[index]);
}

const keyOf = ({ index, side }) => `${index} ${side}`;

/** The `ends` of `arrows`, as `endsApart` gives them, only those `isParted` picks being parted. */
function partedAmong(ends, arrows, landingOf, isParted) {
  const all = endsOf(arrows, ends).filter(isParted);
  const beside = all.filter((one) => all.some((other) => areEndsToldApart(one, other))).map((one) => {
    const landing = landingOf(one.thing, one.point);
    const side = sideOf(landing.box, one.point);
    return { ...one, landing: { ...landing, side }, sideKey: JSON.stringify([one.thing, landing.box, side]) };
  });
  const moved = new Map([...new Set(beside.map(({ sideKey }) => sideKey))].flatMap((key) => {
    const here = beside.filter(({ sideKey }) => sideKey === key);
    const { landing } = here[0];
    return placesApart(here, landing).map(([one, place]) => {
      const point = one.point.map((value, axis) => (axis === landing.side.axis ? place : value));
      return [keyOf(one), landing.onto(one.toward, point).map(Math.round)];
    });
  }));
  return ends.map((pair, index) => pair.map((point, side) => moved.get(keyOf({ index, side })) ?? point));
}

/**
 * The `ends` of `arrows` (`[start, end]` each, in whole pixels), those that run side by side at a thing from or to different things, one of
 * them at least arriving, standing `APART` along its side, in the order they stood, or as far as the side lets them; every other as it is.
 * `landingOf(name, point)` is what an arrow that ends there stands on, `{ box, onto }`: its box, and `onto(toward, point)`, where an
 * arrow between `toward` and the `point` of a side of the box ends.
 */
export const endsApart = (ends, arrows, landingOf) => partedAmong(ends, arrows, landingOf, () => true);

/** The same, only where two arrows with no bends arrive: so a detour moves no end but those of the arrows that arrive where its own does (detours.mjs). */
export const arrivalsApart = (ends, arrows, landingOf) => partedAmong(ends, arrows, landingOf, (one) => isArrival(one) && !(arrows[one.index].bends?.length > 0));
