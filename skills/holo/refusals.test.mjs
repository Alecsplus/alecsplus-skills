import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holo, fenceLabelBox } from './holo.mjs';
import { bendSaid, crossingNamed, crossingSaid, sameCrossing } from './refusals.mjs';
import { FILLED_KINDS, THING_KINDS } from './thing-kinds.mjs';
import { named, thingOfAnyKind } from './things-for-tests.mjs';
import { says, sources, assertRefused, assertNotRefused, joins } from './drawn-by-hand-for-tests.mjs';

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
const drawThing = (page, kind, fence) => THING_KINDS[kind].draw(page, thingOfAnyKind('ok'), { x: 200, y: 100, width: 60, height: 40 },
  named('ok', fence, '--move ok 200 100'));

// What else is said of a thing half in a fence the text does not put it in: the name of a figure, under it, stands wholly inside.
const ALSO_SAID = { figure: '\\nfix the text or --move ok 200 100, not the check:\\n- "ok" stands inside fence "store", where the text does not put it' };

for (const kind of FILLED_KINDS) {
  test(`a thing of the kind "${kind}" half in a fence is refused by its name, the fence and its --move; wholly inside it or outside it is not refused`, () => {
    const withFenceFrom = (top, inFence) => {
      const page = holo({ says, sources });
      page.fence(0, top, 400, 400, 'the store keeps', { thing: named('store') });
      drawThing(page, kind, inFence);
      return page;
    };
    // The fence starts at half the thing, so the caption of a person or of Claude, above there, stays wholly outside it.
    assertRefused(withFenceFrom(120), new RegExp(`^Error: holo did not save \\S+; fix --move ok 200 100, not the check:\\n- ${kind} "ok" crosses the border of fence "the store keeps"${ALSO_SAID[kind] ?? ''}$`));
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

test('the command says a label over the border of a fence or over a thing by its words and its arrow', () => {
  assert.equal(crossingSaid({ from: 'runner', to: 'personaggio', label: 'legge', over: { kind: 'border', fence: 'repo' } }), 'crosses: label "legge" of runner → personaggio over the border of repo');
  assert.equal(crossingSaid({ from: 'A', to: 'B', label: 'becomes', over: { kind: 'thing', name: 'C' } }), 'crosses: label "becomes" of A → B over C');
});

test('the command says a line or a label over the name of a fence by the name of its fence', () => {
  const over = { kind: 'fence name', fence: 'reg', box: { x: 14, y: 10, width: 40, height: 20 } };
  assert.equal(crossingSaid({ from: 'sistema', to: 'sist', over }), 'crosses: arrow sistema → sist over the name of reg');
  assert.equal(crossingSaid({ from: 'A', to: 'B', label: 'becomes', over }), 'crosses: label "becomes" of A → B over the name of reg');
});

test('a crossing over each kind of what it can pass over is said by its line, and is the same as itself wherever a label or a name stands, as no other', () => {
  const box = { x: 14, y: 10, width: 40, height: 20 };
  const overs = [
    [{ kind: 'thing', name: 'C' }, 'C'],
    [{ kind: 'border', fence: 'F' }, 'the border of F'],
    [{ kind: 'label', from: 'C', to: 'D', label: 'reads', box }, 'label "reads" of C → D'],
    [{ kind: 'fence name', fence: 'F', box }, 'the name of F'],
  ];
  const crossings = overs.map(([over]) => ({ from: 'A', to: 'B', label: 'becomes', over }));
  assert.deepEqual(crossings.map((crossing) => crossingSaid(crossing)), overs.map(([, said]) => `crosses: label "becomes" of A → B over ${said}`));
  const elsewhere = crossings.map((crossing) => ({ ...crossing, over: { ...crossing.over, ...(crossing.over.box && { box: { ...box, x: 200 } }) } }));
  assert.deepEqual(crossings.map((crossing) => elsewhere.findIndex(sameCrossing(crossing))), [0, 1, 2, 3]);
});

test('what an arrow passes over, of a kind strokes.mjs gives and refusals.mjs does not name, stops the program naming the kind instead of becoming a thing', () => {
  const arrow = { from: 'A', to: 'B' };
  assert.deepEqual(crossingNamed({ arrow, part: 'line', over: { kind: 'card', name: 'C' } }), { from: 'A', to: 'B', over: { kind: 'thing', name: 'C' } });
  assert.deepEqual(crossingNamed({ arrow, part: 'line', over: { kind: 'fence', name: 'F' } }).over, { kind: 'border', fence: 'F' });
  assert.throws(() => crossingNamed({ arrow, part: 'line', over: { kind: 'banner', name: 'C' } }), /"banner"/);
});

test('a refusal writes the --bend of one of the arrows alike with its nth, ready to paste', () => {
  assert.equal(bendSaid({ from: 'Forno', to: 'il banco', label: 'legge', nth: 2 }), 'the bends of the arrow (--bend Forno "il banco" legge nth=2 <x>,<y> ...)');
  assert.equal(bendSaid({ from: 'A', to: 'B', nth: 1 }), 'the bends of the arrow (--bend A B nth=1 <x>,<y> ...)');
});
