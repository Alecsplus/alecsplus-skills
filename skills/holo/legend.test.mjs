// The legend of a drawing is measured as the title of a block is: what stands over it, or under it, is refused, saying where to fix it, but for
// an arrow the text brings over the legend of its own block, which is said, as one over a thing is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holo } from './holo.mjs';
import { Refusal } from './refusals.mjs';
import { drawn, moving, placeOf } from './pages-for-tests.mjs';
import { says, sources, assertNotRefused, assertRefused, joins } from './drawn-by-hand-for-tests.mjs';
import { stradaPageText as textOf } from './texts-for-tests.mjs';
import { named } from './things-for-tests.mjs';

const PLUM = [{ color: '#5e2a4b', text: 'plum: the store' }];

test('whatever stands over a legend, or under it, is refused, naming both, by where the legend is placed; what stands beside it is not', () => {
  const over = {
    'legend "plum: the store" and card "ticket" overlap': (page, y) => page.card(0, y, 200, 'ticket', { thing: named('A') }),
    'legend "plum: the store" and fence "shop" overlap': (page, y) => page.fence(0, y, 200, 90, 'shop', { thing: named('F') }),
    'legend "plum: the store" and text "a note" overlap': (page, y) => page.text(0, y, 'a note'),
    'legend "plum: the store" and title "la strada" overlap': (page, y) => page.blockTitle(0, y + 47.5, 'la strada'),
    'legend "plum: the store" and legend "blue: the shop" overlap': (page, y) => page.legend(0, y, [{ color: '#1f4e8c', text: 'blue: the shop' }]),
  };
  for (const [problem, draw] of Object.entries(over)) {
    const [covered, beside] = [10, 30].map((y) => {
      const page = holo({ says, sources });
      page.legend(0, 0, PLUM, { entry: 'k', placed: '--move k 0 0' });
      draw(page, y);
      return page;
    });
    assertRefused(covered, new RegExp(`fix --move k 0 0, not the check:\\n- ${problem}`));
    assertNotRefused(beside);
  }
});

test('an arrow, or its label, over a legend is refused once, naming the arrow, unless whoever draws has been told of it', () => {
  const across = (x) => {
    const page = holo({ says, sources });
    page.legend(x, 100, PLUM, { entry: 'k' });
    page.card(0, 0, 200, 'ticket', { thing: named('A') });
    page.card(0, 300, 200, 'piece', { thing: named('B') });
    page.arrows([{ from: [100, 54], to: [100, 300], label: 'goes', joins: { ...joins, label: 'goes' } }]);
    return page;
  };
  assertRefused(across(0), /not the check:\n- arrow from "A" to "B" labelled "goes" passes over legend "plum: the store"$/);
  assertNotRefused(across(300));
  assert.doesNotThrow(() => across(0).drawingFor('topic.excalidraw', across(0).crossings()));
});

// A page of one block with a legend above two cards, one below the other, and the lines of a drawing that has the legend between the two.
const strada = (...lines) => textOf(['flowchart TB', 'A["ticket"]', 'k["plum: the store"]:::legend', 'B["piece"]', ...lines]);
const legendOf = ({ positions }) => positions.find(({ kind }) => kind === 'legend');
function legendBetween() {
  const { positions } = drawn(strada());
  return positions.map((line) => (line.kind === 'legend' ? { ...line, x: 20, y: 150 } : line.name === 'A' ? { ...line, x: 20, y: 20 } : { ...line, x: 20, y: 300 }));
}

test('a --move that puts a legend over a card, or a card over the legend, is refused by that --move, and a legend the drawing before put there by the place it has', () => {
  const saved = legendBetween();
  for (const [name, y] of [['k', 30], ['A', 140]]) {
    assert.throws(() => drawn(strada(), saved, moving([name, 20, y])), (error) => error instanceof Refusal
      && error.message.includes(`fix --move ${name} 20 ${y}, not the check:\n- legend "plum: the store" and card "ticket" overlap`));
  }
  const over = saved.map((line) => (line.kind === 'legend' ? { ...line, y: 30 } : line));
  assert.throws(() => drawn(strada(), over), (error) => error.message.includes('the position of k (--move k <x> <y>)'));
});

test('an arrow the text adds over the legend is drawn and said, never refused, also with something else moved; one a --move brings there is refused', () => {
  const saved = legendBetween();
  const { positions, saying } = drawn(strada('A --> B'), saved);
  assert.deepEqual(saying, ['crosses: arrow A → B over the legend of k']);
  assert.deepEqual([legendOf({ positions }).x, legendOf({ positions }).y], [20, 150]);
  assert.deepEqual(drawn(strada('A --> B'), positions, moving(['B', 24, 300])).saying, ['crosses: arrow A → B over the legend of k']);
  const beside = positions.map((line) => (line.kind === 'legend' ? { ...line, x: 400 } : line));
  assert.deepEqual(drawn(strada('A --> B'), beside).saying, []);
  assert.throws(() => drawn(strada('A --> B'), beside, moving(['k', 20, 150])), /fix --move k 20 150, not the check:\n- arrow from "A" to "B" passes over legend "plum: the store"/);
  assert.equal(placeOf(drawn(strada('A --> B'), beside, moving(['k', 500, 150])), 'A').x, 20);
});
