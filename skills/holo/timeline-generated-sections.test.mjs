// The timelines from a seed whose moments change section, in a file of their own, to run beside the other generated ones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawn, moving } from './pages-for-tests.mjs';
import { SECTION_NAMES, generatedSections, pickingFrom, saidWrong, textOfSections } from './timelines-for-tests.mjs';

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

test('timelines generated from a seed, drawn again with a moment gone to the section beside, a section line taken away or one born between two moments, are never refused, from the positions saved now, from those a --move left with the first section nearer the ones after it, and from those saved when no moment said where the fence of its section stood; every moment that stands elsewhere is said, moved or by what grew that the drawing before had, and drawn again nothing moves', () => {
  const wrong = [];
  for (let seed = 1; seed <= 14; seed += 1) {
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
        wrong.push(...saidWrong(saved, again, unexplaining).map((problem) => `seed ${seed}: ${problem}`));
      }
    }
  }
  assert.equal(wrong.length, 0, `${wrong.length} wrong: ${wrong.slice(0, 5).join('; ')}`);
});
