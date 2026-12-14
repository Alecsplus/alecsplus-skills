// The bends of the arrows of a holo text, which Claude puts by hand (`--bend`) and the drawing carries (positions.mjs):
// an arrow is the one the text names by the things it joins, and by its label too (none, when it has none) when
// another arrow goes between the same things, so the bends of an arrow stay with it when the text is drawn again, and
// changing the words of the only arrow between two things does not lose them.
import { Refusal } from './refusals.mjs';

const sameThings = (one, other) => one.from === other.from && one.to === other.to;
const between = (arrows, joined) => arrows.filter((arrow) => sameThings(arrow, joined));
const labelled = (label) => (label === undefined ? 'with no label' : `labelled "${label}"`);
const theOne = (label) => (label === undefined ? 'the one with no label' : `the one labelled "${label}"`);

/** How the drawing names `arrow` of `arrows`: the things it joins, and its label only when another arrow goes between them. */
export function nameOfArrow(arrow, arrows) {
  const { from, to } = arrow;
  return { from, to, label: between(arrows, arrow).length > 1 ? arrow.label : undefined };
}

// What the drawing kept for `arrow` is named by the things alone when it is the only one between them, so an old label does not matter.
const keptFor = (arrow, arrows) => (entry) => sameThings(entry, arrow) && (entry.label === arrow.label || (entry.label === undefined && between(arrows, arrow).length === 1));

/** The `arrows` of a holo text, each with the `bends` the drawing before carried for it (`readPositions` gives them as `kept`), none when it carried none. */
export function withBends(arrows, kept) {
  return arrows.map((arrow) => ({ ...arrow, bends: kept.find(keptFor(arrow, arrows))?.bends ?? [] }));
}

/**
 * `{ arrows, bentNow }`: the `arrows` with the one from `from` to `to` made to pass through `points` (`[[x, y], ...]`),
 * and `bentNow`, the arrows it bent (the one, as it is in `arrows` now), so who looks does not have to find it. With no
 * points the arrow is straight again. `label` tells which when two arrows go between the same things (none: the one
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
