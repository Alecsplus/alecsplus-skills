// Where the arrows that arrive at one thing from different things land on it, so that two that come side by side are read as two: each
// is drawn toward the middle of the thing (arrow-ends.mjs), so two that come from things near each other would end one on the other.
import { centre } from './thing-room.mjs';

const APART = 24;   // between the ends of two arrows that come side by side: the head of each has its room
const BACK = 48;    // how far before their ends two arrows that come side by side are still nearer than `APART`
const CORNER = 8;   // between an end so moved and the corner of the side it lands on

const distance = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
/** The point of the way from `start` to `end` that is `BACK` before its end; its start when it is shorter. */
const nearEnd = ([start, end]) => {
  const share = Math.min(1, BACK / (distance(start, end) || 1));
  return end.map((value, axis) => value + share * (start[axis] - value));
};
const comeSideBySide = (one, other) => one.from !== other.from
  && distance(one.ends[1], other.ends[1]) < APART && distance(nearEnd(one.ends), nearEnd(other.ends)) < APART;

/** The side of `box` the arrow with these `ends` lands on, seen from its middle: the `axis` of the page along it (0 across, 1 down) and whether it is the farther one. */
function sideOf(box, [[startX, startY]]) {
  const [x, y] = centre(box);
  const axis = Math.abs(startX - x) * box.height > Math.abs(startY - y) * box.width ? 1 : 0;
  return { axis, isFarther: axis === 1 ? startX > x : startY > y };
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

/** Where each of the arrivals `here`, on one side of `box`, lands along that side: `[arrival, place]` for those that move. */
function placesApart(here, { box, side: { axis } }) {
  const inOrder = [...here].sort((one, other) => one.ends[1][axis] - other.ends[1][axis] || one.ends[0][axis] - other.ends[0][axis]);
  const places = inOrder.map(({ ends }) => ends[1][axis]);
  const gaps = inOrder.map((arrival, index) => (index === 0 ? 0
    : comeSideBySide(inOrder[index - 1], arrival) ? APART : Math.min(APART, places[index] - places[index - 1])));
  const [start, size] = axis === 1 ? [box.y, box.height] : [box.x, box.width];
  const spread = spreadOut(places, gaps, Math.min(start + CORNER, places[0]), Math.max(start + size - CORNER, places.at(-1)));
  return inOrder.map((arrival, index) => [arrival, spread[index]]).filter(([, place], index) => Math.round(place) !== places[index]);
}

/**
 * The `ends` of `arrows` (`[start, end]` each, in whole pixels), those that arrive side by side at a thing from different things landing
 * `APART` along its side, in the order they come, or as far as the side lets them; every other as it is, and one with bends too.
 * `landingOf(name, end)` is what an arrow that ends there lands on, `{ box, onto }`: its box, and `onto(start, point)`, where an
 * arrow from `start` toward the `point` of a side of the box lands.
 */
export function arrivalsApart(ends, arrows, landingOf) {
  const straight = arrows.map(({ from, to, bends = [] }, index) => ({ from, to, bends, index, ends: ends[index] })).filter(({ bends }) => bends.length === 0);
  const arrivals = straight.filter((arrival) => straight.some((other) => other.to === arrival.to && other.from !== arrival.from))
    .map((arrival) => {
      const landing = landingOf(arrival.to, arrival.ends[1]);
      const side = sideOf(landing.box, arrival.ends);
      return { ...arrival, landing: { ...landing, side }, key: JSON.stringify([arrival.to, landing.box, side]) };
    });
  const moved = new Map([...new Set(arrivals.map(({ key }) => key))].flatMap((side) => {
    const here = arrivals.filter(({ key }) => key === side);
    const { landing } = here[0];
    return placesApart(here, landing).map(([{ index, ends: [start, end] }, place]) => {
      const point = end.map((value, axis) => (axis === landing.side.axis ? place : value));
      return [index, [start, landing.onto(start, point).map(Math.round)]];
    });
  }));
  return ends.map((pair, index) => moved.get(index) ?? pair);
}
