// The timelines from a seed, in a file of their own: they take as long as all the other tests of the timeline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawn, moving, placeOf } from './pages-for-tests.mjs';
import { centre, textOf } from './timelines-for-tests.mjs';

// A timeline from a seed, two to four sections of one to three moments; `changed`, the same with the name of one section and the event of one moment written anew,
// and `shorter`, the same with one moment taken away from a section that has more.
function generatedTimelines(seed) {
  let state = seed * 7919;
  const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const names = ['ottobre', 'two words', 'a section with quite a long name', 'a name so long that no moment of it is ever as wide as it is'];
  const events = ['x', 'one event', 'an event said in many more words'];
  const sections = Array.from({ length: 2 + Math.floor(random() * 3) }, () => ({ name: pick(names), events: Array.from({ length: 1 + Math.floor(random() * 3) }, () => pick(events)) }));
  const block = (written) => ['timeline', ...written.flatMap(({ name, events: held }, index) => [`section ${name} ${index}`, ...held.map((event, at) => `m${index}${at} : ${event}`)])];
  const [renamed, told] = [pick(sections), pick(sections)];
  const changed = sections.map((section) => ({ name: section === renamed ? pick(names) : section.name, events: section === told ? [...section.events.slice(0, -1), pick(events)] : section.events }));
  const lines = block(sections);
  const removable = lines.filter((line, index) => index > 1 && [index - 1, index + 1].some((beside) => lines[beside]?.startsWith('m')) && line.startsWith('m'));
  const removed = pick(removable);
  return { text: textOf(lines), changed: textOf(block(changed)), shorter: textOf(lines.filter((line) => line !== removed)) };
}

// What `again`, drawn from the positions `saved`, says wrong of the moments that stand elsewhere: one said neither moved nor by a `wider:` of the drawing, one said moved that stays.
function saidWrong(saved, { positions, saying }) {
  const elsewhere = positions.filter((line) => Math.abs(centre(line) - centre(placeOf({ positions: saved }, line.name))) > 1e-6).map(({ name }) => name);
  const moved = saying.filter((line) => line.startsWith('moved: ')).map((line) => line.slice('moved: '.length).split(',')[0]);
  const grew = saying.some((line) => line.startsWith('wider: '));
  return [...elsewhere.filter((name) => !grew && !moved.includes(name)).map((name) => `${name} moved, not said`),
    ...moved.filter((name) => !elsewhere.includes(name)).map((name) => `${name} said moved, stays`)];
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
