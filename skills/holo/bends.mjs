// The bends of the arrows of a holo text, which Claude gives in the command (`--bend`) and the zone of holo carries (flowchart-positions.mjs):
// an arrow is the one the text names by the things it joins, and by its label too (none, when it has none) when
// another arrow goes between the same things, so the bends of an arrow stay with it when the text is drawn again, and
// changing the words of the only arrow between two things does not lose them. The drawing saves the label of every
// arrow it bent, and which it is of those the text names alike, with the same things and label (`nth`, from the second on):
// each bend saved is of one arrow only. A bend no arrow of the text takes is given back as dropped, so the command can say it.
import { Refusal } from './refusals.mjs';

const sameThings = (one, other) => one.from === other.from && one.to === other.to;
const between = (arrows, joined) => arrows.filter((arrow) => sameThings(arrow, joined));
const labelled = (label) => (label === undefined ? 'with no label' : `labelled "${label}"`);
const theOne = (label) => (label === undefined ? 'the one with no label' : `the one labelled "${label}"`);

/** How `--bend` names `arrow` of `arrows`: the things it joins, and its label only when another arrow goes between them. */
export function nameOfArrow(arrow, arrows) {
  const { from, to } = arrow;
  return { from, to, label: between(arrows, arrow).length > 1 ? arrow.label : undefined };
}

/** Which `arrow` is of those of `arrows` named as it is, with the same things and label: 1 for the first. */
const nthOf = (arrow, arrows) => between(arrows, arrow).filter(({ label }) => label === arrow.label).indexOf(arrow) + 1;

/** Those of `arrows` that have bends as the drawing saves them, `{ from, to, label, nth, bends }`, for `withBends` to give each its own; `nth` only from the second named alike on. */
export const bentToSave = (arrows) => arrows.filter(({ bends = [] }) => bends.length > 0).map((arrow) => {
  const { from, to, label, bends } = arrow;
  const nth = nthOf(arrow, arrows);
  return { from, to, label, ...(nth > 1 && { nth }), bends };
});

// What the drawing kept for `arrow`: the entry of its label and its `nth`, or, when it is the only arrow between its things, the entry of those
// things whatever its label (the words of the only arrow may have changed since). An entry with no `nth` counts those before it.
function keptFor(arrow, arrows, kept) {
  const entries = between(kept, arrow);
  return entries.find((entry) => entry.label === arrow.label && (entry.nth ?? nthOf(entry, kept)) === nthOf(arrow, arrows))
    ?? (between(arrows, arrow).length === 1 ? entries[0] : undefined);
}

/**
 * `{ arrows, dropped }`: the `arrows` of a holo text, each with the `bends` the drawing before carried for it (`readPositionLines` gives
 * them as `kept`), none when it carried none; and `dropped`, the kept entries no arrow took.
 */
export function withBends(arrows, kept) {
  const taken = arrows.map((arrow) => keptFor(arrow, arrows, kept));
  return {
    arrows: arrows.map((arrow, index) => ({ ...arrow, bends: taken[index]?.bends ?? [] })),
    dropped: kept.filter((entry) => !taken.includes(entry)),
  };
}

/**
 * `{ arrows, bentNow }`: the `arrows` with the one from `from` to `to` made to pass through `points` (`[[x, y], ...]`),
 * and `bentNow`, the arrows it bent (the one, as it is in `arrows` now), so who looks does not have to find it. With no
 * points the arrow loses its bends. `label` tells which when two arrows go between the same things (none: the one
 * with no label); the only one between them needs none. Throws a Refusal naming the arrow the text does not have,
 * and what it has between the same things.
 */
export function bendArrow(arrows, { from, to, label, points }) {
  const joining = between(arrows, { from, to });
  const asked = joining.length === 1 && label === undefined ? joining[0] : joining.find((arrow) => arrow.label === label);
  if (asked === undefined) {
    const instead = joining.length === 0 ? '' : ` ${labelled(label)}, only ${joining.map((arrow) => theOne(arrow.label)).join(' and ')}`;
    throw new Refusal(`draw.mjs did not bend anything: the text has no arrow from "${from}" to "${to}"${instead}`);
  }
  const bent = { ...asked, bends: points };
  return { arrows: arrows.map((arrow) => (arrow === asked ? bent : arrow)), bentNow: [bent] };
}

/**
 * `{ arrows, bentNow }`: the `arrows` bent by each of `bends` (as `bendArrow` takes one) in the order given, a later one of the
 * same arrow winning over an earlier; `bentNow` is the arrows bent by any of them, as they are in `arrows` now.
 */
export function bendArrows(arrows, bends) {
  const bentAt = new Set();
  const bent = bends.reduce((current, bend) => {
    const { arrows: next, bentNow: [one] } = bendArrow(current, bend);
    bentAt.add(next.indexOf(one));
    return next;
  }, arrows);
  return { arrows: bent, bentNow: [...bentAt].map((index) => bent[index]) };
}
