import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANY_CODE, HTML_CODE, problemOfCode, withCodesBlanked } from './character-codes.mjs';

const ANYWHERE = [{ problemIn: () => undefined }];
const adviceFor = (words, places = ANYWHERE, codes = ANY_CODE) => problemOfCode(words, codes, places)?.replace(/^Mermaid reads "(.*?)" as one character, where holo would write its signs: /, '$1 ');
const without = (signs) => [{ problemIn: (words) => (signs.test(words) ? 'not there' : undefined) }];

test('a code whose character holo knows is refused with the character and the signs, any other with the signs alone', () => {
  for (const code of ['&yuml;', '&nbsp;', '&frac34', '&COPY', '&num;', '&euro;', '&#233;', '&#x1F680;']) {
    assert.equal(adviceFor(`a${code}`), `${code} write the character itself, or, to show the signs, a space after "${/^&#?/.exec(code)[0]}"`);
  }
  for (const code of ['&check;', '&constructor;', '&x22;', '&#0;', '&#10;', '&#x85;', '&#xD800;', '&#1114112;', '&#99999999999999999999;']) {
    assert.equal(adviceFor(`a${code}`), `${code} to show the signs, write a space after "${/^&#?/.exec(code)[0]}"`);
  }
  for (const words of ['a & b', '&', '#35', '& amp;', '']) assert.equal(adviceFor(words), undefined);
  assert.equal(adviceFor('a #35;', ANYWHERE, HTML_CODE), undefined);
});

test('of the character and the signs, a refusal says only what is read where the code stood, and with neither the words without it', () => {
  assert.equal(adviceFor('x &amp; y', without(/&(?! )/)), '&amp; write the character itself, or, to show the signs, a space after "&"');
  assert.equal(adviceFor('x &num; y', without(/#/)), '&num; to show the signs, write a space after "&"');
  assert.equal(adviceFor('x &num; y', without(/;/)), '&num; write the character itself, or, to show the signs, a space after "&" and no ";"');
  assert.equal(adviceFor('x &#35; y', without(/#/)), '&#35; write the words without it');
  assert.equal(adviceFor('&nbsp;'), '&nbsp; to show the signs, write a space after "&"');
});

test('a character that would start another code, or the same code more than once, is judged as the words would be', () => {
  assert.equal(adviceFor('&amp;lt;'), '&amp; to show the signs, write a space after "&"');
  assert.equal(adviceFor('&ast;x&ast;', without(/\*.*\*/)), '&ast; to show the signs, write a space after "&"');
  assert.equal(adviceFor('&ast;x&num;', without(/#/)), '&ast; write the character itself, or, to show the signs, a space after "&"');
});

test('words that can be placed in another way are said to be put so, where only there what is written is read', () => {
  const places = [...without(/[#&]/), { problemIn: () => undefined, isInQuotes: true, said: ', between two lines' }];
  assert.equal(adviceFor('x &num;', places), '&num; write the character itself, between two lines, or, to show the signs, a space after "&", between two lines');
  assert.equal(adviceFor('x &quot;', places), '&quot; write the character itself, or, to show the signs, a space after "&", between two lines');
});

test('the codes of some words are blanked one sign for one sign', () => {
  assert.equal(withCodesBlanked('a &lt; b #35;', ANY_CODE), 'a éééé b éééé');
  assert.equal(withCodesBlanked('a &lt; b #35;', HTML_CODE), 'a éééé b #35;');
});
