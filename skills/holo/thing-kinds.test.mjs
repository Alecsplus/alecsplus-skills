import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THING_KINDS, complete, kindNamed } from './thing-kinds.mjs';
import { holo } from './holo.mjs';
import { knownMark } from './refusals.mjs';
import { named } from './things-for-tests.mjs';

test('a kind that leaves out any entry of its row stops holo, by the name of the kind and of the entry', () => {
  for (const [kind, row] of Object.entries(THING_KINDS)) {
    for (const entry of Object.keys(row)) {
      const { [entry]: left, ...rest } = row;
      assert.throws(() => complete({ ...THING_KINDS, [kind]: rest }), { message: new RegExp(`^the kind "${kind}" does not say its "${entry}"`) });
    }
  }
});

test('a kind that gives null for an entry stops holo by the same words, but for its class and its parts, which it may not have', () => {
  const { slot } = THING_KINDS;
  for (const entry of Object.keys(slot).filter((each) => !['className', 'parts'].includes(each))) {
    assert.throws(() => complete({ ...THING_KINDS, slot: { ...slot, [entry]: null } }), { message: new RegExp(`^the kind "slot" does not say its "${entry}"`) }, entry);
  }
  assert.doesNotThrow(() => complete({ ...THING_KINDS, slot: { ...slot, className: null, parts: null } }));
});

test('two kinds with the same mark stop holo, by their names', () => {
  assert.throws(() => complete({ ...THING_KINDS, tag: { ...THING_KINDS.slot } }), { message: /^the kinds "slot" and "tag" have the same "mark", "slot"/ });
});

test('a mark no kind of thing has stops the page that keeps it, by its name, whether a thing of a text owns it or not', () => {
  const thing = named('a');
  assert.throws(() => knownMark({ kind: 'bagde', thing }), { message: /mark "bagde"/ });
  assert.throws(() => knownMark({ kind: 'bagde' }), { message: /mark "bagde"/ });
  assert.throws(() => knownMark({ kind: 'bar', thing }), { message: /mark "bar"/ }, 'a bar is a mark of the page, and no thing of a text is one');
});

test('the page keeps of a thing of each kind the mark of its row: a refusal calls it by its kind', () => {
  const box = { x: 100, y: 100, width: 200, height: 100 };
  for (const [kind, { draw }] of Object.entries(THING_KINDS)) {
    const page = holo({ says: 'a says b', sources: ['a.md:1'] });
    draw(page, { name: 'a', text: 'a', style: {} }, box, named('a'));
    page.bar(0, 0, 400, 400, { name: 'b' });
    assert.throws(() => page.drawingFor('a.svg'), { message: new RegExp(`${kind} "a" and bar "b" overlap`) }, kind);
  }
});

test('a mark of a kind that says no thing stops the page, by its mark and what to give it, but for a text and a dot, which may be no thing', () => {
  const box = { x: 100, y: 100, width: 200, height: 100 };
  for (const [kind, { mark, draw }] of Object.entries(THING_KINDS)) {
    const drawNoThing = () => draw(holo({ says: 'a says b', sources: ['a.md:1'] }), { name: 'a', text: 'a', style: {} }, box);
    if (['text', 'start'].includes(kind)) assert.doesNotThrow(drawNoThing, kind);
    else {
      const message = new RegExp(`^the ${mark}( "a")? does not say which thing of the text it is: give it "thing: \\{ name, fence \\}"$`);
      assert.throws(drawNoThing, { name: 'AssertionError', message }, kind);
    }
  }
});

test('a kind with no row stops holo by its name, and one an object is born with is no kind', () => {
  assert.throws(() => kindNamed('tag'), { message: /^holo has no kind of thing "tag"/ });
  assert.throws(() => kindNamed('toString'), { message: /^holo has no kind of thing "toString"/ });
});
