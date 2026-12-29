import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnLine } from './drawn-line.mjs';
import { strokesOf, crosses, overlaps, passingOver } from './strokes.mjs';
import { holo } from './holo.mjs';
import { named } from './things-for-tests.mjs';
import { says, sources, joins, arrowBetweenAAndB, labelOn } from './drawn-by-hand-for-tests.mjs';

test('the label of an arrow stands on its other side when its own covers a thing, and further along its own when there it covers the label of an arrow drawn before it and that arrow is on the other', () => {
  const overCard = holo({ says, sources });
  overCard.card(0, 0, 200, 'one row', { thing: named('A') });
  overCard.card(0, 300, 200, 'one document', { thing: named('B') });
  overCard.card(120, 150, 100, 'beside', { thing: named('C') });
  overCard.arrows([{ from: [100, 54], to: [100, 300], label: 'becomes', joins }]);
  const moved = labelOn(overCard, 'becomes');
  assert.ok(moved.x + moved.width <= 100, JSON.stringify(moved));
  const overLabel = holo({ says, sources });
  arrowBetweenAAndB(overLabel, { label: 'becomes' });
  overLabel.arrows([{ from: [110, 54], to: [110, 300], label: 'is copied to', joins }]);
  const [first, second] = ['becomes', 'is copied to'].map((content) => labelOn(overLabel, content));
  assert.ok(first.x > 100 && second.x > 110 && !overlaps(first, second), JSON.stringify({ first, second }));
});

test('the label of an arrow stands on its other side when its own covers the start or the end of a text, as the arrows are judged; a dot of no text stays under it', () => {
  // The mark drawn where the label of the arrow would stand on the right.
  const labelBeside = (mark, options) => {
    const page = holo({ says, sources });
    page.card(0, 0, 200, 'one row', { thing: named('A') });
    page.card(0, 300, 200, 'one document', { thing: named('B') });
    page[mark](130, 177, options);
    page.arrows([{ from: [100, 54], to: [100, 300], label: 'becomes', joins }]);
    return labelOn(page, 'becomes');
  };
  for (const mark of ['dot', 'bullseye']) {
    const moved = labelBeside(mark, { name: 'S', thing: named('S') });
    assert.ok(moved.x + moved.width <= 100, JSON.stringify({ mark, moved }));
  }
  assert.ok(labelBeside('dot', { name: 'a moment' }).x > 100);
});

test('the label of an arrow stands on its other side when its own would stand on the name of a fence', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'one row', { thing: named('A') });
  page.card(0, 300, 200, 'one document', { thing: named('B') });
  // Its name written where the label of the arrow would stand on the right, the label wholly inside the fence.
  page.fence(110, 160, 200, 120, 'the store keeps', { thing: named('F') });
  page.arrows([{ from: [100, 54], to: [100, 300], label: 'becomes', joins }]);
  const moved = labelOn(page, 'becomes');
  assert.ok(moved.x + moved.width <= 100, JSON.stringify(moved));
});

test('the label of an arrow with no free place stands across the border of a fence rather than over the name of one or a thing', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'one row', { thing: named('A') });
  page.card(0, 300, 200, 'one document', { thing: named('B') });
  // Every place beside the arrow under a slot, but one on its left, which the name of a fence covers, and the places on its
  // right, which the border of a fence crosses.
  page.slot(-100, 60, 190, 100, 'above', { thing: named('C') });
  page.slot(-100, 210, 190, 85, 'below', { thing: named('D') });
  page.fence(-95, 162, 185, 40, 'the store keeps', { thing: named('F') });
  page.fence(150, 100, 200, 160, 'the other store', { thing: named('G') });
  page.arrows([{ from: [100, 54], to: [100, 300], label: 'becomes', joins }]);
  const moved = labelOn(page, 'becomes');
  assert.ok(moved.x >= 100, JSON.stringify(moved));
});

test('the label of an arrow with no free place and none across only a line stands over the first place, by the middle of its stretch', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'one row', { thing: named('A') });
  page.card(0, 300, 200, 'one document', { thing: named('B') });
  // Every place beside the arrow under a thing or the name of a fence.
  page.slot(114, 60, 120, 235, 'right', { thing: named('C') });
  page.slot(-100, 60, 190, 100, 'above', { thing: named('D') });
  page.slot(-100, 210, 190, 85, 'below', { thing: named('E') });
  page.fence(-95, 162, 185, 40, 'the store keeps', { thing: named('F') });
  page.arrows([{ from: [100, 54], to: [100, 300], label: 'becomes', joins: { ...joins, label: 'becomes' } }]);
  const moved = labelOn(page, 'becomes');
  assert.ok(moved.x >= 100 && moved.y + moved.height / 2 === 177, JSON.stringify(moved));
});

test('the label of an arrow closed in by a card on each side of the middle of its stretch stands further along the stretch, clear of both and of the fifth of the stretch near each end', () => {
  const page = holo({ says, sources });
  const [from, to] = [[100, 54], [100, 700]];
  page.card(0, 0, 200, 'one row', { thing: named('A') });
  page.card(0, 700, 200, 'one document', { thing: named('B') });
  page.card(-100, 340, 180, 'closed', { thing: named('C') });
  page.card(160, 340, 140, 'closed', { thing: named('D') });
  page.arrows([{ from, to, label: 'becomes', joins }]);
  const label = labelOn(page, 'becomes');
  const [alongStretch, middle] = [(label.y + label.height / 2 - from[1]) / (to[1] - from[1]), 0.5];
  assert.ok(alongStretch >= 0.2 && alongStretch <= 0.8 && alongStretch !== middle, JSON.stringify({ alongStretch, label }));
  assert.ok(label.x + label.width <= 100 || label.x >= 100, JSON.stringify(label));
  assert.deepEqual(page.crossings(), []);
});

// An arrow with a long label whose longest stretch is the first, 500 px down the page, its label beside the middle of it, 285 px
// wide or so; `arms` are the other stretches of the same arrow that come back past it, one on the right of the stretch (a U)
// or also one on its left, both as long as the stretch, so that no place along it is free.
const WORDS = 'a long long long long label that stands beside the stretch';
const withArms = (...sides) => {
  const path = { right: [[100, -100], [100, 400], [250, 400], [250, 50]], both: [[-50, 350], [-50, -100], [100, -100], [100, 400], [250, 400], [250, -50]] };
  const [from, ...rest] = path[sides[0]];
  const page = holo({ says, sources });
  // The ends land on a card each.
  [from, rest.at(-1)].forEach(([x, y], index) => page.card(x - 40, y - 20, 80, 'end', { thing: named(['A', 'B'][index]) }));
  page.arrows([{ from, to: rest.pop(), bends: rest, label: WORDS, joins: { from: 'A', to: 'B', label: WORDS } }]);
  return { page, line: drawnLine(path[sides[0]]) };
};

test('the label of an arrow stands on its other side when the other stretch of its own line covers a place', () => {
  const { page, line } = withArms('right');
  assert.deepEqual(page.crossings(), []);
  assert.equal(passingOver(line)(labelOn(page, WORDS)), false);
});

test('the page says a label that all of its places leave under the line of its own arrow', () => {
  const { page } = withArms('both');
  const [crossing] = page.crossings();
  assert.deepEqual([crossing.from, crossing.to, crossing.over.kind, crossing.over.from, crossing.over.to, crossing.over.label], ['A', 'B', 'label', 'A', 'B', WORDS]);
});

test('arrows drawn together keep their labels clear of the lines of each other, also of those drawn after them', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'one row', { thing: named('A') });
  page.card(0, 300, 200, 'one document', { thing: named('B') });
  // The second through a bend on its straight line, so that it is drawn straight, where the label of the first stands first.
  page.arrows([{ from: [100, 54], to: [100, 300], label: 'becomes', joins }, { from: [150, 54], to: [150, 300], bends: [[150, 177]], joins }]);
  const label = labelOn(page, 'becomes');
  assert.ok(label.x + label.width <= 100, JSON.stringify(label));
});

test('the line the page draws for an arrow never passes over its label, whichever way the arrow goes', () => {
  for (const [from, to] of [[[0, 0], [900, 0]], [[0, 0], [300, 0]], [[900, 0], [0, 0]], [[0, 0], [0, 900]], [[0, 900], [0, 0]], [[0, 0], [600, 400]]]) {
    const page = holo({ says, sources });
    [from, to].forEach(([x, y], index) => page.card(x - 50, y - 10, 100, `end ${index}`, { thing: named(['A', 'B'][index]) }));
    page.arrows([{ from, to, label: 'tu: «sposta questa carta»', joins }]);
    const label = page.drawingFor('topic.excalidraw').elements.find(({ text }) => text === 'tu: «sposta questa carta»');
    const over = strokesOf(drawnLine([from, to])).filter((stroke) => crosses(label, stroke));
    assert.deepEqual(over, [], `from ${from} to ${to}`);
  }
});

/** A page with an arrow across it at the height of each of `heights`, drawn straight, the one at `labelled` with a label; how far that label is from each of them. */
function labelAmongArrowsAt(heights, labelled) {
  const page = holo({ says, sources });
  page.card(-200, -100, 200, 'one row', { height: 400, thing: named('A') });
  page.card(600, -100, 200, 'one document', { height: 400, thing: named('B') });
  page.arrows(heights.map((y, index) => ({ from: [0, y], to: [600, y], bends: [[300, y]], label: index === labelled ? 'becomes' : undefined, joins })));
  const { y, height } = labelOn(page, 'becomes');
  return heights.map((line) => Math.max(y - line, line - y - height));
}

test('the label of an arrow beside another stands out of the two, not between them, when it can', () => {
  for (const [heights, labelled] of [[[0, 30], 1], [[0, 40], 1], [[0, 30, 200], 1]]) {
    const away = labelAmongArrowsAt(heights, labelled);
    assert.ok(away.every((far, index) => index === labelled || far >= 2 * away[labelled]), JSON.stringify({ heights, away }));
  }
});

test('the label of an arrow between two others stands on the side where it is nearer its own than the other', () => {
  const [above, own, below] = labelAmongArrowsAt([0, 28, 62], 1);
  assert.ok(own < above && own < below, JSON.stringify({ above, own, below }));
});
