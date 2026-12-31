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

test('the second of two arrows between the same things brought over the legend the first passes over is refused, saying which of the two; the first stays, and so do two that passed there already', () => {
  const legendBeside = legendBetween().map((line) => (line.kind === 'legend' ? { ...line, x: 600 } : line));
  const { x, y, width } = legendBeside.find(({ kind }) => kind === 'legend');
  const over = (which) => ({ from: 'A', to: 'B', ...which, points: [[Math.round(x + width / 2), y + 8]] });
  const bending = (...bends) => ({ moves: [], bends });
  for (const [arrows, [first, second], [saidFirst, saidSecond], refusedAs] of [
    [['A --> B', 'A --> B'], [{ nth: 1 }, { nth: 2 }], ['nth=1', 'nth=2'], 'nth=2'],
    [['A -->|porta| B', 'A -->|vende| B'], [{ label: 'porta' }, { label: 'vende' }], ['labelled "porta"', 'labelled "vende"'], 'labelled "vende"'],
  ]) {
    const text = strada(...arrows);
    const crossesSaid = ({ saying }) => saying.filter((line) => line.startsWith('crosses: arrow'));
    const said = (which) => `crosses: arrow A → B ${which} over the legend of k`;
    // The bends the drawing before kept bring an arrow over the legend with nothing given by this launch, so it is said and stays.
    const savedWith = (...bends) => [...legendBeside, ...bends.map(({ points, nth, ...arrow }) => ({ kind: 'arrow', ...arrow, ...(nth > 1 && { nth }), bends: points }))];
    const firstOver = drawn(text, savedWith(over(first)));
    assert.deepEqual(crossesSaid(firstOver), [said(saidFirst)]);
    assert.throws(() => drawn(text, firstOver.positions, bending(over(second))), (error) => error instanceof Refusal
      && error.message.split('\n').filter((line) => line.startsWith('- ')).join() === `- arrow from "A" to "B" ${refusedAs} passes over legend "plum: the store"`);
    assert.deepEqual(crossesSaid(drawn(text, firstOver.positions, bending(over(first)))), [said(saidFirst)]);
    const bothOver = savedWith(over(first), over(second));
    [undefined, moving(['B', 24, 300])].forEach((given) => assert.deepEqual(crossesSaid(drawn(text, bothOver, given)), [said(saidFirst), said(saidSecond)]));
  }
});

/** A page with the legend `k` between two cards, one below the other, and two arrows alike from the upper to the lower, at `across`. */
const twinsAcross = (across, label) => {
  const page = holo({ says, sources });
  page.legend(100, 70, PLUM, { entry: 'k' });
  page.card(0, 0, 800, 'ticket', { thing: named('A') });
  page.card(0, 110, 800, 'piece', { thing: named('B') });
  page.arrows(across.map((x) => ({ from: [x, 54], to: [x, 110], label, joins: { ...joins, label } })));
  return page;
};

test('of two arrows alike over a legend, the page refuses each whoever draws has not been told of, saying which', () => {
  const over = { kind: 'legend', entry: 'k' };
  const [first, second] = [1, 2].map((nth) => ({ from: 'A', to: 'B', which: { label: undefined, nth }, over }));
  const both = twinsAcross([140, 170]);
  assert.deepEqual(both.crossingsByArrow(), [first, second]);
  assert.throws(() => both.drawingFor('topic.excalidraw', [first]), /not the check:\n- arrow from "A" to "B" nth=2 passes over legend "plum: the store"$/);
  assert.doesNotThrow(() => both.drawingFor('topic.excalidraw', [first, second]));
  assert.doesNotThrow(() => both.drawingFor('topic.excalidraw', [{ from: 'A', to: 'B', over }]));
});

test('of two arrows alike, the one whose label alone stands over a legend is refused saying which', () => {
  // The first arrow, 20 px before the other, leaves the label of the second no room but over the legend.
  const page = twinsAcross([70, 90], 'goes');
  assert.deepEqual(page.crossingsByArrow().filter(({ over }) => over.kind === 'legend').map(({ label }) => label), ['goes']);
  assertRefused(page, /not the check:\n- arrow from "A" to "B" labelled "goes" nth=2 passes over legend "plum: the store"$/);
});
