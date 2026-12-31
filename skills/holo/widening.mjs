// Where the first drawing of a flowchart (flowchart.mjs) is made wider when something on it is covered: the layout places the things
// before it knows where the arrows and their labels pass, so here the drawing is made again with more room before one thing, among those
// an arrow or a label passes over, those that arrow joins and the fences around them, for as long as that leaves less covered.
// Each drawing costs its detours (detours.mjs), so of all those with more room in one place only a few are made, the ones that pass over the
// least before any detour. It always ends: each drawing kept passes over less than the one before, and none takes more than twice the page. A drawing
// costs its arrows against its things, so the more a text has of both, the fewer times it is made wider (`CROWDED`); the command says what stays covered.
import { fencesAround } from './fences.mjs';
import { isOverThing } from './crossings.mjs';
import { COLUMN_GAP, bounds } from './thing-room.mjs';

// Before a thing, each time: as much again as between two things of the column, or three times as much, which an arrow that jumps over a
// thing may need to pass clear of the label between that thing and the next.
const MORE_ROOM = [COLUMN_GAP, 3 * COLUMN_GAP];
const TRIED = 3;              // drawings made with their detours before the better of them is kept
const WIDEST = 2;             // times the area of the drawing the layout makes
const CROWDED = 2000;         // things times arrows of a drawing that takes room once; one with less takes it as many times as it is smaller, a larger one never

const areaOf = ({ boxes }) => { const { width, height } = bounds([...boxes.values()]); return width * height; };

/** The names a crossing gives, as `crossingsOf` (crossings.mjs) says it: the two things its arrow joins, and what it passes over, or the two things the arrow of that label joins. */
const namesIn = ({ from, to, over }) => [from, to, over.name, over.fence, over.from, over.to].filter((name) => name !== undefined);

/** Whether the drawing `one` passes over less than `other`, and over no more things, nor over more of what is written. */
function passesOverLess(one, other) {
  const [[things, written], [otherThings, otherWritten]] = [one, other].map(({ crossings }) => {
    const over = crossings.filter(isOverThing).length;
    return [over, crossings.length - over];
  });
  return things <= otherThings && written <= otherWritten && things + written < otherThings + otherWritten;
}
const leastFirst = (one, other) => one.crossings.length - other.crossings.length || one.area - other.area;

/**
 * The first drawing of the `things` and `arrows` of a text with as little covered as more room leaves, and among those that cover as little the smallest, `{ places,
 * arrows, crossings }`: the one the layout makes, when nothing on it is covered, no room helps or the text is too crowded (`CROWDED`).
 * `layOut(room)` lays the things out with `room` (`placeThings`, layout.mjs) and gives `{ places, straight, drawn }`: `straight()` is how
 * much their arrows pass over before any detour, `drawn()` the `{ arrows, crossings }` after.
 * Whatever else `drawn()` gives stays on the drawing returned: flowchart.mjs takes `judged` from it, and without it would only be slower, judging the page anew.
 */
export function widened({ things, arrows }, layOut) {
  const fenceOf = new Map(things.map(({ name, parent }) => [name, parent]));
  const withFences = (name) => [name, ...fencesAround(name, (inner) => fenceOf.get(inner))];
  const laidOut = (room) => { const { places, ...asked } = layOut(room); return { room, places, area: areaOf(places), ...asked }; };
  const drawnOf = ({ room, places, area, drawn }) => ({ room, places, area, ...drawn() });
  const first = drawnOf(laidOut(new Map()));
  const seen = new Set();
  const isNew = ({ places: { boxes } }) => {
    const places = JSON.stringify([...boxes]);
    const isUnseen = !seen.has(places);
    seen.add(places);
    return isUnseen;
  };
  isNew(first);

  /** The best of the drawings of `best` with more room in one place; `best` itself when none passes over less. */
  const widerThan = (best) => {
    const names = [...new Set(best.crossings.flatMap(namesIn).flatMap(withFences))];
    const promising = names.flatMap((name) => MORE_ROOM.map((more) => laidOut(new Map([...best.room, [name, (best.room.get(name) ?? 0) + more]]))))
      .filter((one) => isNew(one) && one.area <= WIDEST * first.area)
      .map((one) => ({ ...one, over: one.straight() })).sort((one, other) => one.over - other.over || one.area - other.area).slice(0, TRIED);
    const drawn = promising.reduce((made, one) => (made.some(({ crossings }) => crossings.length === 0) ? made : [...made, drawnOf(one)]), []);
    return drawn.filter((one) => passesOverLess(one, best)).sort(leastFirst)[0] ?? best;
  };

  /** The best of the drawings made wider from `best`, one place after another, `times` at most. */
  const widest = (best, times) => {
    const wider = times > 0 ? widerThan(best) : best;
    return wider === best ? best : widest(wider, times - 1);
  };
  return widest(first, Math.floor(CROWDED / (things.length * arrows.length)));
}
