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

/** Which `arrow` is of those of `arrows` between the same things: `{ label }`, with its `nth` only when another is named alike; undefined when it is the only one. */
export const whichOf = (arrow, arrows) => (between(arrows, arrow).length === 1 ? undefined
  : { label: arrow.label, ...(alike(arrows, arrow).length > 1 && { nth: nthOf(arrow, arrows) }) });

/** How `--bend` names `arrow` of `arrows`: the things it joins and which it is of those between them (`whichOf`). */
export const nameOfArrow = (arrow, arrows) => ({ from: arrow.from, to: arrow.to, label: undefined, ...whichOf(arrow, arrows) });

/** Which arrow `which` (as `whichOf` gives it) says, for whoever reads to give it to `--bend`: by its label, by its `nth` or by both; one with neither, as having no label. */
export const whichSaid = ({ label, nth }) => [
  ...(label === undefined && nth !== undefined ? [] : [labelled(label)]), ...(nth === undefined ? [] : [nthWord(nth)]),
].join(' ');

/** Whether `one` and `other` (as `whichOf` gives them) say the same arrow of those between two things. Where one says none, it holds for all of them; with no `nth`, it is the first with its label. */
export const sameWhich = (one, other) => one === undefined || other === undefined
  || (one.label === other.label && (one.nth ?? 1) === (other.nth ?? 1));
