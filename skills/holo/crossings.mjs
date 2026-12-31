// What the arrows of a text pass over on the page, by the names of the text: from the marks the page keeps (marks.mjs), judged by `crossingsAmong`
// (strokes.mjs), each crossing named, said as the command says it and told from the others. What is refused of them is in refusals.mjs.
import assert from 'node:assert/strict';
import { sameWhich, whichOf, whichSaid } from './arrow-names.mjs';
import { distinct } from './distinct.mjs';
import { isThing, kindSaid, ofKind } from './marks.mjs';
import { crossingsJudgedAmong } from './strokes.mjs';
import { THING_KINDS } from './thing-kinds.mjs';

// The label of an arrow of a text by the arrow it belongs to: the names of the two things it joins and its words.
const labelOf = ({ from, to, label }) => ({ from, to, label });

// A label as the command says it, by its words and the arrow it belongs to: two arrows can have the same words.
const labelSaid = ({ from, to, label }) => `label "${label}" of ${from} → ${to}`;

// Two families of kinds: the kind `crossingsAmong` (strokes.mjs) gives what a crossing passes over, by what is drawn
// (`card`, `fence`, `label`, ...), and the kind of the crossing named, the keys of `OVERS` (`thing`, `border`, ...).
// What a crossing passes over, by its crossing kind: how `crossingNamed` names it from what `crossingsAmong` gives, and
// how the command says it. A thing by its name; the border of a fence, which only a label stands across, by its fence;
// a label by the arrow it belongs to and where it stands; the name of a fence by its fence and where it is written; a legend by
// its first entry, which a --move of draw.mjs names.
const OVERS = {
  thing: { named: ({ name }) => ({ name }), said: ({ name }) => name },
  border: { named: ({ name }) => ({ fence: name }), said: ({ fence }) => `the border of ${fence}` },
  label: { named: ({ arrow, box }) => ({ ...labelOf(arrow), box }), said: labelSaid },
  'fence name': { named: ({ name, box }) => ({ fence: name, box }), said: ({ fence }) => `the name of ${fence}` },
  legend: { named: ({ entry }) => ({ entry }), said: ({ entry }) => `the legend of ${entry}` },
};
// The crossing kind of each drawn kind `crossingsAmong` gives: the fence a label stands across the border of is a border,
// each thing drawn filled or written is a thing.
const OVER_OF_DRAWN = {
  ...Object.fromEntries(Object.entries(THING_KINDS).map(([kind, { isFilled }]) => [kind, isFilled ? 'thing' : 'border'])),
  label: 'label', 'fence name': 'fence name', legend: 'legend',
};
// A drawn kind that is not in the table is a kind `crossingsAmong` gives and nobody named here: it stops the program.
const overKind = ({ kind }) => {
  assert(Object.hasOwn(OVER_OF_DRAWN, kind), `a crossing over "${kind}" has no crossing kind: add it to OVER_OF_DRAWN (crossings.mjs)`);
  return OVER_OF_DRAWN[kind];
};

// What a crossing `crossingsOf` gives passes over (`over`), as the command says it.
const overSaid = (over) => OVERS[over.kind].said(over);

/** The line the command says for what an arrow or its label passes over, as `crossingsOf` or `crossingsByArrowOf` gives it. */
export const crossingSaid = ({ from, to, label, which, over }) => {
  const passing = label === undefined ? `arrow ${from} → ${to}${which === undefined ? '' : ` ${whichSaid(which)}`}` : labelSaid({ from, to, label });
  return `crosses: ${passing} over ${overSaid(over)}`;
};

/**
 * A crossing `crossingsAmong` (strokes.mjs) gives as `crossingsOf` gives it, by names: the arrow from `from` to `to`, or its label when `label` is
 * given, passes over `over`, `{ kind, ... }` as `OVERS` names it by its kind.
 */
export const crossingNamed = ({ arrow, part, over }) => {
  const kind = overKind(over);
  return { ...(part === 'label' ? labelOf(arrow) : { from: arrow.from, to: arrow.to }), over: { kind, ...OVERS[kind].named(over) } };
};

// The things of a text drawn in `marks`, as `crossingsAmong` (strokes.mjs) takes them, each with its mark. What is
// no thing (the dot of a moment, the words of a chart) has no name, so is judged by no one, but for a legend. A thing drawn in more
// boxes is one item for each.
const thingsJudged = (marks) => [
  ...marks.filter(isThing).flatMap((mark) => mark.boxes
    .map((box) => ({ name: mark.thing.name, kind: kindSaid(mark), fence: mark.thing.fence, box, nameBox: mark.nameBox, mark }))),
  ...ofKind(marks, 'legend').flatMap((mark) => mark.boxes.map((box) => ({ entry: mark.entry, kind: mark.kind, fence: null, box, mark }))),
];

// The arrows of a text drawn in `marks`, as `crossingsAmong` (strokes.mjs) takes them, each with its label and its mark.
const arrowsJudged = (marks) => ofKind(marks, 'arrow')
  .map((mark) => ({ from: mark.joins.from, to: mark.joins.to, label: mark.joins.label, line: mark.line, back: mark.back, labelBox: mark.labelBox, mark }));

// What gives each arrow of a text drawn in `marks` or in `more` of them, or its label, that passes over what it does not join, as `crossingsAmong`
// (strokes.mjs) judges it, by names (`crossingNamed`) and with the marks of the arrow and of the thing it passes over (none for a label).
// One may come more than once: for each box of the thing, for each arrow between the same things.
function crossingsJudged(marks) {
  const crossingsOfArrows = crossingsJudgedAmong(thingsJudged(marks));
  const arrows = arrowsJudged(marks);
  return (more) => crossingsOfArrows([...arrows, ...arrowsJudged(more)])
    .map((crossing) => ({ named: crossingNamed(crossing), arrow: crossing.arrow.mark, thing: crossing.over.mark }));
}
// Whether a crossing is a line over what a drawing is refused for passing over: a thing or a legend.
const isLineOverRefused = ({ label, over }) => label === undefined && ['thing', 'legend'].includes(over.kind);

/**
 * What the arrows of `marks` pass over, each once, for who refuses it: `[{ named, which, arrow, thing }]`, `named` as `crossingsByArrowOf` gives it,
 * `which` telling the arrow from the others between the same things also when it is its label that passes, absent when it is the only one, `arrow`
 * and `thing` the marks of the arrow and of what it passes over (none for a label).
 */
export function crossingMarks(marks) {
  const allJoins = ofKind(marks, 'arrow').map(({ joins }) => joins);
  const crossings = crossingsJudged(marks)([]).map((crossing) => {
    const which = whichOf(crossing.arrow.joins, allJoins);
    const named = { ...crossing.named, ...(which && isLineOverRefused(crossing.named) && { which }) };
    return { ...crossing, named, which };
  });
  return distinct(crossings, (one, other) => sameCrossingByArrow(one.named)(other.named));
}

const namesOf = ({ box, ...names }) => names;
const sameNames = (one, other) => Object.keys({ ...one, ...other }).every((key) => one[key] === other[key]);
/** Whether two crossings are the same by what they name, whichever arrow between the same things passes: where a label or the name of a fence stands is not a name. */
export const sameCrossing = (one) => (other) => ['from', 'to', 'label'].every((key) => one[key] === other[key])
  && sameNames(namesOf(one.over), namesOf(other.over));

/** Whether two crossings are the same and of the same arrow, as far as both say which (`crossingsByArrowOf`): one that does not holds for every arrow between its things. */
export const sameCrossingByArrow = (one) => (other) => sameCrossing(one)(other) && sameWhich(one.which, other.which);

/**
 * Whether a crossing `crossingsOf` gives is the line of an arrow over a thing: the only one a drawing is refused for and
 * the next drawing has to know of; one with a label is only said.
 */
export const isOverThing = ({ label, over }) => label === undefined && over.kind === 'thing';

/**
 * What the arrows of a holo text drawn in `marks` pass over: `[{ from, to, over }]`, by the names of the two things an
 * arrow joins, `[{ from, to, label, over }]` when it is the label of that arrow that stands over something. `over` is
 * `{ kind: 'thing', name }` for a thing; `{ kind: 'label', from, to, label, box }` for a label, its own arrow's too for a
 * line, one drawn before it for a label, named by the arrow it belongs to and with where it stands; `{ kind: 'fence name',
 * fence, box }` for the name of a fence, with where it is written; `{ kind: 'legend', entry }` for a legend, by its first entry;
 * `{ kind: 'border', fence }` for the border of a fence a label stands across. Two arrows between the same things passing over the same thing are one.
 */
export const crossingsOf = (marks) => crossingsWithMore(marks)([]);

/** `crossingsOf` for who draws `marks` once and asks about them with different marks of arrows `more`: `(more) => crossings`. */
export function crossingsWithMore(marks) {
  const crossingsOfMore = crossingsJudged(marks);
  return (more) => distinct(crossingsOfMore(more).map(({ named }) => named), (one, other) => sameCrossing(one)(other));
}

/**
 * `crossingsOf` for who says, refuses or saves what each arrow passes over: a line over a thing or a legend comes once for each arrow between the same
 * two things, `[{ from, to, which, over }]`, `which` telling the arrow from the others (`whichOf`, arrow-names.mjs), absent when it is the only one.
 */
export const crossingsByArrowOf = (marks) => crossingMarks(marks).map(({ named }) => named);
