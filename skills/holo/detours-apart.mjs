// How the first drawing parts two arrows that run one along the other near a thing they both join, one of them at least arriving: their ends stand
// apart on it (ends-apart.mjs), but the bend of a detour (detours.mjs), or the way each bows, may bring their lines together all the same. The first
// of the two that can is turned around the stretch of the other it runs along, by the first detour that runs along none and brings nothing new on
// the page; when neither can, both stay: a line over something costs more than two near each other.
import { bentAt, cleanOn, detoursAround } from './detours.mjs';
import { areToldApart } from './ends-apart.mjs';
import { distance } from './strokes.mjs';
import { bounds } from './thing-room.mjs';

const NEAR = 16;     // between two lines, each with its head, that are read as one
const ALONG = 40;    // how long two lines that run one along the other are that near: two that cross are for less


/** The points of `line` nearer than `NEAR` to the line `other`, when they are `ALONG` or more of it; none otherwise. */
function stretchAlong(line, other) {
  const isNear = line.map(([x, y]) => other.some(([otherX, otherY]) => Math.abs(otherX - x) < NEAR && distance([x, y], [otherX, otherY]) < NEAR));
  const length = line.slice(1).reduce((sum, point, index) => sum + (isNear[index] && isNear[index + 1] ? distance(line[index], point) : 0), 0);
  return length < ALONG ? [] : line.filter((_, index) => isNear[index]);
}

/**
 * `arrows`, as `detoured` (detours.mjs) gives them, each one not in `fixed` that runs along another they are to be told apart from given the bends of a
 * detour that parts them, when there is one. `boxes` and `crossingsWith` as `detoured` takes them; `linesOf(arrows)` is the line the page draws for each.
 */
export function detouredApart(arrows, boxes, crossingsWith, linesOf, fixed = []) {
  /** The points of the lines of the others along which `arrow`, one of `all`, runs. Where it ends depends only on those that join one of its two things. */
  const alongOthers = (all, arrow) => {
    const around = all.filter(({ from, to }) => [arrow.from, arrow.to].some((name) => name === from || name === to));
    const lines = around.some((other) => areToldApart(arrow, other)) ? linesOf(around) : [];
    return lines.flatMap((line, at) => (areToldApart(arrow, around[at]) ? stretchAlong(line, lines[around.indexOf(arrow)]) : []));
  };
  const parted = (current, index) => {
    const along = alongOthers(current, current[index]).map(([x, y]) => ({ x, y, width: 0, height: 0 }));
    const turned = () => {
      const { from, to } = current[index];
      const isClean = cleanOn(crossingsWith, current);
      return detoursAround(boxes.get(from), boxes.get(to), bounds(along)).map((bends) => bentAt(current, index, bends))
        .find((all) => alongOthers(all, all[index]).length === 0 && isClean(all));
    };
    return (along.length > 0 ? turned() : undefined) ?? current;
  };
  return arrows.reduce((current, arrow, index) => (fixed.includes(arrow) ? current : parted(current, index)), arrows);
}
