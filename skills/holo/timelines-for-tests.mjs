// What the tests of the timeline share: the holo text they draw, the middle of a thing drawn, the timelines from a seed, what a drawing made
// again says wrong and the check of the moments that change section.
import assert from 'node:assert/strict';
import { drawn, moving, placeOf } from './pages-for-tests.mjs';
import { overlaps } from './strokes.mjs';

// A holo text of the blocks `blocks`, each the lines inside it, with prose between them.
export const textOf = (...blocks) => ['Says: the plugin went out in two months', '', 'Sources:', '- .claude-plugin/plugin.json:3', '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose.', ''])].join('\n');
export const centre = ({ x, width }) => x + width / 2;
export const fences = ({ elements }) => elements.filter(({ type, opacity }) => type === 'rectangle' && opacity === 18);
/** The pairs of fences of `drawing` that stand one over the other. */
export const fencesCovering = (drawing) => fences(drawing).flatMap((one, index, all) => all.slice(index + 1).filter((other) => overlaps(one, other)).map((other) => [one, other]));

export const SECTION_NAMES = ['ottobre', 'two words', 'a section with quite a long name', 'a name so long that no moment of it is ever as wide as it is'];
export const EVENTS = ['x', 'one event', 'an event said in many more words'];

/** What takes one of a list, always the same ones from the same `seed`. */
export function pickingFrom(seed) {
  let state = seed * 7919;
  const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
  return (list) => list[Math.floor(random() * list.length)];
}

/** The sections of a timeline, two to four of one to three moments, as `pick` takes them: each `{ name, held }`, its moments `{ name, event }`. */
export const generatedSections = (pick) => Array.from({ length: pick([2, 3, 4]) }, (_, index) => ({
  name: `${pick(SECTION_NAMES)} ${index}`, held: Array.from({ length: pick([1, 2, 3]) }, (__, at) => ({ name: `m${index}${at}`, event: pick(EVENTS) })),
}));

/** The holo text of the timeline of `sections`; one with no moment left is not written. */
export const textOfSections = (sections) => textOf(['timeline', ...sections.filter(({ held }) => held.length > 0)
  .flatMap(({ name, held }) => [`section ${name}`, ...held.map((moment) => `${moment.name} : ${moment.event}`)])]);

/**
 * What a drawing made again from the positions `saved` says wrong of the moments that stand elsewhere: one said neither moved nor by a
 * `wider:` of the drawing, one said moved that stays. The `wider:` of the section `born` now, that the drawing before had not, says nothing of them.
 */
export function saidWrong(saved, { positions, saying }, born) {
  const elsewhere = positions.filter((line) => Math.abs(centre(line) - centre(placeOf({ positions: saved }, line.name))) > 1e-6).map(({ name }) => name);
  const moved = saying.filter((line) => line.startsWith('moved: ')).map((line) => line.slice('moved: '.length).split(',')[0]);
  const grew = saying.some((line) => line.startsWith('wider: ') && !line.startsWith(`wider: ${born},`));
  return [...elsewhere.filter((name) => !grew && !moved.includes(name)).map((name) => `${name} moved, not said`),
    ...moved.filter((name) => !elsewhere.includes(name)).map((name) => `${name} said moved, stays`)];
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
  const wrong = [];
  for (let seed = firstSeed; seed <= lastSeed; seed += 1) {
    const pick = pickingFrom(seed);
    const sections = generatedSections(pick);
    const text = textOfSections(sections);
    const { positions } = drawn(text);
    const nearer = drawn(text, positions, moving(...positions.filter(({ name }) => !name.startsWith('m0')).map(({ name, x, y }) => [name, x - 20.3, y]))).positions;
    const born = `${pick(SECTION_NAMES)} ${BORN}`;
    for (const written of resectioned(sections, born).map(textOfSections)) {
      // Positions with no fence do not tell a section born now from one with a name that was smaller: its `wider:` may tell of the moments.
      for (const [saved, unexplaining] of [[positions, born], [nearer, born], [positions.map(({ fenceLeft, fenceRight, ...line }) => line), undefined]]) {
        const again = drawn(written, saved);
        const still = drawn(written, again.positions);
        assert.deepEqual([still.saying, still.positions], [[], again.positions], `seed ${seed}`);
        const covering = fencesCovering(again.drawing).map(() => 'a fence over another');
        wrong.push(...[...saidWrong(saved, again, unexplaining), ...covering].map((problem) => `seed ${seed}: ${problem}`));
      }
    }
  }
  assert.equal(wrong.length, 0, `${wrong.length} wrong: ${wrong.slice(0, 5).join('; ')}`);
}
