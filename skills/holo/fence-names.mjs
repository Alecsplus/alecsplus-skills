// The room the names of the fences of a flowchart take, the one place that says it, in two moments. When the text is drawn again
// (place-again.mjs) a fence narrower than its name is made as wide as the name needs, as its column grows. Once every --move has put what
// it puts, a fence the command placed narrower than its name grows the same, from the left edge it was given; and what a fence holds comes
// down below its name when the name covers some of it, as in a drawing made when names were written smaller, also what the command
// put there, with the arrangement it had. What stands beyond moves aside, or down, as much as it needs to keep its gap (sheet.mjs).
// A drawing with a name covering nothing and no fence narrower than its name is left as it is.
import { SAME, Sheet } from './sheet.mjs';

/**
 * A copy of the sheet `start` on which each of the `fences` whose name `needs` room takes it, `take`, and the steps it took: `{ sheet, steps }`,
 * `steps` `{ fence, places }`, the name of each fence that took room and the places once it did, in that order. The inmost
 * first: a fence that grew may bring what stands beside it to need, or to have, the room of the one around both.
 */
function roomTaken(start, fences, needs, take) {
  const sheet = start.copy();
  const steps = [];
  const depth = ({ name }) => sheet.fencesAround(name).length;
  for (const { name } of [...fences].sort((one, other) => depth(other) - depth(one))) {
    if (needs(sheet, name)) {
      take(sheet, name);
      steps.push({ fence: name, places: sheet.places() });
    }
  }
  return { sheet, steps };
}

/**
 * The sheet `start` with each of the `fences` narrower than its name made as wide as the name needs: `{ sheet, steps }`, as `roomTaken` gives it, one
 * for each fence made wider. `sideways` as `Sheet.widenForName` takes it.
 */
export const widenedForNames = (start, fences, sideways) => roomTaken(start, fences, (on, name) => !on.holdsName(name), (on, name) => on.widenForName(name, sideways));

/** How far the thing `name` stands on the sheet `now` from where it stands on the sheet `before`. */
const shiftOf = (name, before, now) => ({ x: now.boxes.get(name).x - before.boxes.get(name).x, y: now.boxes.get(name).y - before.boxes.get(name).y });
const STILL = { x: 0, y: 0 };
const same = (one, other) => Math.abs(one.x - other.x) < SAME && Math.abs(one.y - other.y) < SAME;

/** The `arrows` with the bends of each one whose two ends moved together taken along, but those of `bentNow`, which stand where the command says. */
const withBendsAlong = (arrows, bentNow, before, now) => arrows.map((arrow) => {
  const [from, to] = [arrow.from, arrow.to].map((name) => shiftOf(name, before, now));
  const along = arrow.bends.length > 0 && !bentNow.includes(arrow) && same(from, to) && !same(from, STILL);
  return along ? { ...arrow, bends: arrow.bends.map(([x, y]) => [x + from.x, y + from.y]) } : arrow;
});

/**
 * The `places` (as `placeAgain` and `moveThing` give them) and the `arrows` of a flowchart of `things`, once every --move is done, with room for the name of each
 * fence: `{ places, arrows, steps, widened }`, the first two the ones given when every name has it. `namesOfMoves` is the names of the things
 * the command places, each left where it is put when the room does not need its place; `bentNow`, the arrows it bends.
 * `steps` are the ones from the places given to these, one for the name of each fence that took room, as `roomTaken` gives them; `widened`, the
 * names of the fences made as wide as their names.
 */
export function roomForNames(places, things, arrows, { namesOfMoves = new Set(), bentNow = [] } = {}) {
  const fences = things.filter(({ kind }) => kind === 'fence');
  const start = Sheet.of(places, things);
  const { sheet: wide, steps: aside } = widenedForNames(start, fences);
  const { sheet, steps: down } = roomTaken(wide, fences, (on, name) => on.underName(name).length > 0, (on, name) => on.clearName(name, namesOfMoves));
  const steps = [...aside, ...down];
  const drawn = steps.length === 0 ? { places, arrows } : { places: sheet.places(), arrows: withBendsAlong(arrows, bentNow, start, sheet) };
  return { ...drawn, steps, widened: aside.map(({ fence }) => fence) };
}
