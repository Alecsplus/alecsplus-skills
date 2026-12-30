import { test } from 'node:test';
import assert from 'node:assert/strict';
import { betweenQuotes, problemInChart, problemInFlowchart, problemInMarkdown, problemInMoment, problemInSequence, problemInState, problemInTimeline, problemOfQuoted } from './interpreted-words.mjs';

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

test('a whole tag is refused, with what each block reads of tags and how a word in "< >" is kept', () => {
  for (const tag of ['<b>', '</b>', '<a href=x>', '<small>', '<nome>']) {
    assert.equal(problemInFlowchart(`x ${tag} y`), 'a label holds words, <br> and a final <small> corner word; no other tag: write the words without it, or a space after "<" to show it');
  }
  for (const tag of ['<b>', '<br>', '<br/>', '<String>']) {
    assert.equal(problemInState(`x${tag}y`), `holo reads no tag in a state diagram, as Mermaid does with "${tag}": write the words without it, or a space after "<" to show it`);
  }
  for (const words of ['< nome>.holo.md', 'List< String>']) assertSaid(EVERYWHERE, words);
});

test('"%%{", which Mermaid takes for a directive, is refused in every block, and every other "%" is read', () => {
  const everywhere = { ...EVERYWHERE, 'a sequence': problemInSequence, 'a chart': problemInChart, 'a timeline': problemInTimeline };
  for (const words of ['x %%{y}', 'x %%{ y } z', 'x%%{init: {}}%%', 'x %%%{y}']) {
    assertSaid(everywhere, words, 'Mermaid reads "%%{" as the start of a directive, and does not show it: write a space after "%%"');
  }
  for (const words of ['x %% {y}', '50%', '100%%', '100%% x', 'x %{y}']) assertSaid(everywhere, words);
});

test('"wrap:" and "nowrap:" at the start of the words of a sequence are refused, and read anywhere else', () => {
  for (const sign of ['wrap:', 'nowrap:', ':wrap:', ':nowrap:']) for (const words of [`${sign} ciao`, `${sign}ciao`, sign]) {
    assertSaid({ 'a sequence': problemInSequence }, words, `Mermaid takes "${sign}" away from the start of the words, and does not show it: write the words without it, or a space before its last ":"`);
  }
  for (const words of ['wrap : ciao', 'Wrap: ciao', 'wrap ciao', 'wrapping: ciao', 'the wrap: ciao', '::wrap: ciao']) assertSaid({ 'a sequence': problemInSequence }, words);
  assertSaid(EVERYWHERE, 'wrap: ciao');
});

test('in a chart the codes with "#", every "<" and a "%%" at the start are refused, and what Mermaid shows there as it is written is read', () => {
  const inChart = { 'a chart': problemInChart };
  for (const code of ['#35;', '#lt;']) assertSaid(inChart, `x ${code} y`, `Mermaid reads "${code}" as one character, where holo would write its signs: write the character itself`);
  for (const [words, tag] of [['List<String>', '<String>'], ['x<br>y', '<br>'], ['<b>x</b>', '<b>']]) assertSaid(inChart, words, `holo reads no tag in a chart: write the words without "${tag}"`);
  for (const words of ['a <b c', 'a < b', '<3']) assertSaid(inChart, words, 'Mermaid does not show "<" as it is written in a chart: write the words without it');
  for (const words of ['%% x', '%%x', '%%{x}']) assertSaid(inChart, words, 'Mermaid does not read words of a chart that start with "%%": write them without it');
  for (const words of ['x; y', 'x # y', '#1', 'a & b', '&amp; x', '&lt', 'a > b', '**x**', '__init__', '`x`', 'fa:fa-car', '$$x$$', 'x\\ny', 'wrap: x', 'x %% y']) assertSaid(inChart, words);
});

test('in a timeline the codes with "#", every "<" and the "#" of a style line are refused, and every other sign is read', () => {
  const inTimeline = { 'a timeline': problemInTimeline };
  for (const [words, code] of [['#35;', '#35;'], ['issue #94; then', '#94;'], ['x #lt; y', '#lt;'], ['&#35;', '#35;']]) {
    assertSaid(inTimeline, words, `Mermaid reads "${code}" as one character, where holo would write its signs: write the words without it, or without its ";" to show it`);
  }
  for (const [words, line] of [['style x:#a b; c', 'style x:#a b;'], ['restyle https://x.y/#a b;', 'style https://x.y/#a b;'], ['classDef x:a#b c;', 'classDef x:a#b c;']]) {
    assertSaid(inTimeline, words, `Mermaid reads "${line}" as a line of style, and does not show its last ";": write a space before the "#"`);
  }
  for (const words of ['issue #94', 'C#', '#', '#94', '#35 ;', 'a # b; c', 'x #é;', '&#35', 'style x: #a b;', 'style x:a #b c;', 'Style x:#a b;', 'x:#a b;', 'style x:#a b']) assertSaid(inTimeline, words);
  for (const words of ['<b>x</b>', 'a < b', '<3']) assertSaid(inTimeline, words, 'holo reads no tag and no "<" in a timeline: write the words without it');
  for (const words of ['prima; poi', 'x &amp; y', '2>&1; x', 'a: b', 'alle 10:30', '**x**', '`x`', '$$x$$', 'fa:fa-car', 'x\\ny', 'wrap: x', '']) assertSaid(inTimeline, words);
});

test('in a moment every "#" is refused, a code too', () => {
  for (const words of ['issue #94', '#94', 'C#', '#35;', 'a #lt; b #c']) {
    assertSaid({ 'a moment': problemInMoment }, words, 'Mermaid reads a "#" in a moment as the start of a comment or of the code of a character, and does not show it: write the words without it');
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
