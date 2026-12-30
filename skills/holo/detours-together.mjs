// How the first drawing turns two opposite arrows, one that goes and one that comes back between the same two things, together. Each was turned alone
// (detours.mjs, detours-apart.mjs): the other, left alone, comes back to the middle, and may pass over the very thing the first went around, or the bends of
// one bring it across the other. Such two take, of the ways each could, the two that together are the shortest of those that pass over no thing, do not cut each
// other, run along no arrow and bring nothing new on the page. When there are none both stay, and any other two stay as they are.
import { pairOf } from './arrow-ends.mjs';
import { alongOthers, joinOneThing } from './arrows-along.mjs';
import { cleanOn, detoursAround } from './detours.mjs';
import { distance, lengthOf, strokesOf } from './strokes.mjs';
import { bounds } from './thing-room.mjs';

const HEADS = 24;            // from an end of two opposite arrows: nearer than that their heads touch already, and a cut is not seen
const LONGEST = 1.5;         // times the way an arrow had, to stop cutting the other: one that goes farther around reads worse than the cut
const JUDGED_ON_WHOLE = 30;  // couples of ways the whole page judges, at most: it costs as many arrows as the drawing has

const isBent = ({ bends }) => bends.length > 0;
const areOpposite = (one, other) => one.from === other.to && one.to === other.from;

/** The points where `strokes` cut the straight line from `from` to `to`: where they go from one side of it to the other, between its two ends. */
function cutsAlong([[fromX, fromY], [toX, toY]], strokes) {
  const [dx, dy] = [toX - fromX, toY - fromY];
  // How far a point stands on one side, below 0 on the other.
  const aside = ([x, y]) => dx * (y - fromY) - dy * (x - fromX);
  const isBetween = ([x, y]) => { const along = dx * (x - fromX) + dy * (y - fromY); return along >= 0 && along <= dx * dx + dy * dy; };
  const cutOf = ([start, end]) => { const share = aside(start) / (aside(start) - aside(end)); return start.map((value, axis) => value + share * (end[axis] - value)); };
  return strokes.filter(([start, end]) => (aside(start) < 0) !== (aside(end) < 0)).map(cutOf).filter(isBetween);
}

/** The points where the lines `one` and `other` cut each other, `HEADS` or more from the ends of both. */
function cutsBetween([one, other]) {
  const ends = [one, other].flatMap((line) => [line[0], line.at(-1)]);
  const strokes = strokesOf(other);
  return strokesOf(one).flatMap((stroke) => cutsAlong(stroke, strokes)).filter((cut) => ends.every((end) => distance(cut, end) >= HEADS));
}

/**
 * `arrows`, as `detouredApart` (detours-apart.mjs) gives them, each two opposite ones that pass over a thing, or cut each other when one of them has bends,
 * given the two ways that free them (see above), when there are. An arrow in `fixed` keeps its way, and the other can still be turned.
 * `boxes`, `crossingsWith` and `linesOf` as `detoured` (detours.mjs) takes them.
 */
export function detouredTogether(arrows, boxes, crossingsWith, linesOf, fixed = []) {
  // The indexes of each two opposite arrows.
  const opposites = arrows.flatMap((one, index) => arrows.flatMap((other, at) => (at > index && areOpposite(one, other) ? [[index, at]] : [])));
  const straightened = (arrow) => (fixed.includes(arrow) || !isBent(arrow) ? arrow : { ...arrow, bends: [] });

  /** The ways `arrow` could take, `[{ way, length }]`, the one it has first: that one alone when it is fixed, else also with no bends, and each detour around the boxes `around`. */
  const waysOf = (arrow, around) => {
    // The line of a bent arrow is the same whatever other arrows the page has: one that alone passes over something new is clean on no page.
    const alone = (way) => [{ ...way, label: undefined }];
    const isCleanAlone = cleanOn(crossingsWith, alone(arrow));
    const detours = around.length === 0 || fixed.includes(arrow) ? []
      : detoursAround(boxes.get(arrow.from), boxes.get(arrow.to), bounds(around)).map((bends) => ({ ...arrow, bends })).filter((way) => isCleanAlone(alone(way)));
    return [...new Set([arrow, straightened(arrow), ...detours])].map((way) => ({ way, length: lengthOf(linesOf([way])[0]) }));
  };

  /** `current` with the arrows at the two indexes `pair` given the two ways that free them, when they need it and there are. */
  const turned = (current, pair) => {
    const isOfPair = (one) => pairOf(one) === pairOf(current[pair[0]]);
    const withWays = (ways) => current.map((arrow, index) => (pair.includes(index) ? ways[pair.indexOf(index)] : arrow));
    const passedOver = (all) => crossingsWith(all).filter((crossing) => crossing.label === undefined && isOfPair(crossing)).map(({ over }) => over);
    const areOverThings = (all) => passedOver(all.filter(isOfPair)).some(({ kind }) => kind === 'thing');
    /** The lines of `all` that join one of their two things, `(arrows) => lines`, found once: no other arrow moves theirs. */
    const linesAmong = (all) => {
      const beside = all.filter((one) => joinOneThing(all[pair[0]], one));
      const lines = linesOf(beside);
      return (ones) => ones.map((one) => lines[beside.indexOf(one)]);
    };
    const cutsOf = (all, two, linesOfThem) => cutsBetween(linesOfThem(two.map((index) => all[index])));

    const isOverThings = areOverThings(current);
    const cuts = pair.some((index) => isBent(current[index])) ? cutsOf(current, pair, linesAmong(current)) : [];

    /** What the two go around: the things they pass over when neither has bends, else what is written there, else where they cut each other. */
    const inTheirWay = () => {
      const over = passedOver(withWays(pair.map((index) => straightened(current[index]))));
      const things = over.filter(({ kind }) => kind === 'thing').map(({ name }) => boxes.get(name));
      // Not a label of theirs, which moves with them.
      const written = over.filter((one) => one.kind === 'fence name' || (one.kind === 'label' && !isOfPair(one))).map(({ box }) => box);
      return [things, written].find((ones) => ones.length > 0) ?? cuts.map(([x, y]) => ({ x, y, width: 0, height: 0 }));
    };

    /** The arrows with the two ways that free them, the shortest together; undefined when no two do. */
    const freed = () => {
      const around = inTheirWay();
      const [ofOne, ofOther] = pair.map((index) => waysOf(current[index], around)).map((ways) => ways.filter(({ length }) => isOverThings || length <= LONGEST * ways[0].length));
      const couples = ofOne.flatMap((one) => ofOther.map((other) => ({ ways: [one.way, other.way], length: one.length + other.length })));
      // Any other two opposite ones between the same two things that do not cut each other now are not to cut each other then.
      const linesNow = linesAmong(current);
      const uncut = opposites.filter((two) => isOfPair(current[two[0]]) && cutsOf(current, two, linesNow).length === 0);
      const areApart = (all) => {
        const linesThen = linesAmong(all);
        return [pair, ...uncut].every((two) => cutsOf(all, two, linesThen).length === 0) && pair.every((index) => alongOthers(all, index, linesThen).length === 0);
      };
      const isCleanOnWhole = cleanOn(crossingsWith, current);
      let judgedOnWhole = 0;
      const isTaken = (all) => { judgedOnWhole += 1; return isCleanOnWhole(all); };
      return couples.sort((one, other) => one.length - other.length).map(({ ways }) => withWays(ways))
        .find((all) => judgedOnWhole < JUDGED_ON_WHOLE && areApart(all) && !areOverThings(all) && isTaken(all));
    };
    return (isOverThings || cuts.length > 0 ? freed() : undefined) ?? current;
  };
  return opposites.reduce(turned, arrows);
}
