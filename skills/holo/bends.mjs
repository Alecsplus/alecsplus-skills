// The bends of the arrows of a holo text, which Claude puts by hand (`--bend`) and the drawing carries (positions.mjs):
// an arrow is the one the text names by the things it joins and its label (none, when it has none), so the bends of
// an arrow stay with it when the text is drawn again.
import { Refusal } from './refusals.mjs';

const sameArrow = (one, other) => one.from === other.from && one.to === other.to && one.label === other.label;
const labelled = (label) => (label === undefined ? 'with no label' : `labelled "${label}"`);
const theOne = (label) => (label === undefined ? 'the one with no label' : `the one labelled "${label}"`);

/** The `arrows` of a holo text, each with the `bends` the drawing before carried for it (`readPositions` gives them as `kept`), none when it carried none. */
export function withBends(arrows, kept) {
  return arrows.map((arrow) => ({ ...arrow, bends: kept.find((other) => sameArrow(other, arrow))?.bends ?? [] }));
}

/**
 * The `arrows` with the one from `from` to `to`, labelled `label` (none, when the text has it with none), made to
 * pass through `points` (`[[x, y], ...]`); with no points it is straight again. Throws a Refusal naming the arrow
 * the text does not have, and what it has between the same things.
 */
export function bendArrow(arrows, { from, to, label, points }) {
  const asked = { from, to, label };
  const between = arrows.filter((arrow) => arrow.from === from && arrow.to === to);
  if (!arrows.some((arrow) => sameArrow(arrow, asked))) {
    const instead = between.length === 0 ? '' : ` ${labelled(label)}, only ${between.map((arrow) => theOne(arrow.label)).join(' and ')}`;
    throw new Refusal(`draw.mjs did not bend anything: the text has no arrow from "${from}" to "${to}"${instead}`);
  }
  return arrows.map((arrow) => (sameArrow(arrow, asked) ? { ...arrow, bends: points } : arrow));
}
