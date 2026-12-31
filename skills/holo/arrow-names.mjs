// Which arrow of a holo text is meant, as the command line and what the command says name it: by the things it joins, by its label too when
// another arrow goes between the same things, and by which it is of those with the same label, in the order of the text (`nth`, 1 for the first).

/** Those of `arrows` that go from and to the things `joined` does. */
export const between = (arrows, joined) => arrows.filter(({ from, to }) => from === joined.from && to === joined.to);
/** Those of `arrows` named as `named` is, with the same things and label. */
export const alike = (arrows, named) => between(arrows, named).filter(({ label }) => label === named.label);
/** Which `arrow` is of those of `arrows` named as it is: 1 for the first. */
export const nthOf = (arrow, arrows) => alike(arrows, arrow).indexOf(arrow) + 1;

export const labelled = (label) => (label === undefined ? 'with no label' : `labelled "${label}"`);
/** An `nth` as the command line takes it (`bendOf`, draw.mjs). */
export const nthWord = (nth) => `nth=${nth}`;

/** How `--bend` names `arrow` of `arrows`: the things it joins, its label only when another arrow goes between them, its `nth` only when another is named alike. */
export function nameOfArrow(arrow, arrows) {
  const { from, to } = arrow;
  const label = between(arrows, arrow).length > 1 ? arrow.label : undefined;
  return { from, to, label, ...(alike(arrows, arrow).length > 1 && { nth: nthOf(arrow, arrows) }) };
}
