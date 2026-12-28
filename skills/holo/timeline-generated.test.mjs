// The timelines from a seed, in a file of their own: they take as long as all the other tests of the timeline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawn, moving } from './pages-for-tests.mjs';
import { EVENTS, SECTION_NAMES, generatedSections, pickingFrom, saidWrong, textOfSections } from './timelines-for-tests.mjs';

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

test('timelines generated from a seed, drawn again as they were, with the name of a section and an event written anew, or with a moment taken away, are never refused, from the positions saved now, from those a --move left with the first section nearer the ones after it, and from those saved when no moment said where the fence of its section stood; every moment that stands elsewhere is said, moved or by what grew, and drawn again nothing moves', () => {
  const wrong = [];
  for (let seed = 1; seed <= 50; seed += 1) {
    const { text, changed, shorter } = generatedTimelines(seed);
    const { positions } = drawn(text);
    const nearer = drawn(text, positions, moving(...positions.filter(({ name }) => !name.startsWith('m0')).map(({ name, x, y }) => [name, x - 20.3, y]))).positions;
    for (const written of [text, changed, shorter]) {
      for (const saved of [positions, nearer, positions.map(({ fenceLeft, fenceRight, ...line }) => line)]) {
        const again = drawn(written, saved);
        const still = drawn(written, again.positions);
        assert.deepEqual([still.saying, still.positions], [[], again.positions], `seed ${seed}`);
        wrong.push(...saidWrong(saved, again).map((problem) => `seed ${seed}: ${problem}`));
      }
    }
  }
  assert.equal(wrong.length, 0, `${wrong.length} wrong: ${wrong.slice(0, 5).join('; ')}`);
});
