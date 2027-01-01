import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problemInFlowchart, problemInState } from './interpreted-words.mjs';
import { betweenQuotes, problemInMarkdown, problemInStateMarkdown, problemOfQuoted, shownInState } from './markdown-words.mjs';
import { assertSaid } from './said-for-tests.mjs';

const IN_STATE = { 'a state diagram': problemInState, 'the Markdown of a state diagram': problemInStateMarkdown };

/** That a state diagram refuses `words` for `why`, saying to write `written`, which it reads, and shows as `shown`. */
function assertWritten(words, why, written, shown = shownInState(words)) {
  assertSaid(IN_STATE, words, `${why}: write ${written}`);
  assertSaid(IN_STATE, written);
  assert.equal(shownInState(written), shown, words);
}

test('in a state diagram a sign that opens Markdown in either Mermaid is refused, with the same words written so that both show them', () => {
  for (const [sign, ...refused] of [
    ['`', ['`npm test` fallisce', '\\`npm test\\` fallisce'], ['a `*` b', 'a \\`\\*\\` b'], ['``', '\\`\\`']],
    ['*', ['src/**/*.mjs', 'src/\\*\\*/\\*.mjs'], ['*x*', '\\*x\\*'], ['2*3*4', '2\\*3\\*4'], ['*.mjs e *.md', '\\*.mjs e \\*.md'], ['a*(x)*b', 'a\\*(x)\\*b'], ['***', '\\*\\*\\*'],
      ['\\*a *b*', '\\*a \\*b\\*'], ['a_b *x*', 'a_b \\*x\\*'], ['~/.claude/**/*.md', '~/.claude/\\*\\*/\\*.md'], ['[x] *a*', '[x] \\*a\\*']],
    ['_', ['__init__', '\\_\\_init\\_\\_'], ['_a_b', '\\_a_b'], ['a._b_.c', 'a.\\_b\\_.c'], ['a_(b_', 'a\\_(b\\_'], ['é_a_', 'é\\_a\\_'], ['\\__a_', '\\_\\_a\\_'], ['a\\__b_', 'a\\_\\_b\\_']],
    ['[', ['[x](y)', '\\[x](y)'], ['![x](y)', '!\\[x](y)']],
    ['-', ['- x', '\\- x'], ['  - x', '  \\- x']],
    ['*', ['* x', '\\* x']],
    // What Mermaid 12 takes as a whole, showing the "\" in it too, is written with one of its own.
    ['*', ['1. *x*', '1\\. \\*x\\*'], ['## *x*', '#\\# \\*x\\*'], ['> *x*', '\\> \\*x\\*'], ['+ *x*', '\\+ \\*x\\*'], ['~~*x*~~', '\\~\\~\\*x\\*~~'], ['[a]: *x*', '\\[a]: \\*x\\*']],
  ]) for (const [words, written] of refused) assertWritten(words, `Mermaid reads "${sign}" as Markdown, and does not show it`, written);
});

test('in a state diagram a sign that opens nothing in either Mermaid is read as it is', () => {
  for (const words of ['', '`x', '*x', 'x*', 'a * b * c', '*.mjs', '**', '_x', 'x_', 'a_b_c', 'a__b', 'a_b_', '_ _ _', '[x] (y)', '[x]', '-x', '*', '-', 'a - b', '1. x', '# x', '> x', '~~x~~', 'https://x.y/a_b', 'a\\b', '\\']) {
    assertSaid(IN_STATE, words);
    assert.equal(shownInState(words), words);
  }
});

test('in a state diagram a "\\" before a sign of punctuation is read as that sign', () => {
  for (const [words, shown] of [['src/\\*\\*/\\*.mjs', 'src/**/*.mjs'], ['\\_a\\_', '_a_'], ['a\\.b', 'a.b'], ['\\\\x', '\\x'], ['\\\\\\*', '\\*'], ['\\* x', '* x'], ['a\\b\\-', 'a\\b-'], ['~/a/\\*\\* e ~/b/\\*\\*', '~/a/** e ~/b/**']]) {
    assertSaid(IN_STATE, words);
    assert.equal(shownInState(words), shown);
  }
});

test('in a state diagram a "\\" before a sign is refused where Mermaid 12 shows it, with how to write the words', () => {
  for (const [words, before, written, shown] of [
    ['https://x.y/\\_a\\_', 'https://', 'x.y/\\_a\\_', 'x.y/_a_'], ['http://www.x.y/\\*', 'http://www.', 'x.y/\\*', 'x.y/*'], ['HTTPS://x.y/\\*', 'HTTPS://', 'x.y/\\*', 'x.y/*'],
    ['vedi ftp://x.y e www.x.y/\\*', 'www.', 'vedi ftp://x.y e x.y/\\*', 'vedi ftp://x.y e x.y/*'],
    ['1. \\*x', '1.', '1\\. \\*x'], ['2) \\*x', '2)', '2\\) \\*x'], ['# \\*x', '#', '\\# \\*x'], ['>\\*x', '>', '\\>\\*x'], ['+ \\*x', '+', '\\+ \\*x'],
    ['~\\*x~', '~', '\\~\\*x~'], ['~~~\\*', '~', '\\~~~\\*'], ['```\\*', '```', '\\`\\`\\`\\*'], ['[a]: \\*x', '[', '\\[a]: \\*x'],
  ]) assertWritten(words, `Mermaid shows the "\\" too after "${before}"`, written, shown);
  // The address alone is refused, not the words around it.
  assertSaid(IN_STATE, 'https://x.y \\*a\\*');
  assertWritten('https://x.y/_a_', 'Mermaid reads "_" as Markdown, and does not show it', 'x.y/\\_a\\_', 'x.y/_a_');
});

test('in a state diagram what a "\\" hides is refused too, where Mermaid reads it once the "\\" is gone', () => {
  const reader = { 'a state diagram': problemInState };
  assertSaid(reader, 'fa\\:fa-car x', 'Mermaid draws "fa:fa-car" as an icon, which holo does not have: write the words without it');
  assertSaid(reader, '\\$\\$x\\$\\$', 'Mermaid draws "$$x$$" as a formula, where holo would write its signs: write it without "$$"');
  assertSaid(reader, 'x &\\#35 y', 'Mermaid reads "&#35" as one character, where holo would write its signs: write the character itself, or, to show the signs, a space after "&#"');
});

test('the words Mermaid 12 alone reads as Markdown are refused for an emphasis it finds, and read with any other sign', () => {
  const reader = { Markdown: problemInMarkdown };
  for (const [sign, ...written] of [
    ['*', '*x*', '**x**', '***x***', 'a **b** c', 'a*b*c', '2*3*4', '*(x)*', 'a *(x)* b', 'src/*.mjs,*.md', '*x**', '**nota*', '2**3*4', '**/*/*.mjs', '*a *b*', '**a**b', '`a*b*`'],
    ['_', '_x_', '__init__', 'the _x y_', '_a_, b', '$_x_$', 'a._b_.c', '__._', '`_x_`', 'https://x.y/_a_'],
  ]) for (const words of written) assertSaid(reader, words, `Mermaid reads "${sign}" around words as Markdown, and does not show it: write the words without it`);
  for (const words of ['*x', 'x*', 'a * b * c', '* x', '*.mjs e *.md', 'a*(x)*b', '***', 'a_b_c', '_x', 'x_', '_a_b', 'a_b_', '_ _ _', '`x`', 'https://x.y/a_b', '[x](y)', '~~x~~']) {
    assertSaid(reader, words);
  }
  for (const words of ['**/*.mjs', 'src/**/*.mjs', 'lancia **/*.test.mjs', '**/*.mjs e **/*.md', '**/b*', '2*3**4', 'test_*.py e spec_*.py', '_a__b', '']) assertSaid(reader, words);
  for (const words of ['**x**', '_x_', 'a\\.b']) assert.equal(problemInFlowchart(words), undefined);
});

test('words between quotes that start with a backtick are refused, and written without any they are read', () => {
  const said = 'Mermaid reads words between quotes that start with "`" as Markdown, and does not show its signs: write them without that "`"';
  for (const words of ['`x`', '`**x**`', '`x', '` x`', '`x` y', '`']) assert.equal(problemOfQuoted(words), said);
  for (const words of ['x `y` z', 'x`', '']) assert.equal(problemOfQuoted(words), undefined);
  assert.deepEqual(['x (y)', 'x "y"', '`f(x)`', 'the `f(x)`', ''].map(betweenQuotes), ['"x (y)"', '"x \'y\'"', '"f(x)"', '"the `f(x)`"', '" "']);
});
