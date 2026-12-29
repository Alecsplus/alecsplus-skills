// How the signature and the stamp look: written by a computer, small and gray, so that they are not taken for the drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signatureUnder } from './signature.mjs';

const RIGHT = 300;
// How wide a letter of the widest of those fonts is, for a size of 1 (SF Mono, which ui-monospace is on a Mac).
const WIDEST_LETTER = 0.62;
const signature = signatureUnder([0, 0, RIGHT, 100], { textName: 'store.holo.md', drawn: `7f3a${'0'.repeat(60)}` });
const numberOf = (attribute, tag) => Number(tag.match(new RegExp(` ${attribute}="([^"]*)"`))[1]);
const tagWith = (form) => signature.markup.match(form)[0];

test('the signature and the stamp are of one dark gray, in a font of the system whose letters are all as wide', () => {
  assert.deepEqual(signature.markup.match(/#[0-9a-f]{6}/g), ['#6b6b6b', '#6b6b6b']);
  assert.match(signature.markup, /^<g font-family='ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace' fill="#6b6b6b">/);
  assert.equal(numberOf('font-size', tagWith(/<text [^>]*>holo · store\.holo\.md</)), 10);
  assert.equal(numberOf('font-size', tagWith(/<text [^>]*>7f3a</)), 9);
});

test('the stamp is one clean thin circle that ends where the drawing ends, with room for its code in the widest of those fonts', () => {
  const circle = tagWith(/<circle [^>]*>/);
  const [centre, radius, stroke] = ['cx', 'r', 'stroke-width'].map((attribute) => numberOf(attribute, circle));
  assert.deepEqual([centre + radius, radius, stroke], [RIGHT, 14, 1]);
  assert.doesNotMatch(signature.markup, /<path/);
  const code = tagWith(/<text [^>]*>7f3a</);

  assert.equal(numberOf('x', code), centre);
  assert.ok(Math.hypot('7f3a'.length * WIDEST_LETTER * numberOf('font-size', code) / 2, numberOf('font-size', code) / 2) < radius - stroke);
});

test('the box of the signature holds its words in the widest of those fonts, and no more height than the stamp', () => {
  const words = tagWith(/<text [^>]*>holo · store\.holo\.md</);
  assert.equal(signature.x + signature.width, RIGHT);
  assert.ok(signature.x <= numberOf('x', words) - 'holo · store.holo.md'.length * WIDEST_LETTER * 10);
  assert.deepEqual([signature.y > 100, signature.height], [true, 28]);
});
