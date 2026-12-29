// How the signature looks: one tiny gray line written by a computer, so that it is not taken for the drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signatureUnder } from './signature.mjs';

const RIGHT = 300;
const BOTTOM = 100;
// How wide a letter of the widest of those fonts is, for a size of 1 (SF Mono, which ui-monospace is on a Mac).
const WIDEST_LETTER = 0.62;
const WORDS = 'holo · store.holo.md · 7f3a';
const signature = signatureUnder([0, 0, RIGHT, BOTTOM], { textName: 'store.holo.md', drawn: `7f3a${'0'.repeat(60)}` });

test('the signature is one line, the name of the text and its code, ending where the drawing ends, and no circle', () => {
  assert.match(signature.markup, new RegExp(`^<text x="${RIGHT}" [^>]*text-anchor="end"[^>]*>${WORDS}</text>$`));
});

test('the signature is tiny and of one dark gray, in a font of the system whose letters are all as wide', () => {
  assert.match(signature.markup, / font-family='[^']*monospace' font-size="6" fill="#4d4d4d" /);
});

test('the box of the signature is one line of its letters, 8 under the drawing, and holds its words in the widest of those fonts', () => {
  assert.deepEqual([signature.y, signature.height, signature.x + signature.width], [BOTTOM + 8, 7.5, RIGHT]);
  assert.ok(signature.x <= RIGHT - WORDS.length * WIDEST_LETTER * 6);
});
