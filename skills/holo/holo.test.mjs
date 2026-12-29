import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnLine } from './drawn-line.mjs';
import { strokesOf, crosses, overlaps, passingOver } from './strokes.mjs';
import { holo, cardHeight, cardWidth, fenceLabelBox, personParts, claudeParts, legendSize } from './holo.mjs';
import { FILLED_KINDS, THING_KINDS } from './thing-kinds.mjs';
import { named } from './things-for-tests.mjs';

const says = 'the Patatine are one row in MySQL';
const sources = ['db/schema.sql:42'];

function assertRefused(page, expected) {
  assert.throws(() => page.drawingFor('topic.excalidraw'), expected);
}

function assertNotRefused(page) {
  assert.doesNotThrow(() => page.drawingFor('topic.excalidraw'));
}

// An arrow says what it joins: in a test about something else, A and B.
const joins = { from: 'A', to: 'B' };

test('without the sentence and its sources the page is refused, and the refusal says both are missing', () => {
  assertRefused(holo(), /no sentence[\s\S]*no sources/);
});

test('a refusal says to fix the text the drawing is drawn from, with the name the page is given for it', () => {
  assertRefused(holo({ says }), /holo did not save topic\.excalidraw; fix the text, not the check/);
  assertRefused(holo({ says, writtenIn: 'the text topic.holo.md' }), /fix the text topic\.holo\.md, not the check:\n- no sources/);
});

test('a refusal says where each problem is fixed: what is said where it is written, where things stand where they are placed, words in a card in both', () => {
  const page = holo({ sources, writtenIn: 'the text topic.holo.md' });
  page.card(0, 0, 120, 'one row in MySQL', { thing: named('A', null, '--move A 0 0') });
  page.card(100, 20, 300, 'Mongo document', { thing: named('B', null, '--move B 100 20') });
  assertRefused(page, new RegExp([
    '; fix the text topic\\.holo\\.md, not the check:',
    '- no sentence: [^\\n]*',
    'fix the text topic\\.holo\\.md or --move A 0 0, not the check:',
    '- card "one row in MySQL": [^\\n]*',
    'fix --move A 0 0 or --move B 100 20, not the check:',
    '- cards "one row in MySQL" and "Mongo document" overlap$',
  ].join('\\n')));
});

test('a sentence with no sources, or with a source of spaces, is refused for its sources only', () => {
  const onlySources = (error) => /no sources/.test(error.message) && !/no sentence/.test(error.message);
  assertRefused(holo({ says, sources: [] }), onlySources);
  assertRefused(holo({ says, sources: ['   '] }), onlySources);
});

test('a text wider than its card is refused, naming the card', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 120, 'one row in MySQL', { thing: named('A') });
  assertRefused(page, /card "one row in MySQL": "one row in MySQL" is \d+ px wide, the card leaves 88 px/);
});

test('a text exactly as wide as the room its card leaves is not refused; one pixel less room is refused', () => {
  const fits = holo({ says, sources });
  fits.card(0, 0, 142, 'abcdefghij', { size: 20, thing: named('A') });
  assertNotRefused(fits);
  const tight = holo({ says, sources });
  tight.card(0, 0, 141, 'abcdefghij', { size: 20, thing: named('A') });
  assertRefused(tight, /the card leaves 109 px/);
});

test('the name of a fence that goes past its right border is refused, naming the fence, as a text wider than its card is; one that reaches it is not refused', () => {
  const { x, width } = fenceLabelBox('the store keeps');
  const room = Math.ceil(width);
  const fits = holo({ says, sources });
  fits.fence(0, 0, x + room, 100, 'the store keeps', { thing: named('F') });
  assertNotRefused(fits);
  const tight = holo({ says, sources });
  tight.fence(0, 0, x + room - 2, 100, 'the store keeps', { thing: named('F') });
  assertRefused(tight, new RegExp(`fence "the store keeps": "the store keeps" is ${Math.round(width)} px wide, the fence leaves ${room - 2} px`));
});

test('what stands over another block of the page is a clash of the two, with the boxes of each by its title: a card in a fence, an arrow or its label over a title; what a block has over its own is none', () => {
  const page = holo({ says, sources });
  page.blockTitle(0, 0, 'one');
  page.fence(0, 0, 400, 300, 'shop', { thing: named('F') });
  page.card(600, 0, 100, 'from', { height: 40, thing: named('P') });
  page.card(600, 400, 100, 'to', { height: 40, thing: named('Q') });
  page.card(610, 10, 50, 'x', { height: 10, thing: named('X') });
  page.arrows([{ from: [650, 40], to: [650, 400], joins: { from: 'P', to: 'Q' } }]);
  page.blockTitle(630, 240, 'two');
  page.card(100, 100, 80, 'in', { height: 40, thing: named('C') });
  const clashes = page.clashes([]);
  assert.deepEqual(clashes.map(({ problem }) => problem), ['arrow from "P" to "Q" passes over title "two"', '"C" stands inside fence "F", where the text does not put it']);
  const [ofArrow, ofFence] = clashes.map(({ taken }) => Object.fromEntries(taken));
  assert.deepEqual([Math.min(...ofArrow.one.map(({ y }) => y)), ofArrow.two.length], [0, 1]);
  assert.ok(ofArrow.one.some(({ x, y, width }) => x > 640 && y > 100 && y < 300 && width === 0), 'the points the arrow passes');
  assert.deepEqual(ofFence, { one: [{ x: 0, y: 0, width: 400, height: 300 }], two: [{ x: 100, y: 100, width: 80, height: 40 }] });
});

test('a clash takes the box of the label of an arrow, which can stand over a title its line does not touch', () => {
  const page = holo({ says, sources });
  page.blockTitle(0, 0, 'one');
  page.arrows([{ from: [0, 0], to: [0, 400], label: 'a long way across', joins: { from: 'P', to: 'Q', label: 'a long way across' } }]);
  const [label] = page.arrowLabels();
  page.blockTitle(label.x + label.width - 5, label.y + label.height + 20, 'two');
  const [{ taken }] = page.clashes([]);
  assert.deepEqual(taken.get('one').at(-1), label);
});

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

test('a corner word gets the room it is drawn in, up to 12 px from the right edge', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'Patatine', { color: '#5e2a4b', corner: 'x'.repeat(24), thing: named('A') });
  assertNotRefused(page);
});

test('the corner word of a card is the light tint of its colour, the default one when none is chosen', () => {
  const cornerColorOf = (options) => {
    const page = holo({ says, sources });
    page.card(0, 0, 200, 'Patatine', { corner: 'store', ...options, thing: named('A') });
    return page.drawingFor('topic.excalidraw').elements.find((element) => element.text === 'store').strokeColor;
  };
  assert.equal(cornerColorOf({}), '#aaadb3');
  assert.equal(cornerColorOf({ color: '#5e2a4b' }), '#bfaab7');
});

test('a card, a fence and a legend entry given no colour take the default one of holo', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'Patatine', { thing: named('A') });
  page.fence(0, 100, 300, 200, 'the store keeps', { thing: named('F') });
  page.legend(400, 0, [{ text: 'slate: the store' }]);
  const rectangles = page.drawingFor('topic.excalidraw').elements.filter(({ type }) => type === 'rectangle');
  const coloursOf = ({ strokeColor, backgroundColor }) => [strokeColor, backgroundColor];
  assert.deepEqual(rectangles.map(coloursOf), [
    ['#2b3340', '#2b3340'], ['transparent', '#1f4e8c'], ['#1f4e8c', 'transparent'], ['#2b3340', '#2b3340'],
  ]);
});

test('two cards overlapping are refused, naming both; cards touching at an edge are not refused', () => {
  const overlapping = holo({ says, sources });
  overlapping.card(0, 0, 300, 'MySQL row', { thing: named('A') });
  overlapping.card(100, 20, 300, 'Mongo document', { thing: named('B') });
  assertRefused(overlapping, /cards "MySQL row" and "Mongo document" overlap/);
  const touching = holo({ says, sources });
  const height = touching.card(0, 0, 200, 'MySQL row', { thing: named('A') });
  touching.card(0, height, 200, 'Mongo document', { thing: named('B') });
  touching.card(200, 0, 200, 'store init', { thing: named('C') });
  assertNotRefused(touching);
});

test('a card crossing a fence border is refused, naming the card and the fence', () => {
  const page = holo({ says, sources });
  page.fence(0, 0, 300, 200, 'the store keeps', { thing: named('F') });
  page.card(200, 50, 300, 'two prices', { thing: named('A') });
  assertRefused(page, /card "two prices" crosses the border of fence "the store keeps"/);
});

test('a segment is drawn as a filled rectangle of the width, height, colour and opacity given, and nothing written on it', () => {
  const page = holo({ says, sources });
  page.segment(10, 20, 42, 14, { color: '#d8d8d8', opacity: 45, thing: named('done') });
  const { elements } = page.drawingFor('topic.excalidraw');
  assert.deepEqual(elements.map(({ type, x, y, width, height, backgroundColor, opacity }) => [type, x, y, width, height, backgroundColor, opacity]), [['rectangle', 10, 20, 42, 14, '#d8d8d8', 45]]);
});

test('segments in a row that touch are not refused, whatever the decimals of their places add up to; one over another is refused by their names in the text', () => {
  const inARow = (gap) => {
    const page = holo({ says, sources });
    page.segment(32.1, 20, 46.7, 14, { thing: named('done') }); // 32.1 + 46.7 is 78.80000000000001
    page.segment(78.8 + gap, 20, 31.2, 14, { thing: named('todo') });
    return page;
  };
  assertNotRefused(inARow(0));
  assertNotRefused(inARow(4));
  assertRefused(inARow(-1), /- segments "done" and "todo" overlap/);
});

test('a segment with no width or no height, which nobody would see, is refused by its name, and by where its size is given', () => {
  for (const [width, height] of [[0, 14], [42, 0], [-42, 14]]) {
    const page = holo({ says, sources });
    page.segment(0, 0, width, height, { thing: named('done', null, `--move done 0 0 ${width} ${height}`) });
    assertRefused(page, new RegExp(`fix --move done 0 0 ${width} ${height}, not the check:\\n- segment "done" is ${width} by ${height} px: nothing of it is seen`));
  }
});

test('a segment half in a fence is refused as a card is', () => {
  const page = holo({ says, sources });
  page.fence(0, 0, 400, 200, 'the store keeps', { thing: named('F') });
  page.segment(380, 100, 40, 14, { thing: named('done') });
  assertRefused(page, /segment "done" crosses the border of fence "the store keeps"/);
});

// A thing of a kind, drawn from (200, 100) as a drawing of a text draws it, in the fence `fence` its text puts it in, placed there by
// a --move: whatever the kind, y = 120 runs through it.
const drawThing = (page, kind, fence) => THING_KINDS[kind].draw(page, { name: 'ok', text: 'ok', style: {} }, { x: 200, y: 100, width: 60, height: 40 },
  named('ok', fence, '--move ok 200 100'));

for (const kind of FILLED_KINDS) {
  test(`a thing of the kind "${kind}" half in a fence is refused by its name, the fence and its --move; wholly inside it or outside it is not refused`, () => {
    const withFenceFrom = (top, inFence) => {
      const page = holo({ says, sources });
      page.fence(0, top, 400, 400, 'the store keeps', { thing: named('store') });
      drawThing(page, kind, inFence);
      return page;
    };
    // The fence starts at half the thing, so the caption of a person or of Claude, above there, stays wholly outside it.
    assertRefused(withFenceFrom(120), new RegExp(`^Error: holo did not save \\S+; fix --move ok 200 100, not the check:\\n- ${kind} "ok" crosses the border of fence "the store keeps"$`));
    assertNotRefused(withFenceFrom(0, 'store'));
    assertNotRefused(withFenceFrom(400));
  });
}

test('a person or Claude with only its caption half in a fence, its figure outside it, is refused', () => {
  const caption = 'the one who keeps the store';
  // The caption of a person is on its right, that of Claude on its left: the figure stands on the other side of a border of the fence.
  for (const [kind, x] of [['person', -60], ['claude', 450]]) {
    const page = holo({ says, sources });
    page.fence(0, 0, 400, 300, 'the store keeps', { thing: named('F') });
    page[kind](x, 100, caption, { thing: named('owner') });
    assertRefused(page, new RegExp(`- ${kind} "${caption}" crosses the border of fence "the store keeps"`));
  }
});

test('a text and a dot that no thing owns, as the title of a timeline and the point of a moment, are not refused across the border of a fence', () => {
  const page = holo({ says, sources });
  page.fence(0, 0, 400, 300, 'the store keeps', { thing: named('F') });
  page.text(380, 100, 'a title');
  page.dot(400, 200, { name: 'a moment' });
  assertNotRefused(page);
});

test('between things, the point of a moment no thing owns takes its place and a word no thing owns does not', () => {
  const overDot = holo({ says, sources });
  overDot.dot(100, 20, { name: 'a moment' });
  overDot.card(0, 0, 200, 'one row', { thing: named('A') });
  assertRefused(overDot, /dot "a moment" and card "one row" overlap/);
  const overWord = holo({ says, sources });
  overWord.card(0, 0, 200, 'one row', { thing: named('A') });
  overWord.text(20, 20, 'a title');
  assertNotRefused(overWord);
});

test('a card on the inner or on the outer edge of a fence is not refused', () => {
  const page = holo({ says, sources });
  page.fence(0, 0, 400, 200, 'the store keeps', { thing: named('F') });
  page.card(200, 50, 200, 'inside', { thing: named('A', 'F') });
  page.card(400, 50, 200, 'outside', { thing: named('B') });
  assertNotRefused(page);
});

test('a thing of a text outside the fence the text puts it in, or inside one the text does not, is refused with both names', () => {
  const page = holo({ says, sources });
  page.fence(0, 0, 400, 300, 'the store keeps', { thing: named('store') });
  page.fence(20, 40, 360, 240, 'the kitchen', { thing: named('kitchen', 'store') });
  page.fence(500, 0, 400, 300, 'the hall', { thing: named('hall') });
  page.card(40, 80, 200, 'MySQL row', { thing: named('row', 'kitchen') });
  page.slot(520, 40, 200, 80, 'to do', { thing: named('todo', 'store') });
  page.person(560, 200, 'the cashier', { thing: named('cashier') });
  page.claude(200, 450, 'Claude', { thing: named('claude') });
  page.text(40, 230, 'two prices', { thing: named('prices') });
  assertRefused(page, (error) => {
    const problems = error.message.split('\n').slice(1);
    assert.deepEqual(problems, [
      '- "todo" is in fence "store" in the text, and stands outside it',
      '- "todo" stands inside fence "hall", where the text does not put it',
      '- "cashier" stands inside fence "hall", where the text does not put it',
      '- "prices" stands inside fence "store", where the text does not put it',
      '- "prices" stands inside fence "kitchen", where the text does not put it',
    ]);
    return true;
  });
});

test('an arrow whose end lands on no element is refused, naming the arrow and the end', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 300, 'MySQL row', { thing: named('A') });
  page.arrows([{ from: [300, 30], to: [600, 30], label: 'becomes', joins: { ...joins, label: 'becomes' } }]);
  assertRefused(page, /arrow from "A" to "B" labelled "becomes": its end \(600, 30\) lands on no element/);
});

test('an arrow that ends on a legend sample is refused', () => {
  const page = holo({ says, sources });
  page.card(300, 0, 200, 'MySQL row', { thing: named('A') });
  page.legend(0, 0, [{ color: '#5e2a4b', text: 'plum: the store' }]);
  page.arrows([{ from: [300, 20], to: [30, 10], joins }]);
  assertRefused(page, /its end \(30, 10\) lands on no element/);
});

test('an arrow end 12 px from an element lands on it; 13 px does not', () => {
  const near = holo({ says, sources });
  near.card(0, 0, 300, 'MySQL row', { thing: named('A') });
  near.arrows([{ from: [150, 30], to: [312, 30], joins }]);
  assertNotRefused(near);
  const far = holo({ says, sources });
  far.card(0, 0, 300, 'MySQL row', { thing: named('A') });
  far.arrows([{ from: [150, 30], to: [313, 30], joins }]);
  assertRefused(far, /its end \(313, 30\) lands on no element/);
});

// An arrow between two cards one above the other, 300 px apart, as the drawing of a text makes it: with the things it joins.
function arrowBetweenAAndB(page, { label, bends, placed, ...drawnAs } = {}) {
  page.card(0, 0, 200, 'one row', { thing: named('A') });
  page.card(0, 300, 200, 'one document', { thing: named('B') });
  page.arrows([{ from: [100, 54], to: [100, 300], label, bends, joins: { from: 'A', to: 'B', label, placed }, ...drawnAs }]);
}

// The elements of the drawing of an arrow between two cards, one above the other, with the `options` the page takes for it.
function elementsOfArrow(options = {}) {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, options);
  return page.drawingFor('topic.excalidraw').elements;
}

test('an arrow with no option is drawn as it always was: solid, 2 px, a head at its end and none at its start', () => {
  const arrow = elementsOfArrow().find(({ type }) => type === 'arrow');
  assert.deepEqual([arrow.strokeStyle, arrow.strokeWidth, arrow.startArrowhead, arrow.endArrowhead], ['solid', 2, null, 'arrow']);
});

test('an arrow takes its stroke (dotted, thick) and what stands at each end (nothing, a head) as the page is told', () => {
  const drawnAs = (options) => {
    const arrow = elementsOfArrow(options).find(({ type }) => type === 'arrow');
    return [arrow.strokeStyle, arrow.strokeWidth, arrow.startArrowhead, arrow.endArrowhead];
  };
  assert.deepEqual(drawnAs({ stroke: 'dotted' }), ['dotted', 2, null, 'arrow']);
  assert.deepEqual(drawnAs({ stroke: 'thick' }), ['solid', 4, null, 'arrow']);
  assert.deepEqual(drawnAs({ start: null, end: null }), ['solid', 2, null, null]);
  assert.deepEqual(drawnAs({ start: 'arrow', end: 'arrow' }), ['solid', 2, 'arrow', 'arrow']);
});

test('a cross at the end of an arrow is two short lines of the colour of the arrow, crossing where the arrow ends, and no head', () => {
  const elements = elementsOfArrow({ end: 'cross', color: '#cc3333' });
  const arrow = elements.find(({ type }) => type === 'arrow');
  const strokes = elements.filter(({ type }) => type === 'line').map(({ x, y, points, strokeColor }) => (
    { colour: strokeColor, from: [x, y], to: [x + points[1][0], y + points[1][1]] }));
  const end = [arrow.x + arrow.points.at(-1)[0], arrow.y + arrow.points.at(-1)[1]];
  assert.equal(arrow.endArrowhead, null);
  assert.deepEqual(strokes.map(({ colour }) => colour), ['#cc3333', '#cc3333']);
  assert.deepEqual(strokes.map(({ from, to }) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]), [end, end]);
  assert.notDeepEqual(strokes[0].to.map((value, axis) => value - strokes[0].from[axis]), strokes[1].to.map((value, axis) => value - strokes[1].from[axis]));
});

test('an arrow that passes over a thing that is neither its start nor its end is refused, naming the arrow and the thing', () => {
  const things = {
    card: (page, x, y) => page.card(x, y, 100, 'in the way', { thing: named('C') }),
    slot: (page, x, y) => page.slot(x, y, 100, 40, 'in the way', { thing: named('C') }),
    segment: (page, x, y) => page.segment(x, y, 100, 14, { thing: named('C') }),
    person: (page, x, y) => page.person(x + 40, y, 'in the way', { thing: named('C') }),
    claude: (page, x, y) => page.claude(x + 60, y + 60, 'in the way', { thing: named('C') }),
    text: (page, x, y) => page.text(x, y, 'in the way', { thing: named('C') }),
  };
  Object.entries(things).forEach(([kind, put]) => {
    const page = holo({ says, sources });
    arrowBetweenAAndB(page, { label: 'becomes' });
    put(page, 60, 140);
    assertRefused(page, new RegExp(`- arrow from "A" to "B" labelled "becomes" passes over ${kind} "C"`));
  });
});

// A person and Claude, drawn at (200, 100) as the thing "F", and the box of the caption each draws beside its figure.
const FIGURES = {
  person: { put: (page, fence = null) => page.person(200, 100, 'the cashier', { thing: named('F', fence, '--move F 200 100') }), parts: personParts('the cashier'), at: [200, 100] },
  claude: { put: (page, fence = null) => page.claude(200, 100, 'Claude', { thing: named('F', fence, '--move F 200 100') }), parts: claudeParts('Claude'), at: [200, 100] },
};

// Each check of where things stand, with something drawn over the caption `caption` (on the page) of the figure "F" alone,
// and what the check says of it: no check judges a person or Claude by its figure alone.
const OVER_THE_CAPTION_ALONE = {
  'two things overlap': [(page, caption) => page.card(caption.x + 2, caption.y + 2, 40, 'w', { thing: named('C') }), (kind) => `- ${kind} "[^"]+" and card "w" overlap`],
  'a bar over a thing': [(page, caption) => page.bar(caption.x + 2, caption.y + 2, 20, 5, { name: 'b' }), (kind) => `- ${kind} "[^"]+" and bar "b" overlap`],
  'a title over a thing': [(page, caption) => page.blockTitle(caption.x + 2, caption.y + 20, 'T', { placed: '--move B 0 0' }), (kind) => `- title "T" and ${kind} "[^"]+" overlap`],
  'a thing outside its fence': [(page, caption, figure) => page.fence(figure.x - 5, figure.y - 5, figure.width + 10, figure.height + 10, 'around', { thing: named('around') }),
    () => '- "F" is in fence "around" in the text, and stands outside it', 'around'],
  'a thing in a fence the text does not put it in': [(page, caption) => page.fence(caption.x - 5, caption.y - 5, caption.width + 10, caption.height + 10, 'around', { thing: named('around') }),
    () => '- "F" stands inside fence "around", where the text does not put it'],
  'an arrow over a thing': [(page, caption) => {
    const across = caption.x + caption.width / 2;
    page.card(across - 50, caption.y - 300, 100, 'a', { thing: named('A') });
    page.card(across - 50, caption.y + 200, 100, 'b', { thing: named('B') });
    page.arrows([{ from: [across, caption.y - 250], to: [across, caption.y + 200], joins: { from: 'A', to: 'B' } }]);
  }, (kind) => `- arrow from "A" to "B" passes over ${kind} "F"`],
  'a trace over a word': [(page, caption) => page.trace([[caption.x - 10, caption.y + caption.height / 2], [caption.x + caption.width + 10, caption.y + caption.height / 2]], { name: 't' }),
    () => '- trace "t" passes over text "[^"]+"'],
  'a lifeline over a word': [(page, caption) => page.lifeline(caption.x + caption.width / 2, caption.y - 10, caption.y + caption.height + 10, { name: 'l' }),
    () => '- lifeline "l" passes over text "[^"]+"'],
};

test('every check of where things stand judges the caption of a person or of Claude as part of it: over the caption alone is refused', () => {
  Object.entries(FIGURES).forEach(([kind, { put, parts, at: [x, y] }]) => {
    const [figure, caption] = parts.map((box) => ({ ...box, x: x + box.x, y: y + box.y }));
    Object.entries(OVER_THE_CAPTION_ALONE).forEach(([check, [draw, said, fence = null]]) => {
      const page = holo({ says, sources });
      put(page, fence);
      draw(page, caption, figure);
      assert.throws(() => page.drawingFor('topic.excalidraw'), new RegExp(`\\n${said(kind)}(\\n|$)`), `${kind}: ${check}`);
    });
  });
});

test('an arrow may end on the caption of a person or of Claude, and the label of an arrow keeps off it', () => {
  Object.entries(FIGURES).forEach(([kind, { put, parts: [, caption], at: [x, y] }]) => {
    const [left, top, middle] = [x + caption.x, y + caption.y, y + caption.y + caption.height / 2];
    const ending = holo({ says, sources });
    put(ending);
    ending.card(0, 400, 100, 'a', { thing: named('A') });
    ending.arrows([{ from: [50, 400], to: [left + caption.width / 2, middle], joins: { from: 'A', to: 'F' } }]);
    assertNotRefused(ending);
    const labelled = holo({ says, sources });
    put(labelled);
    labelled.card(left - 50, middle - 300, 100, 'a', { thing: named('A') });
    labelled.card(left - 50, middle + 250, 100, 'b', { thing: named('B') });
    labelled.arrows([{ from: [left, middle - 250], to: [left, middle + 250], joins: { from: 'A', to: 'B', label: 'go' }, label: 'go' }]);
    const [label] = labelled.arrowLabels();
    assert.ok(!overlaps(label, { ...caption, x: left, y: top }), `${kind}: the label stands on the caption`);
  });
});

test('the caption of a person or of Claude is part of it: a thing placed over the caption alone is refused as over the figure, once when it covers both', () => {
  Object.entries(FIGURES).forEach(([kind, { put, parts: [figure, caption], at: [x, y] }]) => {
    const over = (box) => {
      const page = holo({ says, sources });
      put(page);
      page.card(x + box.x + 2, y + box.y + 2, 150, 'in the way', { thing: named('C', null, '--move C 0 0') });
      return page;
    };
    assertRefused(over(caption), new RegExp(`fix --move F 200 100 or --move C 0 0, not the check:\\n- (${kind} "[^"]+" and card "in the way"|card "in the way" and ${kind} "[^"]+") overlap$`));
    const both = holo({ says, sources });
    put(both);
    both.card(x + Math.min(figure.x, caption.x), y + Math.min(figure.y, caption.y), 300, 'in the way', { thing: named('C', null, '--move C 0 0') });
    assertRefused(both, /^[^\n]*\n- [^\n]* overlap$/);
  });
});

test('a text put over the caption of a person or of Claude is said a text over a person or Claude, never two of one kind', () => {
  Object.entries(FIGURES).forEach(([kind, { put, parts: [, caption], at: [x, y] }]) => {
    const page = holo({ says, sources });
    put(page);
    page.text(x + caption.x + 2, y + caption.y + 2, 'in the way', { thing: named('N', null, '--move N 0 0') });
    assertRefused(page, new RegExp(`\\n- (${kind} "[^"]+" and text "in the way"|text "in the way" and ${kind} "[^"]+") overlap$`));
  });
});

test('a bar over the figure and the caption of a person or of Claude is said once, as over the person or Claude', () => {
  Object.entries(FIGURES).forEach(([kind, { put, parts: [figure, caption], at: [x, y] }]) => {
    const page = holo({ says, sources });
    put(page);
    page.bar(x + Math.min(figure.x, caption.x), y + Math.min(figure.y, caption.y), 300, 100, { name: 'oct' });
    assertRefused(page, new RegExp(`:\\n- (${kind} "[^"]+" and bar "oct"|bar "oct" and ${kind} "[^"]+") overlap$`));
  });
});

test('an arrow that passes over the caption of a person alone is refused as over the person, and over the figure and the caption together, once', () => {
  const crossing = ([[ax, ay], [bx, by]], [from, to]) => {
    const page = holo({ says, sources });
    page.card(ax, ay, 100, 'a', { thing: named('A') });
    page.card(bx, by, 100, 'b', { thing: named('B') });
    page.person(200, 10, 'the cashier', { thing: named('C') });
    page.arrows([{ from, to, joins: { from: 'A', to: 'B' } }]);
    return page;
  };
  const [, caption] = personParts('the cashier');
  const above = 200 + caption.x + 20;
  assertRefused(crossing([[above - 50, -200], [above - 50, 300]], [[above, -146], [above, 300]]), /- arrow from "A" to "B" passes over person "C"$/);
  assertRefused(crossing([[0, 3], [500, 3]], [[100, 30], [500, 30]]), /^[^\n]*\n- arrow from "A" to "B" passes over person "C"$/);
});

test('an arrow that passes beside the things, or over its own start and end, or over what stands inside a fence it joins, is not refused', () => {
  const beside = holo({ says, sources });
  arrowBetweenAAndB(beside);
  beside.card(260, 140, 100, 'beside', { thing: named('C') });
  assertNotRefused(beside);
  const inside = holo({ says, sources });
  inside.fence(0, 0, 300, 200, 'the store', { thing: named('store') });
  inside.card(40, 60, 200, 'in the store', { thing: named('X', 'store') });
  inside.card(0, 300, 200, 'one document', { thing: named('B') });
  inside.arrows([{ from: [150, 0], to: [100, 300], joins: { from: 'store', to: 'B' } }]);
  assertNotRefused(inside);
});

test('an arrow with bends is refused for a thing any of its stretches passes over', () => {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, { bends: [[400, 70], [400, 250]] });
  page.card(300, 140, 200, 'in the way', { thing: named('C') });
  assertRefused(page, /- arrow from "A" to "B" passes over card "C"/);
  const clear = holo({ says, sources });
  arrowBetweenAAndB(clear, { bends: [[400, 70], [400, 250]] });
  clear.card(0, 140, 200, 'between', { thing: named('C') });
  assertNotRefused(clear);
});

test('the page gives what its arrows pass over, once for two arrows between the same things, and a drawing that has seen it is not refused for it', () => {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, { label: 'becomes' });
  page.arrows([{ from: [110, 54], to: [110, 300], joins: { from: 'A', to: 'B', label: 'is copied to' } }]);
  page.card(40, 140, 140, 'in the way', { thing: named('C') });
  assert.deepEqual(page.crossings(), [{ from: 'A', to: 'B', over: { kind: 'thing', name: 'C' } }, { from: 'A', to: 'B', label: 'becomes', over: { kind: 'thing', name: 'C' } }]);
  assert.ok(page.drawingFor('topic.excalidraw', page.crossings()).elements.length > 0);
});

const labelOn = (page, content) => page.drawingFor('topic.excalidraw').elements.find(({ text }) => text === content);

test('the label of an arrow across the border of a fence is given by the page, by its words and its arrow, and is not refused', () => {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, { label: 'becomes' });
  const { x } = labelOn(page, 'becomes');
  page.fence(x + 10, 100, 400, 160, 'the store keeps', { thing: named('F') });
  assert.deepEqual(page.crossings(), [{ from: 'A', to: 'B', label: 'becomes', over: { kind: 'border', fence: 'F' } }]);
  assertNotRefused(page);
});

test('an arrow of a text that passes over the name of a fence is given by the page, with where that name is written, and is not refused', () => {
  const page = holo({ says, sources });
  page.fence(0, 100, 400, 160, 'the store keeps', { thing: named('F') });
  page.card(500, 100, 100, 'cache', { thing: named('C') });
  page.card(-200, 100, 100, 'log', { thing: named('D') });
  // Through a bend on its straight line, so that it is drawn straight, across the name of the fence.
  page.arrows([{ from: [500, 120], to: [-100, 120], bends: [[200, 120]], joins: { from: 'C', to: 'D' } }]);
  const { x, y, width, height } = labelOn(page, 'the store keeps');
  assert.deepEqual(page.crossings(), [{ from: 'C', to: 'D', over: { kind: 'fence name', fence: 'F', box: { x, y, width, height } } }]);
  assertNotRefused(page);
});

test('an arrow of a text that passes over the label of another is given by the page, by the arrow that label belongs to, and is not refused', () => {
  const page = holo({ says, sources });
  arrowBetweenAAndB(page, { label: 'becomes' });
  page.card(400, 160, 100, 'cache', { thing: named('C') });
  page.card(-150, 160, 100, 'log', { thing: named('D') });
  // Through a bend on its straight line, so that it is drawn straight, across the label beside the arrow from A to B.
  page.arrows([{ from: [400, 177], to: [-50, 177], bends: [[175, 177]], joins: { from: 'C', to: 'D' } }]);
  const { x, y, width, height } = labelOn(page, 'becomes');
  assert.deepEqual(page.crossings(), [{ from: 'C', to: 'D', over: { kind: 'label', from: 'A', to: 'B', label: 'becomes', box: { x, y, width, height } } }]);
  assertNotRefused(page);
});

test('the label of an arrow stands on its other side when its own covers a thing or the label of an arrow drawn before it', () => {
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
  assert.ok(first.x > 100 && second.x + second.width <= 100, JSON.stringify({ first, second }));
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

test('an arrow that does not say what it joins stops the page, as a fault of holo and no refusal', () => {
  const page = holo({ says, sources });
  assert.throws(() => page.arrows([{ from: [100, 54], to: [100, 300] }]), { name: 'AssertionError', message: /joins/ });
});

test('an arrow with bends is one element through all its points, with its label beside the middle of its longest stretch as drawn when that goes down the page', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'MySQL row', { thing: named('A') });
  page.card(0, 300, 200, 'shop document', { thing: named('B') });
  page.arrows([{ from: [200, 30], to: [200, 330], bends: [[300, 30], [300, 330]], label: 'becomes', joins }]);
  const { elements } = page.drawingFor('topic.excalidraw');
  const arrow = elements.find(({ type }) => type === 'arrow');
  assert.deepEqual([arrow.x, arrow.y, arrow.width, arrow.height, arrow.points], [200, 30, 100, 300, [[0, 0], [100, 0], [100, 300], [0, 300]]]);
  assert.deepEqual(arrow.roundness, { type: 2 });
  const label = elements.find(({ text }) => text === 'becomes');
  const [x, y] = drawnLine([[200, 30], [300, 30], [300, 330], [200, 330]])[1 * 16 + 8];
  assert.equal(label.x, x + 14);
  assert.equal(label.y + label.height / 2, y);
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

test('an arrow with no bends is drawn as a light arc, the curved arrow of Excalidraw: it passes beside the middle of the straight line, by a little on a short one, more on a long one (Alessandro, 14 dic 2026)', () => {
  const arcOf = (from, to) => {
    const page = holo({ says, sources });
    [from, to].forEach(([x, y], index) => page.card(x - 50, y - 10, 100, `end ${index}`, { thing: named(['A', 'B'][index]) }));
    page.arrows([{ from, to, joins }]);
    const arrow = page.drawingFor('topic.excalidraw').elements.find(({ type }) => type === 'arrow');
    const [start, middle, end] = arrow.points.map(([x, y]) => [arrow.x + x, arrow.y + y]);
    const aside = Math.hypot(middle[0] - (from[0] + to[0]) / 2, middle[1] - (from[1] + to[1]) / 2);
    const square = (middle[0] - (from[0] + to[0]) / 2) * (to[0] - from[0]) + (middle[1] - (from[1] + to[1]) / 2) * (to[1] - from[1]);
    return { roundness: arrow.roundness, ends: [start, end], count: arrow.points.length, aside, square, box: [arrow.width, arrow.height] };
  };
  const short = arcOf([0, 0], [100, 0]);
  assert.deepEqual([short.roundness, short.ends, short.count, short.square], [{ type: 2 }, [[0, 0], [100, 0]], 3, 0]);
  assert.ok(short.aside > 0 && short.aside <= 5, `aside ${short.aside}`);
  assert.deepEqual(short.box, [100, short.aside]);
  const long = arcOf([0, 0], [0, 900]);
  assert.ok(long.aside > short.aside && long.aside <= 36, `aside ${long.aside}`);
});

test('Claude is the terracotta burst of twelve rays with its caption on the left, the same as drawn line by line', () => {
  const lineByLine = holo({ says, sources });
  for (let ray = 0; ray < 12; ray += 1) {
    const angle = (ray / 12) * 2 * Math.PI, length = 26 - (ray % 2) * 6;
    lineByLine.line([200 + 7 * Math.cos(angle), 300 + 7 * Math.sin(angle)], [200 + length * Math.cos(angle), 300 + length * Math.sin(angle)], { color: '#d97757', width: 5 });
  }
  lineByLine.text(200 - 26 - 8, 300 - 9, 'Claude', { size: 15, color: '#d97757', align: 'right' });
  const page = holo({ says, sources });
  page.claude(200, 300, 'Claude', { thing: named('A') });
  assert.deepEqual(page.drawingFor('topic.excalidraw').elements, lineByLine.drawingFor('topic.excalidraw').elements);
});

test('an arrow end 12 px from the burst of Claude lands on it, from any side; 13 px does not', () => {
  const near = holo({ says, sources });
  near.claude(200, 300, 'Claude', { thing: named('B') });
  near.card(400, 100, 100, 'tu', { thing: named('A') });
  near.arrows([{ from: [450, 140], to: [238, 300], joins }]);
  near.arrows([{ from: [450, 140], to: [200, 262], joins }]);
  assertNotRefused(near);
  const far = holo({ says, sources });
  far.claude(200, 300, 'Claude', { thing: named('B') });
  far.card(400, 100, 100, 'tu', { thing: named('A') });
  far.arrows([{ from: [450, 140], to: [239, 300], joins }]);
  assertRefused(far, /its end \(239, 300\) lands on no element/);
});

test('inside a fence an arrow lands on its border, not on its empty interior', () => {
  const border = holo({ says, sources });
  border.fence(0, 0, 800, 600, 'the store keeps', { thing: named('B') });
  border.card(100, 100, 200, 'MySQL row', { thing: named('A', 'B') });
  border.arrows([{ from: [200, 154], to: [200, 600], joins }]);
  assertNotRefused(border);
  const interior = holo({ says, sources });
  interior.fence(0, 0, 800, 600, 'the store keeps', { thing: named('B') });
  interior.arrows([{ from: [120, 60], to: [500, 400], joins }]);
  assertRefused(interior, /its start \(120, 60\) lands on no element[\s\S]*its end \(500, 400\) lands on no element/);
});

test('an arrow end on the end of a line or of another arrow lands on no element', () => {
  const onLine = holo({ says, sources });
  onLine.card(0, 0, 200, 'MySQL row', { thing: named('A') });
  onLine.line([200, 20], [260, 20]);
  onLine.card(400, 0, 200, 'shop document', { thing: named('B') });
  onLine.arrows([{ from: [260, 20], to: [400, 20], joins }]);
  assertRefused(onLine, /its start \(260, 20\) lands on no element/);
  const onArrow = holo({ says, sources });
  onArrow.card(0, 0, 200, 'MySQL row', { thing: named('A') });
  onArrow.card(400, 180, 200, 'shop document', { thing: named('B') });
  onArrow.arrows([{ from: [100, 54], to: [260, 200], joins }, { from: [260, 200], to: [400, 200], joins }]);
  assertRefused(onArrow, /its end \(260, 200\) lands on no element[\s\S]*its start \(260, 200\) lands on no element/);
});

test('every problem is listed in one refusal', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 300, 'MySQL row', { thing: named('A') });
  page.card(100, 20, 300, 'Mongo document', { thing: named('B') });
  page.arrows([{ from: [300, 30], to: [600, 30], joins }]);
  assertRefused(page, /overlap[\s\S]*arrow from "A" to "B": its end \(600, 30\)/);
});

test('a correct drawing carries its sentence and its sources', () => {
  const page = holo({ says, sources });
  page.fence(0, 0, 400, 200, 'the store keeps', { thing: named('F') });
  page.card(20, 50, 300, 'MySQL row', { thing: named('A', 'F') });
  page.person(500, 40, 'the cashier', { thing: named('B') });
  page.arrows([{ from: [320, 70], to: [500, 60], label: 'reads', joins }]);
  assert.deepEqual(page.drawingFor('topic.excalidraw').holo, { says, sources });
});

const SHAPES = ['diamond', 'cylinder', 'document', 'cloud'];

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

test('a diamond is measured on its slanting sides, not on the box around it: what stands or passes in a corner it leaves empty is not refused, what touches it is refused', () => {
  const pageWith = (draw) => {
    const page = holo({ says, sources });
    page.card(0, 0, 300, 'go on?', { shape: 'diamond', height: 150, thing: named('ask') });
    draw(page);
    return page;
  };
  const cardAt = (x, y) => (page) => page.card(x, y, 60, 'no', { thing: named('no') });
  assertNotRefused(pageWith(cardAt(250, 120)));
  assertRefused(pageWith(cardAt(220, 100)), /cards "go on\?" and "no" overlap/);
  const arrowOver = (from, to) => (page) => {
    page.card(from[0] - 100, from[1] - 20, 100, 'A', { thing: named('A') });
    page.card(to[0], to[1] - 20, 100, 'B', { thing: named('B') });
    page.arrows([{ from, to, joins: { from: 'A', to: 'B' } }]);
  };
  assertNotRefused(pageWith(arrowOver([-20, 25], [100, -40])));
  assertRefused(pageWith(arrowOver([-20, 75], [320, 75])), /arrow from "A" to "B" passes over card "ask"/);
  assertNotRefused(pageWith((page) => {
    page.card(40, 160, 70, 'no', { thing: named('no') });
    page.arrows([{ from: [75, 160], to: [75, 113], joins: { from: 'no', to: 'ask' } }]);
  }));
  assertRefused(pageWith((page) => page.arrows([{ from: [-60, 10], to: [5, 10], joins }])), /its end \(5, 10\) lands on no element/);
});

test('a card with a shape is drawn as one closed line filled with its colour, in the box it has, with its words in the middle', () => {
  for (const shape of SHAPES) {
    const page = holo({ says, sources });
    const width = cardWidth('MySQL row', { shape });
    const height = page.card(100, 50, width, 'MySQL row', { shape, color: '#5e2a4b', thing: named('A') });
    const { elements } = page.drawingFor('topic.excalidraw');
    const body = elements.find(({ type, backgroundColor }) => type === 'line' && backgroundColor === '#5e2a4b');
    assert.equal(body.polygon, true, shape);
    assert.deepEqual([body.x + Math.min(...body.points.map(([across]) => across)), body.y + Math.min(...body.points.map(([, down]) => down)), body.width, body.height].map(Math.round), [100, 50, width, height], shape);
    assert.deepEqual(body.points[0], body.points.at(-1), `${shape} is closed`);
    const words = elements.find(({ type }) => type === 'text');
    assert.equal(words.textAlign, 'center');
    assert.ok(Math.abs(words.x + words.width / 2 - (100 + width / 2)) < 1 && Math.abs(words.y + words.height / 2 - (50 + height / 2)) < height / 4, `${shape}: the words stand in the middle`);
  }
});

test('the cylinder has the front of its rim drawn inside it; the other shapes have no line inside', () => {
  const lines = (shape) => {
    const page = holo({ says, sources });
    page.card(0, 0, cardWidth('db', { shape }), 'db', { shape, thing: named('A') });
    return page.drawingFor('topic.excalidraw').elements.filter(({ type }) => type === 'line').length;
  };
  assert.deepEqual(SHAPES.map(lines), [1, 2, 1, 1]);
});

test('a plain card is still the rounded rectangle it was', () => {
  const page = holo({ says, sources });
  page.card(0, 0, 200, 'MySQL row', { color: '#5e2a4b', thing: named('A') });
  assert.deepEqual(page.drawingFor('topic.excalidraw').elements.map(({ type }) => type), ['rectangle', 'text']);
});

test('a bar is a filled rectangle in its colour; one of no height draws nothing and is still a bar of the page', () => {
  const page = holo({ says, sources });
  page.bar(100, 50, 70, 120, { color: '#2b3340', name: 'oct' });
  page.bar(200, 170, 70, 0, { color: '#2b3340', name: 'nov' });
  const rectangles = page.drawingFor('topic.excalidraw').elements.filter(({ type }) => type === 'rectangle');
  assert.deepEqual(rectangles.map(({ x, y, width, height, backgroundColor }) => [x, y, width, height, backgroundColor]), [[100, 50, 70, 120, '#2b3340']]);
  page.bar(150, 100, 70, 70, { color: '#2b3340', name: 'dec' });
  assertRefused(page, /bar "oct" and bar "dec" overlap/);
});

test('a bar over a card, a word or the title of a block is refused, and one beside them is not', () => {
  const beside = holo({ says, sources });
  beside.bar(0, 0, 70, 100, { name: 'oct' });
  beside.card(100, 0, 150, 'one row', { thing: named('A') });
  beside.text(0, 120, 'below');
  assertNotRefused(beside);
  const overCard = holo({ says, sources });
  overCard.bar(0, 0, 70, 100, { name: 'oct' });
  overCard.card(60, 0, 150, 'one row', { thing: named('A') });
  assertRefused(overCard, /bar "oct" and card "one row" overlap/);
  const overWord = holo({ says, sources });
  overWord.bar(0, 0, 70, 100, { name: 'oct' });
  overWord.text(20, 40, '71');
  assertRefused(overWord, /bar "oct" and text "71" overlap/);
  const overTitle = holo({ says, sources });
  overTitle.blockTitle(0, 100, 'the road');
  overTitle.bar(0, 80, 70, 40, { name: 'oct' });
  assertRefused(overTitle, /title "the road" and bar "oct" overlap/);
});

test('a word or a bar that stands outside its room is refused, one that fills it exactly is not', () => {
  const room = { x: 100, y: 0, width: 70, height: 200 };
  const fits = holo({ says, sources });
  fits.bar(100, 100, 70, 100, { name: 'oct', room });
  fits.text(100, 20, 'abcdefghijkl', { size: 10, room: { ...room, width: 66 } });
  assertNotRefused(fits);
  const wide = holo({ says, sources });
  wide.text(100, 20, 'dec 2026 and more', { room });
  assertRefused(wide, /text "dec 2026 and more" stands outside its room/);
  const shifted = holo({ says, sources });
  shifted.bar(101, 100, 70, 100, { name: 'oct', room });
  assertRefused(shifted, /bar "oct" stands outside its room/);
});

test('a trace is one hand-drawn line through all its points, and a word it passes over is refused', () => {
  const page = holo({ says, sources });
  page.trace([[0, 100], [100, 40], [200, 80]], { color: '#f2f2f2', name: 'line' });
  const [drawn] = page.drawingFor('topic.excalidraw').elements;
  assert.deepEqual([drawn.type, drawn.roughness, drawn.strokeColor, drawn.points.map(([x, y]) => [drawn.x + x, drawn.y + y])], ['line', 1, '#f2f2f2', [[0, 100], [100, 40], [200, 80]]]);
  assertNotRefused(page);
  page.text(120, 40, '71');
  assertRefused(page, /trace "line" passes over text "71"/);
});

test('an arrow landing on nothing is refused as before on a page that has bars and traces, which no arrow lands on', () => {
  const page = holo({ says, sources });
  page.bar(0, 0, 70, 100, { name: 'oct' });
  page.trace([[0, 100], [100, 40]], { name: 'line' });
  page.arrows([{ from: [10, 50], to: [300, 300], joins }]);
  assertRefused(page, /arrow from "A" to "B": its start \(10, 50\) lands on no element/);
});

test('an arrow lands on a lifeline anywhere along it, and on nothing beside it or below its end', () => {
  const page = (to) => {
    const sheet = holo({ says, sources });
    sheet.lifeline(100, 50, 400, { name: 'A' });
    sheet.lifeline(300, 50, 400, { name: 'B' });
    sheet.arrows([{ from: [100, 200], to, end: 'triangle', joins }]);
    return sheet;
  };
  assertNotRefused(page([300, 200]));
  assertNotRefused(page([300, 380]));
  assertRefused(page([340, 200]), /its end \(340, 200\) lands on no element/);
  assertRefused(page([300, 430]), /its end \(300, 430\) lands on no element/);
});

test('a lifeline standing under a word is refused with both named, and a word beside it is not refused', () => {
  const under = holo({ says, sources });
  under.lifeline(100, 0, 100, { name: 'A', placed: '--move A 80 0' });
  under.text(80, 40, 'reads');
  assertRefused(under, /fix the text or --move A 80 0, not the check:\n- lifeline "A" passes over text "reads"/);
  const beside = holo({ says, sources });
  beside.lifeline(100, 0, 100, { name: 'A' });
  beside.text(110, 40, 'reads');
  assertNotRefused(beside);
});

test('a lifeline is drawn dashed, and an arrow can have a filled head or an open one', () => {
  const page = holo({ says, sources });
  page.lifeline(100, 50, 400, { name: 'A' });
  page.arrows([{ from: [100, 200], to: [300, 200], end: 'triangle', joins }]);
  page.arrows([{ from: [100, 250], to: [300, 250], end: 'arrow', joins }]);
  page.lifeline(300, 50, 400, { name: 'B' });
  const { elements } = page.drawingFor('topic.excalidraw');
  const [firstLine] = elements.filter(({ type }) => type === 'line');
  assert.deepEqual([firstLine.strokeStyle, firstLine.x, firstLine.y, firstLine.points], ['dashed', 100, 50, [[0, 0], [0, 350]]]);
  assert.deepEqual(elements.filter(({ type }) => type === 'arrow').map(({ endArrowhead }) => endArrowhead), ['triangle', 'arrow']);
});

test('an arrow does not land on a text or a dot no thing owns', () => {
  const page = holo({ says, sources });
  page.text(100, 0, 'a title');
  page.dot(400, 10, { name: 'a moment' });
  page.arrows([{ from: [110, 10], to: [400, 10], joins }]);
  assertRefused(page, /its start \(110, 10\) lands on no element[\s\S]*its end \(400, 10\) lands on no element/);
});

test('a dot is drawn filled and centred where it is put, and an arrow lands on it and on nothing beside it', () => {
  const page = (to) => {
    const sheet = holo({ says, sources });
    sheet.dot(100, 80, { name: 'start', thing: named('A') });
    sheet.dot(300, 80, { name: 'end', thing: named('B') });
    sheet.arrows([{ from: [100, 80], to, end: 'triangle', joins }]);
    return sheet;
  };
  const alone = holo({ says, sources });
  alone.dot(100, 80, { name: 'start' });
  const [dot] = alone.drawingFor('topic.excalidraw').elements.filter(({ type }) => type === 'ellipse');
  assert.deepEqual([dot.x + dot.width / 2, dot.y + dot.height / 2, dot.backgroundColor === dot.strokeColor, dot.backgroundColor !== 'transparent'], [100, 80, true, true]);
  assertNotRefused(page([300, 86]));
  assertRefused(page([300, 200]), /its end \(300, 200\) lands on no element/);
});

test('a bullseye is a filled dot inside a ring, both centred where it is put, and an arrow lands on its ring and on nothing beside it', () => {
  const page = (to) => {
    const sheet = holo({ says, sources });
    sheet.dot(100, 80, { name: 'start', thing: named('A') });
    sheet.bullseye(300, 80, { name: 'end', thing: named('B') });
    sheet.arrows([{ from: [100, 80], to, joins }]);
    return sheet;
  };
  const alone = holo({ says, sources });
  alone.bullseye(100, 80, { name: 'end', thing: named('B') });
  const [ring, dot] = alone.drawingFor('topic.excalidraw').elements.filter(({ type }) => type === 'ellipse');
  const centreOf = ({ x, y, width, height }) => [x + width / 2, y + height / 2];
  assert.deepEqual([...centreOf(ring), ...centreOf(dot)], [100, 80, 100, 80]);
  assert.deepEqual([ring.backgroundColor, ring.width > dot.width, dot.backgroundColor === dot.strokeColor], ['transparent', true, true]);
  assertNotRefused(page([290, 80]));
  assertRefused(page([300, 200]), /its end \(300, 200\) lands on no element/);
});

test('an arrow of a text that passes over the start or the end of the text, drawn as a dot or a bullseye, and does not join it is refused, naming it as the text does; one it joins is not', () => {
  const over = (mark) => {
    const sheet = holo({ says, sources });
    arrowBetweenAAndB(sheet);
    // Where the line drawn by hand from A to B passes: it bows out from the straight one.
    sheet[mark](112, 177, { name: 'S', thing: named('S') });
    return sheet;
  };
  assertRefused(over('dot'), /- arrow from "A" to "B" passes over start "S"/);
  assertRefused(over('bullseye'), /- arrow from "A" to "B" passes over end "S"/);
  const joined = holo({ says, sources });
  joined.dot(100, 20, { name: 'S', thing: named('S') });
  joined.card(0, 300, 200, 'one document', { thing: named('B') });
  joined.arrows([{ from: [100, 20], to: [100, 300], joins: { from: 'S', to: 'B' } }]);
  assertNotRefused(joined);
});
