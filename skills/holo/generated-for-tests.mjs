// The 1000 texts generated from a seed each, and what the tests on them ask of their first drawing and of the drawing again: used by the
// flowchart-generated-*.test.mjs, one file for each thing asked, so that `node --test` runs them at the same time.
import assert from 'node:assert/strict';
import { drawingOf } from './flowchart.mjs';
import { readHoloText } from './holo-text.mjs';
import { positionsOf } from './flowchart-positions.mjs';
import { isOverThing } from './refusals.mjs';
import { textAlong } from './texts-for-tests.mjs';
import { apart, drawn, holds, newPageOf, savedAndReadBack } from './drawings-for-tests.mjs';

// The ways to write a thing that is a card of a shape, or one of the plain card, as `(name, words)`.
const SHAPED = [
  (name, words) => `${name}["${words}"]`, (name, words) => `${name}{"${words}"}`, (name, words) => `${name}[("${words}")]`,
  (name, words) => `${name}@{ shape: doc, label: "${words}" }`, (name, words) => `${name}@{ shape: cloud, label: "${words}" }`, (name, words) => `${name}{${words}}`,
];

// Texts of every shape holo reads, made from a seed so a failure can be drawn again; with `shapes`, a card with no mark and no corner word is
// as often one of a shape; the block goes along `direction`.
export function generatedText(seed, { shapes = false, direction = 'TB' } = {}) {
  let state = seed;
  const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const words = ['MySQL row', 'two Mongo documents', 'shop init', 'the cashier', 'one more, by itself', 'kitchen', 'a long sentence about the night shift'];
  const kinds = ['', '', '', ':::persona', ':::claude', ':::text', ':::slot'];
  const lines = [];
  const names = [];
  const fill = (depth) => {
    for (let count = 1 + Math.floor(random() * 4); count > 0; count -= 1) {
      const name = `n${names.length}`;
      if (depth < 3 && random() < 0.25) {
        lines.push(`subgraph ${name}["${pick(words)}"]`);
        names.push(name);
        fill(depth + 1);
        lines.push('end');
      } else {
        const corner = random() < 0.2 ? '<br><small>every time</small>' : '';
        const kind = pick(kinds);
        const shape = shapes && kind === '' && corner === '' ? pick(SHAPED) : undefined;
        lines.push(shape ? shape(name, pick(words)) : `${name}["${pick(words)}${kind === '' ? corner : ''}"]${kind}`);
        names.push(name);
      }
    }
  };
  fill(0);
  if (random() < 0.3) lines.splice(random() < 0.5 ? 0 : lines.length, 0, 'key["plum: the store"]:::legend'); // a legend belongs to the drawing, not to a fence
  for (let count = Math.floor(random() * 2 * names.length); count > 0; count -= 1) {
    const [from, to] = [pick(names), pick(names)];
    if (from !== to) lines.push(`${from} ${pick(['-->', '-.->'])}${random() < 0.3 ? `|${pick(words)}|` : ''} ${to}`);
  }
  return textAlong(direction, ...lines);
}

// That in the `boxes` of the things of `text` each fence holds its own things and no other; `where` says which drawing.
export function assertFencesHoldTheirs(text, boxes, where) {
  const parentOf = new Map(text.things.map(({ name, parent }) => [name, parent]));
  const under = (name, fence) => parentOf.get(name) === fence || (parentOf.get(name) !== null && parentOf.get(name) !== undefined && under(parentOf.get(name), fence));
  const placed = text.things.filter(({ kind }) => kind !== 'legend');
  for (const fence of placed.filter(({ kind }) => kind === 'fence')) {
    for (const thing of placed.filter(({ name }) => name !== fence.name && !under(fence.name, name))) {
      const [outer, inner] = [boxes.get(fence.name), boxes.get(thing.name)];
      assert.ok(under(thing.name, fence.name) ? holds(outer, inner) : apart(outer, inner), `${where}: ${fence.name} and ${thing.name}`);
    }
  }
}

// What the 1000 first drawings of the texts `textOf(seed)` have: each passes every measure (`drawn` is refused otherwise), and each fence
// holds its own things and no other; how many have an arrow over a thing, a label covered, the name of a fence covered.
export function firstDrawingsOf(textOfSeed) {
  const counts = { crossed: 0, labelsCrossed: 0, namesCrossed: 0 };
  for (let seed = 1; seed <= 1000; seed += 1) {
    const { text, places: { boxes }, crossings } = drawn(textOfSeed(seed));
    const overName = ({ over }) => over.kind === 'fence name';
    counts.crossed += crossings.some(isOverThing) ? 1 : 0;
    counts.labelsCrossed += crossings.some((crossing) => !isOverThing(crossing) && !overName(crossing)) ? 1 : 0;
    counts.namesCrossed += crossings.some(overName) ? 1 : 0;
    assertFencesHoldTheirs(text, boxes, `seed ${seed}`);
  }
  return counts;
}

// The three counts of `firstDrawingsOf` against their ceilings `[crossed, labelsCrossed, namesCrossed]`; `where` says which texts, when it is not all of them.
export function assertCrossingsAtMost({ crossed, labelsCrossed, namesCrossed }, [crossedAtMost, labelsAtMost, namesAtMost], where = '') {
  assert.ok(crossed <= crossedAtMost, `${where}${crossed} first drawings have an arrow passing over a thing`);
  assert.ok(labelsCrossed <= labelsAtMost, `${where}${labelsCrossed} first drawings have a label covered`);
  assert.ok(namesCrossed <= namesAtMost, `${where}${namesCrossed} first drawings have the name of a fence covered`);
}

// The text with one card more, tied by an arrow to its first card, which takes one line more.
function grownText(markdown) {
  const [, card, words] = /^(\w+)\["([^"]*)"\]$/m.exec(markdown) ?? [];
  const more = card === undefined ? markdown : markdown.replace(`${card}["${words}"]`, `${card}["${words}<br>one line more"]`)
    .replace(/\n```\n$/, `\nadded["one card more"]\n${card} --> added\n\`\`\`\n`);
  return more;
}

// The text with one arrow more, from its first card to its last, two things it had already.
function rewiredText(markdown) {
  const cards = [...markdown.matchAll(/^(\w+)\["/gm)].map(([, card]) => card).filter((card) => card !== 'key');
  return cards.length < 2 ? markdown : markdown.replace(/\n```\n$/, `\n${cards[0]} -->|one arrow more| ${cards.at(-1)}\n\`\`\`\n`);
}

// That the texts of the seeds `firstSeed` to `lastSeed`, drawn again from the positions their first drawing carries after a card more or an arrow
// more, are never refused. The 1000 seeds are drawn in two files, because the first drawings take most of the time.
export function assertNeverRefusedInSeeds(firstSeed, lastSeed) {
  for (let seed = firstSeed; seed <= lastSeed; seed += 1) {
    const markdown = generatedText(seed);
    const first = drawn(markdown);
    const carried = savedAndReadBack(positionsOf(first.places, first.text.things, first.text.arrows, first.crossings));
    for (const changed of [grownText, rewiredText]) {
      const read = readHoloText(changed(markdown));
      assert.doesNotThrow(() => drawingOf(read.blocks[0].diagram, carried, {}, 'topic.svg', newPageOf(read)), `seed ${seed}, ${changed.name}`);
    }
  }
}
