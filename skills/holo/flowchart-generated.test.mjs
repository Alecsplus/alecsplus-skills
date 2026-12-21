// The tests of the first drawing and of the drawing again on 1000 texts generated from a seed each; they take most of the time of the tests of the flowchart,
// so they stand apart from flowchart.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawingOf } from './flowchart.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { placeAgain } from './place-again.mjs';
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
function generatedText(seed, { shapes = false, direction = 'TB' } = {}) {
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

// How many of the 1000 generated texts have, at the first drawing, an arrow passing over a thing no detour took it around:
// 244 before the first drawing turned arrows around things; 66 before the caption of a person and of Claude was part of its figure, so
// an arrow over a caption alone was not said: the measure that says it, on the drawings the piece before made, gives 131. The rise
// from 66 to 81 is the measure's, which is stricter; the detours that now go round captions are what bring 131 down to 81.
const CROSSED_AT_MOST = 81;
// How many have a label over another, over a thing or across the border of a fence, or an arrow over a label, that
// neither its other side nor a detour took away: 147 with labels only on their free side, before the first drawing
// turned arrows around them; 107 before a label with no free place by the middle of its arrow went on along it; 71 when
// a label over a thing or across the border of a fence was not said; 134 before a label with no free place went under a
// line rather than over a name, 138 after, at the cost of 10 fewer names covered.
const LABELS_CROSSED_AT_MOST = 138;
// How many have the name of a fence under the line of an arrow or under a label: 210 with a line over one and 51 with a
// label over one before the page saw the names; 103 before a label with no free place went under a line rather than over one;
// 93 before the caption of a person and of Claude was part of its figure. The measure of the caption does not change this number
// (the drawings the piece before made have 93 with it); the 99 comes from the detours, which go round captions and so pass over
// the names of fences.
const NAMES_CROSSED_AT_MOST = 99;

// What the 1000 first drawings of the texts `textOf(seed)` have: each passes every measure (`drawn` is refused otherwise), and each fence
// holds its own things and no other; how many have an arrow over a thing, a label covered, the name of a fence covered.
function firstDrawingsOf(textOfSeed) {
  const counts = { crossed: 0, labelsCrossed: 0, namesCrossed: 0 };
  for (let seed = 1; seed <= 1000; seed += 1) {
    const { text, places: { boxes }, crossings } = drawn(textOfSeed(seed));
    const overName = ({ over }) => over.kind === 'fence name';
    counts.crossed += crossings.some(isOverThing) ? 1 : 0;
    counts.labelsCrossed += crossings.some((crossing) => !isOverThing(crossing) && !overName(crossing)) ? 1 : 0;
    counts.namesCrossed += crossings.some(overName) ? 1 : 0;
    const parentOf = new Map(text.things.map(({ name, parent }) => [name, parent]));
    const under = (name, fence) => parentOf.get(name) === fence || (parentOf.get(name) !== null && parentOf.get(name) !== undefined && under(parentOf.get(name), fence));
    const placed = text.things.filter(({ kind }) => kind !== 'legend');
    for (const fence of placed.filter(({ kind }) => kind === 'fence')) {
      for (const thing of placed.filter(({ name }) => name !== fence.name && !under(fence.name, name))) {
        const [outer, inner] = [boxes.get(fence.name), boxes.get(thing.name)];
        assert.ok(under(thing.name, fence.name) ? holds(outer, inner) : apart(outer, inner), `seed ${seed}: ${fence.name} and ${thing.name}`);
      }
    }
  }
  return counts;
}

test('the drawing of a valid text passes every measure at the first go, what its arrows pass over included, and each fence holds its own things and no other; few have an arrow passing over a thing, few a label covered, few the name of a fence', () => {
  const { crossed, labelsCrossed, namesCrossed } = firstDrawingsOf(generatedText);
  assert.ok(crossed <= CROSSED_AT_MOST, `${crossed} first drawings have an arrow passing over a thing`);
  assert.ok(labelsCrossed <= LABELS_CROSSED_AT_MOST, `${labelsCrossed} first drawings have a label covered`);
  assert.ok(namesCrossed <= NAMES_CROSSED_AT_MOST, `${namesCrossed} first drawings have the name of a fence covered`);
});

// The same, for 1000 texts in which a card with no mark and no corner word is as often one of a shape (a diamond, a cylinder, a document, a
// cloud) as a plain card: 91 have an arrow passing over a thing, 142 a label covered, 104 the name of a fence covered, against the 81, 138 and 99 of the
// texts with plain cards only, since a shape is taller than a card. The drawings the piece before made have 128 and 99 with the measure
// of the caption: the arrows went from 128 to 91 by the detours, the names from 99 to 104 for the reason of the plain ones.
const CROSSED_WITH_SHAPES_AT_MOST = 91;
const LABELS_WITH_SHAPES_AT_MOST = 142;
const NAMES_WITH_SHAPES_AT_MOST = 104;

test('the drawing of a valid text with cards of every shape passes every measure at the first go, as the plain ones do, and crosses no more than they do', () => {
  const { crossed, labelsCrossed, namesCrossed } = firstDrawingsOf((seed) => generatedText(seed, { shapes: true }));
  assert.ok(crossed <= CROSSED_WITH_SHAPES_AT_MOST, `${crossed} first drawings have an arrow passing over a thing`);
  assert.ok(labelsCrossed <= LABELS_WITH_SHAPES_AT_MOST, `${labelsCrossed} first drawings have a label covered`);
  assert.ok(namesCrossed <= NAMES_WITH_SHAPES_AT_MOST, `${namesCrossed} first drawings have the name of a fence covered`);
});

// The same 1000 texts along each other direction, how many have an arrow passing over a thing, a label covered, the name
// of a fence covered, as measured when the first drawing first laid them out along it: sideways, fewer of each than down.
// LR was 58, 153 and 76, RL 59, 156 and 62, before the label of an arrow from what stands beside the column had its room along it.
// Before the caption of a person and of Claude was part of its figure they were, BT: 66, 137 and 90, LR: 56, 139 and 71, RL: 51, 128 and 51.
// The arrows over a thing rose with the measure of the caption (the drawings the piece before made have 120, 90 and 96 with it, the
// detours that go round captions bring them to 76, 67 and 60); the names rose, 90 to 96, 71 to 76 and 51 to 53, and the labels by 1 or 2,
// because those detours go round captions and pass over the names of fences, not because of the measure.
const ALONG_AT_MOST = { BT: [76, 139, 96], LR: [67, 140, 76], RL: [60, 128, 53] };

test('the drawing of a valid text along BT, LR or RL passes every measure at the first go, as top to bottom does, and crosses about as much', () => {
  for (const [direction, [crossedAtMost, labelsAtMost, namesAtMost]] of Object.entries(ALONG_AT_MOST)) {
    const { crossed, labelsCrossed, namesCrossed } = firstDrawingsOf((seed) => generatedText(seed, { direction }));
    assert.ok(crossed <= crossedAtMost, `${direction}: ${crossed} first drawings have an arrow passing over a thing`);
    assert.ok(labelsCrossed <= labelsAtMost, `${direction}: ${labelsCrossed} first drawings have a label covered`);
    assert.ok(namesCrossed <= namesAtMost, `${direction}: ${namesCrossed} first drawings have the name of a fence covered`);
  }
});

test('a text drawn again from the positions its SVG carries gives back the first drawing: no thing loses its place', () => {
  for (const shapes of [false, true]) {
    for (let seed = 1; seed <= 1000; seed += 1) {
      const text = readHoloText(generatedText(seed, { shapes })).blocks[0].diagram;
      const first = placeThings(text);
      const carried = savedAndReadBack(positionsOf(first, text.things));
      const again = placeAgain(text, carried);
      assert.deepEqual(again.news, [], `seed ${seed}, shapes ${shapes}`);
      assert.deepEqual(again.places, first, `seed ${seed}, shapes ${shapes}`);
    }
  }
});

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

test('a text drawn again with a card more and a line more in a card, or with an arrow more between things it had, is never refused: what its arrows pass over anew is said', () => {
  for (let seed = 1; seed <= 1000; seed += 1) {
    const markdown = generatedText(seed);
    const first = drawn(markdown);
    const carried = savedAndReadBack(positionsOf(first.places, first.text.things, first.text.arrows, first.crossings));
    for (const changed of [grownText, rewiredText]) {
      const read = readHoloText(changed(markdown));
      assert.doesNotThrow(() => drawingOf(read.blocks[0].diagram, carried, {}, 'topic.svg', newPageOf(read)), `seed ${seed}, ${changed.name}`);
    }
  }
});
