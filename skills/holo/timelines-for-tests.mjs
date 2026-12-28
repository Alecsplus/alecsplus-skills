// What the tests of the timeline share: the holo text they draw, the middle of a thing drawn, the timelines from a seed and what a drawing made again says wrong.
import { placeOf } from './pages-for-tests.mjs';

// A holo text of the blocks `blocks`, each the lines inside it, with prose between them.
export const textOf = (...blocks) => ['Says: the plugin went out in two months', '', 'Sources:', '- .claude-plugin/plugin.json:3', '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose.', ''])].join('\n');
export const centre = ({ x, width }) => x + width / 2;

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
