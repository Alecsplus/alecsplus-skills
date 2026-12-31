import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problemInFlowchart, problemInState } from './interpreted-words.mjs';
import { betweenQuotes, problemInMarkdown, problemOfQuoted } from './markdown-words.mjs';
import { assertSaid } from './said-for-tests.mjs';

test('words with the emphasis or the escapes of Markdown are refused where Mermaid reads them so', () => {
  const readers = { 'a state diagram': problemInState, Markdown: problemInMarkdown };
  for (const [sign, ...written] of [
    ['*', '*x*', '**x**', '***x***', 'a **b** c', 'a*b*c', '2*3*4', '*(x)*', 'a *(x)* b', 'src/*.mjs,*.md', '*x**', '**nota*', '2**3*4', '**/*/*.mjs', '*a *b*', '**a**b'],
    ['_', '_x_', '__init__', 'the _x y_', '_a_, b', '$_x_$', 'a._b_.c', '__._'],
  ]) for (const words of written) assertSaid(readers, words, `Mermaid reads "${sign}" around words as Markdown, and does not show it: write the words without it`);
  for (const [words, escaped] of [['a\\.b', '\\.'], ['x \\* y', '\\*'], ['\\\\x', '\\\\']]) {
    assertSaid(readers, words, `Mermaid reads "${escaped}" as Markdown, and shows only "${escaped[1]}": write the words without that "\\"`);
  }
  for (const words of ['*x', 'x*', 'a * b * c', '* x', '*.mjs e *.md', 'a*(x)*b', '***', 'a_b_c', '_x', 'x_', '_a_b', 'a_b_', '_ _ _', '`a*b*`', '`_x_`', 'https://x.y/_a_', 'a\\b', '\\', '[x](y)', '~~x~~']) {
    assertSaid(readers, words);
  }
  for (const words of ['**/*.mjs', 'src/**/*.mjs', 'lancia **/*.test.mjs', '**/*.mjs e **/*.md', '**/b*', '2*3**4', 'test_*.py e spec_*.py', '_a__b', '']) assertSaid(readers, words);
  for (const words of ['**x**', '_x_', 'a\\.b']) assert.equal(problemInFlowchart(words), undefined);
});

test('words between quotes that start with a backtick are refused, and written without any they are read', () => {
  const said = 'Mermaid reads words between quotes that start with "`" as Markdown, and does not show its signs: write them without that "`"';
  for (const words of ['`x`', '`**x**`', '`x', '` x`', '`x` y', '`']) assert.equal(problemOfQuoted(words), said);
  for (const words of ['x `y` z', 'x`', '']) assert.equal(problemOfQuoted(words), undefined);
  assert.deepEqual(['x (y)', 'x "y"', '`f(x)`', 'the `f(x)`', ''].map(betweenQuotes), ['"x (y)"', '"x \'y\'"', '"f(x)"', '"the `f(x)`"', '" "']);
});
