// How the signature looks: one tiny gray line in plain straight letters, not by hand, so that it is not taken for the drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signatureUnder } from './signature.mjs';

const RIGHT = 300;
const BOTTOM = 100;
const WORDS = 'holo · store.holo.md · 7f3a';
const signed = (textName) => signatureUnder([0, 0, RIGHT, BOTTOM], { textName, drawn: `7f3a${'0'.repeat(60)}` });
const signature = signed('store.holo.md');

test('the signature is one line, the name of the text and its code, ending where the drawing ends, and no circle', () => {
  assert.match(signature.markup, new RegExp(`^<text x="${RIGHT}" [^>]*text-anchor="end"[^>]*>${WORDS}</text>$`));
});

test('the signature is tiny and of one dark gray, in a plain sans-serif of the system', () => {
  assert.ok(signature.markup.includes(` font-family='Helvetica, Arial, "Liberation Sans", sans-serif' font-size="6" fill="#4d4d4d" `), signature.markup);
});

test('the box of the signature is one line of its letters, 8 under the drawing, and ends where the drawing ends', () => {
  assert.deepEqual([signature.y, signature.height, signature.x + signature.width], [BOTTOM + 8, 7.5, RIGHT]);
});

// Measured at size 6 in Helvetica, Arial and Liberation Sans, the widest of the three: a name all in capitals, the widest a name is usually written.
test('the box of the signature holds its words in each of its fonts, a name in capitals too', () => {
  assert.ok(signed('WAREHOUSE-MANAGEMENT.holo.md').width >= 140.2);
});
