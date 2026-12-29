import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overlaps } from './strokes.mjs';
import { holo, personParts, claudeParts } from './holo.mjs';
import { named } from './things-for-tests.mjs';
import { says, sources, assertRefused, assertNotRefused } from './drawn-by-hand-for-tests.mjs';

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
