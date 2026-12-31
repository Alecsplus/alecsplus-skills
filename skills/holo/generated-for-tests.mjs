// The 1000 texts generated from a seed each, and what the tests on them ask of their first drawing and of the drawing again: used by the
// flowchart-generated-*.test.mjs, one file for each kind of text and part of the seeds, so that `node --test` runs them at the same time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawingOf } from './flowchart.mjs';
import { readHoloText } from './holo-text.mjs';
import { positionsOf } from './flowchart-positions.mjs';
import { isOverThing } from './crossings.mjs';
import { textAlong } from './texts-for-tests.mjs';
import { apart, drawn, holds, newPageOf, savedAndReadBack } from './drawings-for-tests.mjs';

// The ways to write a thing that is a card of a shape, a figure, or a plain card, as `(name, words)`. A list of its own, not one read from
// figures.mjs: the counts of generated-ceilings-for-tests.mjs are of the texts it gives, and a figure more must not change them.
const SHAPED = [
  (name, words) => `${name}["${words}"]`, (name, words) => `${name}{"${words}"}`, (name, words) => `${name}[("${words}")]`,
  (name, words) => `${name}@{ shape: doc, label: "${words}" }`, (name, words) => `${name}@{ shape: cloud, label: "${words}" }`, (name, words) => `${name}{${words}}`,
];

// Texts of every shape holo reads, made from a seed so a failure can be drawn again; with `shapes`, a card with no mark and no corner word is
// as often one of a shape or a figure; the block goes along `direction`.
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

// The first drawings of the texts `textOfSeed(seed)` of the seeds `firstSeed` to `lastSeed`: each passes every measure (`drawn` is refused
// otherwise).
function firstDrawingsOf(textOfSeed, firstSeed, lastSeed) {
  return Array.from({ length: lastSeed - firstSeed + 1 }, (_, index) => {
    const seed = firstSeed + index;
    const markdown = textOfSeed(seed);
    return { seed, markdown, ...drawn(markdown) };
  });
}

// That in each of `drawings` each fence holds its own things and no other; how many have an arrow over a thing, a label covered, the name of a
// fence covered.
function countsOf(drawings) {
  const counts = { crossed: 0, labelsCrossed: 0, namesCrossed: 0 };
  const overName = ({ over }) => over.kind === 'fence name';
  for (const { seed, text, places: { boxes }, crossings } of drawings) {
    counts.crossed += crossings.some(isOverThing) ? 1 : 0;
    counts.labelsCrossed += crossings.some((crossing) => !isOverThing(crossing) && !overName(crossing)) ? 1 : 0;
    counts.namesCrossed += crossings.some(overName) ? 1 : 0;
    assertFencesHoldTheirs(text, boxes, `seed ${seed}`);
  }
  return counts;
}

// The three counts of `countsOf` against their ceilings `[crossed, labelsCrossed, namesCrossed]`; `where` says which texts, when a direction does.
function assertCrossingsAtMost({ crossed, labelsCrossed, namesCrossed }, [crossedAtMost, labelsAtMost, namesAtMost], where = '') {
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

// What `make` returns, made when first asked and then kept.
function once(make) {
  let made;
  return () => (made ??= make());
}

// The first and the last seed of the part `part` (from 1) of the `parts` equal ones the 1000 are cut into.
function seedsOfPart(part, parts) {
  const size = 1000 / parts;
  return [(part - 1) * size + 1, part * size];
}

/**
 * Declares the test of the first drawings of the part `part` (from 1) of the seeds of a kind of generated text, one of those of
 * generated-ceilings-for-tests.mjs: the seeds are cut into as many parts as its `atMost` has. Returns that part, for `testNeverRefused` to ask
 * of the same drawings: they are made once.
 */
export function testFirstDrawings({ title, textOfSeed, atMost, where }, part) {
  const [firstSeed, lastSeed] = seedsOfPart(part, Object.keys(atMost).length);
  const seeds = `seeds ${firstSeed} to ${lastSeed}`;
  const drawings = once(() => firstDrawingsOf(textOfSeed, firstSeed, lastSeed));
  test(`${title} (${seeds})`, () => {
    assertCrossingsAtMost(countsOf(drawings()), atMost[part], where);
  });
  return { seeds, drawings };
}

/**
 * Declares the test that the texts of a part returned by `testFirstDrawings`, drawn again from the positions their first drawing carries after a
 * card more or an arrow more, are never refused.
 */
export function testNeverRefused({ seeds, drawings }) {
  test(`a text drawn again with a card more and a line more in a card, or with an arrow more between things it had, is never refused: what its arrows pass over anew is said (${seeds})`, () => {
    for (const { seed, markdown, text, places, crossings } of drawings()) {
      const carried = savedAndReadBack(positionsOf(places, text.things, text.arrows, crossings));
      for (const changed of [grownText, rewiredText]) {
        const read = readHoloText(changed(markdown));
        assert.doesNotThrow(() => drawingOf(read.blocks[0].diagram, carried, {}, 'topic.svg', newPageOf(read)), `seed ${seed}, ${changed.name}`);
      }
    }
  });
}
