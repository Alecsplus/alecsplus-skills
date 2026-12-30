// The bends of the arrows of a holo text, which Claude gives in the command (`--bend`) and the zone of holo carries (flowchart-positions.mjs):
// an arrow is the one the text names by the things it joins, and by its label too (none, when it has none) when
// another arrow goes between the same things, so the bends of an arrow stay with it when the text is drawn again, and
// changing the words of the only arrow between two things does not lose them. Arrows with the same things and label are
// told apart by which each is of them, in the order of the text (`nth`, 1 for the first): `--bend` says it when there are
// two or more, and the drawing saves it from the second on, with the label of every arrow it bent: each bend saved is of
// one arrow only. A bend no arrow of the text takes is given back as dropped, so the command can say it.
import { Refusal, nthWord } from './refusals.mjs';

const sameThings = (one, other) => one.from === other.from && one.to === other.to;
const between = (arrows, joined) => arrows.filter((arrow) => sameThings(arrow, joined));
/** Those of `arrows` named as `named` is, with the same things and label. */
const alike = (arrows, named) => between(arrows, named).filter(({ label }) => label === named.label);
const labelled = (label) => (label === undefined ? 'with no label' : `labelled "${label}"`);
const theOne = (label) => (label === undefined ? 'the one with no label' : `the one labelled "${label}"`);
const nthWords = (count) => Array.from({ length: count }, (_, index) => nthWord(index + 1)).join(', ');

/** Which `arrow` is of those of `arrows` named as it is: 1 for the first. */
const nthOf = (arrow, arrows) => alike(arrows, arrow).indexOf(arrow) + 1;

/** How `--bend` names `arrow` of `arrows`: the things it joins, its label only when another arrow goes between them, its `nth` only when another is named alike. */
export function nameOfArrow(arrow, arrows) {
  const { from, to } = arrow;
  const label = between(arrows, arrow).length > 1 ? arrow.label : undefined;
  return { from, to, label, ...(alike(arrows, arrow).length > 1 && { nth: nthOf(arrow, arrows) }) };
}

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

/** The arrows of `joining`, all between the same things, as a refusal offers them to choose from: by label, and by `nth` those that share one. */
const choicesAmong = (joining) => [...new Set(joining.map(({ label }) => label))].map((label) => {
  const count = joining.filter((arrow) => arrow.label === label).length;
  return count === 1 ? theOne(label) : `${count} ${labelled(label)} (${nthWords(count)})`;
}).join(' and ');

/** Why `bend` asks for no one arrow of the text: `joining` are the arrows between its two things, `named` those of them it names. */
function whyNotOne({ from, to, label, nth }, joining, named) {
  const ends = `from "${from}" to "${to}"`;
  let why;
  if (named.length === 0) {
    const instead = joining.length === 0 ? '' : ` ${labelled(label)}, only ${choicesAmong(joining)}`;
    why = `the text has no arrow ${ends}${instead}`;
  } else {
    const has = `the text has ${named.length} ${named.length === 1 ? 'arrow' : 'arrows'} ${ends} ${labelled(named[0].label)}`;
    why = nth === undefined ? `${has}: say which, in the order of the text: ${nthWords(named.length)}` : `${has}, not ${nth}`;
  }
  return why;
}

/**
 * `{ arrows, bentNow }`: the `arrows` with the one from `from` to `to` made to pass through `points` (`[[x, y], ...]`),
 * and `bentNow`, the arrows it bent (the one, as it is in `arrows` now), so who looks does not have to find it. With no
 * points the arrow loses its bends. `label` tells which when two arrows go between the same things (none: the one
 * with no label); the only one between them needs none. `nth` tells which of those with the same things and label, and
 * is needed when there are two or more. Throws a Refusal when that is no one arrow: naming the arrow the text does not
 * have and what it has between the same things, or how many it has and the `nth` that names each.
 */
export function bendArrow(arrows, bend) {
  const joining = between(arrows, bend);
  const named = joining.length === 1 && bend.label === undefined ? joining : alike(arrows, bend);
  const asked = bend.nth === undefined && named.length > 1 ? undefined : named[(bend.nth ?? 1) - 1];
  if (asked === undefined) throw new Refusal(`draw.mjs did not bend anything: ${whyNotOne(bend, joining, named)}`);
  const bent = { ...asked, bends: bend.points };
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
