// How the first drawing parts two arrows that run one along the other (arrows-along.mjs) once each is around what it passes over: the bend of a detour
// (detours.mjs), or the way each bows, may bring their lines together. The first of the two that can is turned around the stretch of the other it runs
// along, by the first detour that runs along none and brings nothing new on the page; when neither can, both stay: a line over something costs more
// than two near each other.
import { alongOthers } from './arrows-along.mjs';
import { bentAt, cleanOn, detoursAround } from './detours.mjs';
import { bounds } from './thing-room.mjs';

/**
 * `arrows`, as `detoured` (detours.mjs) gives them, each one not in `fixed` that runs along another given the bends of a detour that parts them, when
 * there is one. `boxes`, `crossingsWith` and `linesOf` as `detoured` takes them.
 */
export function detouredApart(arrows, boxes, crossingsWith, linesOf, fixed = []) {
  const parted = (current, index) => {
    const along = alongOthers(current, index, linesOf).map(([x, y]) => ({ x, y, width: 0, height: 0 }));
    const turned = () => {
      const { from, to } = current[index];
      // The line alone first, since the page of all the arrows costs as many as there are.
      const alone = (all) => [{ ...all[index], label: undefined }];
      const [isCleanAlone, isClean] = [cleanOn(crossingsWith, alone(current)), cleanOn(crossingsWith, current)];
      return detoursAround(boxes.get(from), boxes.get(to), bounds(along)).map((bends) => bentAt(current, index, bends))
        .find((all) => isCleanAlone(alone(all)) && alongOthers(all, index, linesOf).length === 0 && isClean(all));
    };
    return (along.length > 0 ? turned() : undefined) ?? current;
  };
  return arrows.reduce((current, arrow, index) => (fixed.includes(arrow) ? current : parted(current, index)), arrows);
}
