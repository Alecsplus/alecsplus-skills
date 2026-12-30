import { test } from 'node:test';
import assert from 'node:assert/strict';
import { betweenQuotes, problemInFlowchart, problemInMarkdown, problemInSequence, problemInState, problemOfQuoted } from './interpreted-words.mjs';

const EVERYWHERE = { 'a flowchart': problemInFlowchart, 'a state diagram': problemInState };

/** That every reader of `readers` says `said` of `words`; with no `said`, that it reads them. */
function assertSaid(readers, words, said) {
  for (const [where, problemIn] of Object.entries(readers)) assert.equal(problemIn(words), said, `${words}, in ${where}`);
}

test('the code of a character is refused, with "#" or "&", and with no ";" where HTML reads it so', () => {
  const said = (code, orSpace = '') => `Mermaid reads "${code}" as one character, where holo would write its signs: write the character itself${orSpace}`;
  for (const code of ['#35;', '#amp;', '&amp;', '&lt;', '&nbsp;', '&eacute;', '&#8364;', '&#x20AC;']) assertSaid(EVERYWHERE, `x ${code} y`, said(code));
  for (const [words, code] of [['x &lt y', '&lt'], ['&amp', '&amp'], ['?a=1&copy=2', '&copy'], ['a&region', '&reg'], ['&#35', '&#35'], ['&#x41 x', '&#x41']]) {
    assertSaid(EVERYWHERE, words, said(code, ', or a space after "&"'));
  }
  for (const code of ['#quot;', '#34;', '&quot;', '&#34;', '&quot']) {
    assertSaid(EVERYWHERE, `dice ${code}ciao`, `Mermaid reads "${code}" as one character, where holo would write its signs: write ' or “ ”, since a label cannot hold the quote itself`);
  }
  for (const words of ['a & b', 'a&b', 'R&D', '&', '&&', 'x &', 'x & lt', '& reg', '&Region', '2>&1; x', '&;', '&#', '&#;', '# 35; y', '#35', 'a;b']) assertSaid(EVERYWHERE, words);
});

test('a "<" that Mermaid takes for the start of a tag is refused, and one it shows is read', () => {
  for (const [words, opening] of [['<b', '<b'], ['a <b c', '<b'], ['a<b', '<b'], ['x </b', '</b'], ['</ b', '</ b'], ['<!-- x -->', '<!--'], ['<?x', '<?x'], ['<!', '<!'], ['</>', '</>']]) {
    assertSaid(EVERYWHERE, words, `Mermaid reads "${opening}" as the start of a tag, and does not show it: write a space after "<"`);
  }
  for (const words of ['a < b', '<', 'a <', '<3', 'a <- b', '<=', '<>', '< /b', 'x </', '<é', '<_x', 'a > b', 'a>b', '->']) assertSaid(EVERYWHERE, words);
});

test('a whole tag is refused, with what each block reads of tags', () => {
  for (const tag of ['<b>', '</b>', '<a href=x>', '<small>']) {
    assert.equal(problemInFlowchart(`x ${tag} y`), 'a label holds words, <br> and a final <small> corner word; no other tag');
  }
  for (const tag of ['<b>', '<br>', '<br/>']) {
    assert.equal(problemInState(`x${tag}y`), `holo reads no tag in a state diagram, as Mermaid does with "${tag}": write the words without it`);
  }
});

test('an icon and a formula are refused, and what only looks like one is read', () => {
  for (const icon of ['fa:fa-car', 'fab:fa-git-alt']) {
    assertSaid(EVERYWHERE, `${icon} the car`, `Mermaid draws "${icon}" as an icon, which holo does not have: write the words without it`);
  }
  const formulaSaid = (formula) => `Mermaid draws "${formula}" as a formula, where holo would write its signs: write it without "$$"`;
  for (const formula of ['$$x^2$$', '$$ b $$']) assertSaid({ ...EVERYWHERE, 'a sequence': problemInSequence }, `a ${formula} c`, formulaSaid(formula));
  for (const words of ['fa:x', 'fa-car', 'fa:fa-', '$x$', '$$', '$$x$']) assertSaid({ ...EVERYWHERE, 'a sequence': problemInSequence }, words);
});

test('a line break written "\\n" is refused in a flowchart, and read in a state diagram, which shows its signs', () => {
  for (const words of ['one\\ntwo', 'C:\\new']) {
    assert.equal(problemInFlowchart(words), 'Mermaid breaks the line at "\\n": write <br> for a new line, or the words without it');
    assert.equal(problemInState(words), undefined);
  }
  for (const words of ['x\\y', 'x\\', 'C:\\Users']) assertSaid(EVERYWHERE, words);
});

test('words with the emphasis or the escapes of Markdown are refused where Mermaid reads them so', () => {
  const readers = { 'a state diagram': problemInState, Markdown: problemInMarkdown };
  for (const [sign, ...written] of [
    ['*', '*x*', '**x**', '***x***', 'a **b** c', 'a*b*c', '2*3*4', '*(x)*', 'a *(x)* b', 'src/*.mjs,*.md', '*x**'],
    ['_', '_x_', '__init__', 'the _x y_', '_a_, b', '$_x_$', 'a._b_.c'],
  ]) for (const words of written) assertSaid(readers, words, `Mermaid reads "${sign}" around words as Markdown, and does not show it: write the words without it`);
  for (const [words, escaped] of [['a\\.b', '\\.'], ['x \\* y', '\\*'], ['\\\\x', '\\\\']]) {
    assertSaid(readers, words, `Mermaid reads "${escaped}" as Markdown, and shows only "${escaped[1]}": write the words without that "\\"`);
  }
  for (const words of ['*x', 'x*', 'a * b * c', '* x', '*.mjs e *.md', 'a*(x)*b', '***', 'a_b_c', '_x', 'x_', '_a_b', 'a_b_', '_ _ _', '`a*b*`', '`_x_`', 'https://x.y/_a_', 'a\\b', '\\', '[x](y)', '~~x~~']) {
    assertSaid(readers, words);
  }
  for (const words of ['**x**', '_x_', 'a\\.b']) assert.equal(problemInFlowchart(words), undefined);
});

test('words between quotes that start with a backtick are refused, and written without any they are read', () => {
  const said = 'Mermaid reads words between quotes that start with "`" as Markdown, and does not show its signs: write them without that "`"';
  for (const words of ['`x`', '`**x**`', '`x', '` x`', '`x` y', '`']) assert.equal(problemOfQuoted(words), said);
  for (const words of ['x `y` z', 'x`', '']) assert.equal(problemOfQuoted(words), undefined);
  assert.deepEqual(['x (y)', 'x "y"', '`f(x)`', 'the `f(x)`'].map(betweenQuotes), ['"x (y)"', '"x \'y\'"', '"f(x)"', '"the `f(x)`"']);
});
