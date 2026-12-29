// What the tests of the timeline share: the holo text they draw, the things of its drawing, the timelines from a seed, what a drawing made
// again says wrong and the checks of the moments that keep their section, of the ones that change it and of one on another row.
import assert from 'node:assert/strict';
import { boxOf, cards, drawn, moving, placeOf, wordNamed } from './pages-for-tests.mjs';
import { overlaps } from './strokes.mjs';
import { pageTextSaying } from './texts-for-tests.mjs';

/** The holo text of the blocks of the tests of the timeline, as `pageTextSaying` writes it. */
export const timelinePageText = pageTextSaying('the plugin went out in two months', '.claude-plugin/plugin.json:3');
export const centre = ({ x, width }) => x + width / 2;
export const fences = ({ elements }) => elements.filter(({ type, opacity }) => type === 'rectangle' && opacity === 18);
/** The pairs of fences of `drawing` that stand one over the other. */
export const fencesCovering = (drawing) => fences(drawing).flatMap((one, index, all) => all.slice(index + 1).filter((other) => overlaps(one, other)).map((other) => [one, other]));
/** How far the fence of each section stands from the one before it, left to right. */
export const fencesApart = (drawing) => fences(drawing).slice(1).map((fence, index) => fence.x - (fences(drawing)[index].x + fences(drawing)[index].width));
/** The dots of the moments of a drawing. */
export const dots = ({ elements }) => elements.filter(({ type }) => type === 'ellipse');
/** The lines of a drawing. */
export const lines = ({ elements }) => elements.filter(({ type }) => type === 'line');
/** The card of `drawing` that holds the text that says `content`. */
export const holding = (drawing, content) => { const word = wordNamed(drawing, content); return cards(drawing).find((card) => overlaps(boxOf(card), boxOf(word))); };

/** The lines of a timeline of two sections, with its title. */
export const VERSIONS = [
  'timeline', 'title le versioni del plugin', 'section ottobre', '8 ott 2026 : 0.1.0, la prima', '19 ott : 1.0.0', ': 1.0.1',
  'section novembre', '3 nov : 1.2.0', '5 nov : 1.3.0', '17 nov : 1.4.1',
];
export const WIDE_NAME = 'a section with a name much wider than the moment under it';

/** The text `text` drawn, with the moment `name` then carried `by` to the right by a --move. */
export const drawnWithMove = (text, name, by) => { const first = drawn(text); const { x, y } = placeOf(first, name); return drawn(text, first.positions, moving([name, x + by, y])); };

const SECTION_NAMES = ['ottobre', 'two words', 'a section with quite a long name', 'a name so long that no moment of it is ever as wide as it is'];
const EVENTS = ['x', 'one event', 'an event said in many more words'];

/** What takes one of a list, always the same ones from the same `seed`. */
function pickingFrom(seed) {
  let state = seed * 7919;
  const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
  return (list) => list[Math.floor(random() * list.length)];
}

/** The sections of a timeline, two to four of one to three moments, as `pick` takes them: each `{ name, held }`, its moments `{ name, event }`. */
const generatedSections = (pick) => Array.from({ length: pick([2, 3, 4]) }, (_, index) => ({
  name: `${pick(SECTION_NAMES)} ${index}`, held: Array.from({ length: pick([1, 2, 3]) }, (__, at) => ({ name: `m${index}${at}`, event: pick(EVENTS) })),
}));

/** The holo text of the timeline of `sections`; one with no moment left is not written. */
const textOfSections = (sections) => timelinePageText(['timeline', ...sections.filter(({ held }) => held.length > 0)
  .flatMap(({ name, held }) => [`section ${name}`, ...held.map((moment) => `${moment.name} : ${moment.event}`)])]);

/**
 * What a drawing made again from the positions `saved` says wrong of the moments that stand elsewhere: one said neither moved nor by a
 * `wider:` or a `new:` of the drawing, one said moved that stays. The `wider:` of the section `born` now, that the drawing before had not,
 * says nothing of them.
 */
function saidWrong(saved, { positions, saying }, born) {
  const kept = positions.filter(({ name }) => placeOf({ positions: saved }, name) !== undefined);
  const elsewhere = kept.filter((line) => Math.abs(centre(line) - centre(placeOf({ positions: saved }, line.name))) > 1e-6).map(({ name }) => name);
  const moved = saying.filter((line) => line.startsWith('moved: ')).map((line) => line.slice('moved: '.length).split(',')[0]);
  const isTold = saying.some((line) => line.startsWith('new: ') || (line.startsWith('wider: ') && !line.startsWith(`wider: ${born},`)));
  return [...elsewhere.filter((name) => !isTold && !moved.includes(name)).map((name) => `${name} moved, not said`),
    ...moved.filter((name) => !elsewhere.includes(name)).map((name) => `${name} said moved, stays`)];
}

/**
 * The positions the timeline of `text` is drawn again from, each `{ saved, tellsFences }`, the lines and whether they say where the fences
 * stood: those saved now, those a --move left with the first section nearer the ones after it, and those saved when no moment said where
 * the fence of its section stood.
 */
function savesOf(text) {
  const { positions } = drawn(text);
  const nearer = drawn(text, positions, moving(...positions.filter(({ name }) => !name.startsWith('m0')).map(({ name, x, y }) => [name, x - 20.3, y]))).positions;
  return [
    { saved: positions, tellsFences: true }, { saved: nearer, tellsFences: true },
    { saved: positions.map(({ fenceLeft, fenceRight, ...line }) => line), tellsFences: false },
  ];
}

/**
 * Of each seed from `firstSeed` to `lastSeed`, `casesOf(seed)` gives the texts `written` anew, the `saves` each is drawn again from (as
 * `savesOf`) and `wrongIn(save, again)`, what the drawing made again from one says wrong: none is refused, none says anything wrong, and
 * drawn once more nothing moves and nothing is said.
 */
function assertDrawnAgainInSeeds(firstSeed, lastSeed, casesOf) {
  const wrong = [];
  for (let seed = firstSeed; seed <= lastSeed; seed += 1) {
    const { written, saves, wrongIn } = casesOf(seed);
    for (const text of written) {
      for (const save of saves) {
        const again = drawn(text, save.saved);
        const still = drawn(text, again.positions);
        assert.deepEqual([still.saying, still.positions], [[], again.positions], `seed ${seed}`);
        wrong.push(...wrongIn(save, again).map((problem) => `seed ${seed}: ${problem}`));
      }
    }
  }
  assert.equal(wrong.length, 0, `${wrong.length} wrong: ${wrong.slice(0, 5).join('; ')}`);
}

// A timeline from a seed; `changed`, the same with the name of one section and the event of one moment written anew, and `shorter`, the
// same with one moment taken away from a section that has more.
function generatedTimelines(seed) {
  const pick = pickingFrom(seed);
  const sections = generatedSections(pick);
  const [renamed, told] = [pick(sections), pick(sections)];
  const changed = sections.map((section, index) => ({
    name: section === renamed ? `${pick(SECTION_NAMES)} ${index}` : section.name,
    held: section === told ? [...section.held.slice(0, -1), { ...section.held.at(-1), event: pick(EVENTS) }] : section.held,
  }));
  const removed = pick(sections.filter(({ held }) => held.length > 1).flatMap(({ held }) => held));
  const shorter = sections.map(({ name, held }) => ({ name, held: held.filter((moment) => moment !== removed) }));
  return { text: textOfSections(sections), changed: textOfSections(changed), shorter: textOfSections(shorter) };
}

export const KEPT_SECTIONS_TITLE = 'timelines generated from a seed, drawn again as they were, with the name of a section and an event written anew, or with a moment taken away, are never refused, from the positions saved now, from those a --move left with the first section nearer the ones after it, and from those saved when no moment said where the fence of its section stood; every moment that stands elsewhere is said, moved or by what grew, and drawn again nothing moves';

/** What `KEPT_SECTIONS_TITLE` says, of the timelines of the seeds `firstSeed` to `lastSeed`. */
export function assertKeptSectionsInSeeds(firstSeed, lastSeed) {
  assertDrawnAgainInSeeds(firstSeed, lastSeed, (seed) => {
    const { text, changed, shorter } = generatedTimelines(seed);
    return { written: [text, changed, shorter], saves: savesOf(text), wrongIn: ({ saved }, again) => saidWrong(saved, again) };
  });
}

const BORN = 'born now';

// `sections` with the ones from `index`, `count` of them, written as `written`.
const withSections = (sections, index, count, written) => [...sections.slice(0, index), ...written, ...sections.slice(index + count)];

// Every way one moment, or one section line, of `sections` can change section: the last moment gone to the section after, the first one to the
// section before, the line of a section taken away, and one `born` between two moments of a section.
const resectioned = (sections, born) => sections.flatMap((section, index) => {
  const { name, held } = section;
  const next = sections[index + 1];
  const beside = next === undefined ? [] : [
    [{ name, held: held.slice(0, -1) }, { name: next.name, held: [held.at(-1), ...next.held] }],
    [{ name, held: [...held, next.held[0]] }, { name: next.name, held: next.held.slice(1) }],
    [{ name, held: [...held, ...next.held] }],
  ].map((written) => withSections(sections, index, 2, written));
  const parted = held.slice(1).map((_, at) => withSections(sections, index, 1, [{ name, held: held.slice(0, at + 1) }, { name: born, held: held.slice(at + 1) }]));
  return [...beside, ...parted];
});

export const SECTION_CHANGES_TITLE = 'timelines generated from a seed, drawn again with a moment gone to the section beside, a section line taken away or one born between two moments, are never refused, from the positions saved now, from those a --move left with the first section nearer the ones after it, and from those saved when no moment said where the fence of its section stood; no fence stands over another, every moment that stands elsewhere is said, moved or by what grew that the drawing before had, and drawn again nothing moves';

/** What `SECTION_CHANGES_TITLE` says, of the timelines of the seeds `firstSeed` to `lastSeed`. */
export function assertSectionChangesInSeeds(firstSeed, lastSeed) {
  assertDrawnAgainInSeeds(firstSeed, lastSeed, (seed) => {
    const pick = pickingFrom(seed);
    const sections = generatedSections(pick);
    const born = `${pick(SECTION_NAMES)} ${BORN}`;
    return {
      written: resectioned(sections, born).map(textOfSections),
      saves: savesOf(textOfSections(sections)),
      // Positions with no fence do not tell a section born now from one with a name that was smaller: its `wider:` may tell of the moments.
      wrongIn: ({ saved, tellsFences }, again) => [...saidWrong(saved, again, tellsFences ? born : undefined), ...fencesCovering(again.drawing).map(() => 'a fence over another')],
    };
  });
}

// Every way one moment of `sections` can be `born`: before each of the ones of a section, and after its last.
const withMomentBorn = (sections, born) => sections.flatMap(({ name, held }, index) => Array.from({ length: held.length + 1 }, (_, at) => (
  withSections(sections, index, 1, [{ name, held: [...held.slice(0, at), born, ...held.slice(at)] }]))));

/**
 * The positions the timeline of `text` is drawn again from when a --move put the moment `picked` on a row `down` from the others, and as much
 * farther from the ones on its two sides, that the line passes under the words of the lower ones.
 */
function savedOnAnotherRow(text, picked, down) {
  const { positions } = drawn(text);
  const from = positions.findIndex(({ name }) => name === picked);
  const moves = positions.slice(from).map(({ name, x, y }) => (name === picked ? [name, x + Math.abs(down), y + down] : [name, x + 2 * Math.abs(down), y]));
  return drawn(text, positions, moving(...moves)).positions;
}

export const OTHER_ROWS_TITLE = 'timelines generated from a seed with a moment a --move put on another row, drawn again with a moment born, one gone to the section beside, a section line taken away or one born, are never refused; every moment that stands elsewhere is said, moved or by what grew or is new, and drawn again nothing moves';

/** What `OTHER_ROWS_TITLE` says, of the timelines of the seeds `firstSeed` to `lastSeed`. */
export function assertOtherRowsInSeeds(firstSeed, lastSeed) {
  assertDrawnAgainInSeeds(firstSeed, lastSeed, (seed) => {
    const pick = pickingFrom(seed);
    const sections = generatedSections(pick);
    const picked = pick(sections.flatMap(({ held }) => held)).name;
    return {
      written: [...withMomentBorn(sections, { name: 'the one born now', event: pick(EVENTS) }), ...resectioned(sections, `${pick(SECTION_NAMES)} ${BORN}`)].map(textOfSections),
      saves: [{ saved: savedOnAnotherRow(textOfSections(sections), picked, pick([-300, -120, 60, 120, 300])) }],
      wrongIn: ({ saved }, again) => saidWrong(saved, again),
    };
  });
}
