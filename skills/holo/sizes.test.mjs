import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holo, cardHeight, cardWidth, personParts, claudeParts, legendSize } from './holo.mjs';
import { named } from './things-for-tests.mjs';
import { says, sources, assertRefused, assertNotRefused, SHAPES } from './drawn-by-hand-for-tests.mjs';

test('a multi-line text is measured by its longest line', () => {
  const page = holo({ says, sources });
  const height = page.card(0, 0, 150, 'one row\nin MySQL', { thing: named('A') });
  page.card(0, height, 150, 'two\ndocuments', { thing: named('B') });
  assertNotRefused(page);
  const oneLine = holo({ says, sources });
  oneLine.card(0, 0, 150, 'one row in MySQL', { thing: named('A') });
  assertRefused(oneLine, /card "one row in MySQL"/);
});

test('the height of a card is known before drawing it, with its corner word and size', () => {
  const cases = [['MySQL row', {}], ['one row\nin MySQL', { size: 20 }], ['MySQL row', { color: '#5e2a4b', corner: 'store\nkeeps' }]];
  for (const [content, options] of cases) {
    assert.equal(cardHeight(content, options), holo({ says, sources }).card(0, 0, 300, content, { ...options, thing: named('A') }));
  }
});

test('the width of a card is the narrowest that holds its text and its corner word', () => {
  for (const [content, options] of [['abcdefghij', { size: 20 }], ['MySQL row', { color: '#5e2a4b', corner: 'x'.repeat(30) }]]) {
    const fits = holo({ says, sources });
    fits.card(0, 0, cardWidth(content, options), content, { ...options, thing: named('A') });
    assertNotRefused(fits);
    const tight = holo({ says, sources });
    tight.card(0, 0, cardWidth(content, options) - 1, content, { ...options, thing: named('A') });
    assertRefused(tight, /the card leaves/);
  }
});

test('the parts of a person and of Claude, and the size of a legend, are where and how big the page draws them', () => {
  const page = holo({ says, sources });
  page.person(100, 200, 'the cashier', { thing: named('A') });
  page.claude(400, 200, 'Claude', { thing: named('B') });
  const legendHeight = page.legend(600, 0, [{ color: '#5e2a4b', text: 'plum: the store' }, { color: '#1f4e79', text: 'blue: the shop' }]);
  const drawn = (content) => page.drawingFor('topic.excalidraw').elements.find((element) => element.text === content);
  const at = ([x, y], box) => ({ ...box, x: x + box.x, y: y + box.y });
  const boxOf = ({ x, y, width, height }) => ({ x, y, width, height });
  const [figure, caption] = personParts('the cashier');
  assert.deepEqual(at([100, 200], caption), boxOf(drawn('the cashier')));
  assert.deepEqual(at([100, 200], figure), { x: 96, y: 200, width: 24, height: 46 });
  const [burst, claudeCaption] = claudeParts('Claude');
  assert.deepEqual(at([400, 200], claudeCaption), boxOf(drawn('Claude')));
  assert.deepEqual(at([400, 200], burst), { x: 374, y: 174, width: 52, height: 52 });
  assert.equal(legendSize([{ text: 'plum: the store' }, { text: 'blue: the shop' }]).height, legendHeight);
});

test('a card with a shape is as high and as wide as its shape needs for its words, known before drawing it, and its words fit exactly', () => {
  for (const shape of SHAPES) {
    const options = { shape, size: 20 };
    const height = holo({ says, sources }).card(0, 0, cardWidth('abcdefghij', options), 'abcdefghij', { ...options, thing: named('A') });
    assert.equal(cardHeight('abcdefghij', options), height);
    assert.ok(height > cardHeight('abcdefghij', { size: 20 }) - 1, `${shape} is as high as the plain card`);
    const fits = holo({ says, sources });
    fits.card(0, 0, cardWidth('abcdefghij', options), 'abcdefghij', { ...options, thing: named('A') });
    assertNotRefused(fits);
    const tight = holo({ says, sources });
    tight.card(0, 0, cardWidth('abcdefghij', options) - 1, 'abcdefghij', { ...options, thing: named('A') });
    assertRefused(tight, /card "abcdefghij": "abcdefghij" is 110 px wide, the card leaves [\d.]+ px/);
  }
});

test('a diamond wider than its words need is drawn as tall as its shape asks at that width, known before drawing it; every other card keeps the height of its words', () => {
  for (const shape of ['plain', ...SHAPES]) {
    const options = { shape };
    const height = holo({ says, sources }).card(0, 0, 400, 'go on?', { ...options, thing: named('A') });
    assert.equal(height, shape === 'diamond' ? 200 : cardHeight('go on?', options), shape);
    assert.equal(cardHeight('go on?', { ...options, width: 400 }), height, shape);
  }
});
