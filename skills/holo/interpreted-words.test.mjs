import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problemInChart, problemInFlowchart, problemInLine, problemInMoment, problemInSequence, problemInState, problemInTimeline } from './interpreted-words.mjs';
import { assertSaid } from './said-for-tests.mjs';

const EVERYWHERE = { 'a flowchart': problemInFlowchart, 'a state diagram': problemInState };

/** What every block says of the code of a character, by the code and what to write to show its signs. */
const codeSaid = (code, signs, character = 'the character itself') => `Mermaid reads "${code}" as one character, where holo would write its signs: write ${character}, or, to show the signs, ${signs}`;

test('the code of a character is refused, with "#" or "&", and with no ";" where HTML reads it so', () => {
  for (const [words, code, signs] of [
    ['x #35; y', '#35;', '"#35" with no ";" stuck to it'], ['x #amp; y', '#amp;', '"#amp" with no ";" stuck to it'], ['issue #94; then', '#94;', '"#94" with no ";" stuck to it'],
    ...['&amp;', '&lt;', '&nbsp;', '&eacute;'].map((code) => [`x ${code} y`, code, 'a space after "&"']),
    ...['&#8364;', '&#x20AC;'].map((code) => [`x ${code} y`, code, 'a space after "&#"']),
    ['x &lt y', '&lt', 'a space after "&"'], ['&amp', '&amp', 'a space after "&"'], ['?a=1&copy=2', '&copy', 'a space after "&"'], ['a&region', '&reg', 'a space after "&"'],
    ['&#35', '&#35', 'a space after "&#"'], ['&#x41 x', '&#x41', 'a space after "&#"'],
  ]) assertSaid(EVERYWHERE, words, codeSaid(code, signs));
  for (const [code, signs] of [
    ['#quot;', '"#quot" with no ";" stuck to it'], ['#34;', '"#34" with no ";" stuck to it'], ['&quot;', 'a space after "&"'], ['&#34;', 'a space after "&#"'], ['&quot', 'a space after "&"'],
  ]) assertSaid(EVERYWHERE, `dice ${code}ciao`, codeSaid(code, signs, '\' or “ ”, since words between quotes cannot hold the quote itself'));
  // What the refusals say to write.
  for (const words of ['issue #94 then', 'issue #94 ; then', 'x & amp; y', 'x & lt y', '?a=1& copy=2', 'x &# 8364; y', '&# 35', '&# x41 x', 'dice #34 ;ciao']) assertSaid(EVERYWHERE, words);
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
  for (const code of ['#35', '#lt']) assertSaid(inChart, `x ${code}; y`, codeSaid(`${code};`, `"${code}" with no ";" stuck to it`));
  for (const [words, tag] of [['List<String>', '<String>'], ['x<br>y', '<br>'], ['<b>x</b>', '<b>']]) assertSaid(inChart, words, `holo reads no tag in a chart: write the words without "${tag}"`);
  for (const words of ['a <b c', 'a < b', '<3']) assertSaid(inChart, words, 'Mermaid does not show "<" as it is written in a chart: write the words without it');
  for (const words of ['%% x', '%%x', '%%{x}']) assertSaid(inChart, words, 'Mermaid does not read words of a chart that start with "%%": write them without it');
  for (const words of ['x; y', 'x # y', '#1', 'a & b', '&amp; x', '&lt', 'a > b', '**x**', '__init__', '`x`', 'fa:fa-car', '$$x$$', 'x\\ny', 'wrap: x', 'x %% y']) assertSaid(inChart, words);
});

test('in a timeline the codes with "#" and every "<" are refused, and every other sign is read', () => {
  const inTimeline = { 'a timeline': problemInTimeline };
  for (const [words, code] of [['#35;', '#35'], ['issue #94; then', '#94'], ['x #lt; y', '#lt'], ['&#35;', '#35']]) {
    assertSaid(inTimeline, words, codeSaid(`${code};`, `"${code}" with no ";" stuck to it`));
  }
  for (const words of ['issue #94', 'C#', '#', '#94', '#35 ;', 'a # b; c', 'x #é;', '&#35']) assertSaid(inTimeline, words);
  for (const words of ['<b>x</b>', 'a < b', '<3']) assertSaid(inTimeline, words, 'holo reads no tag and no "<" in a timeline: write the words without it');
  for (const words of ['prima; poi', 'x &amp; y', '2>&1; x', 'a: b', 'alle 10:30', '**x**', '`x`', '$$x$$', 'fa:fa-car', 'x\\ny', 'wrap: x', '']) assertSaid(inTimeline, words);
});

test('a line Mermaid takes for one of style, whose last ";" it does not show, is refused, whatever stands between its pieces', () => {
  for (const [line, taken] of [
    ['a["style x:#a b; c"]', 'style x:#a b;'], ['restyle https://x.y/#a b;', 'style https://x.y/#a b;'], ['classDef x:a#b c;', 'classDef x:a#b c;'],
    ['mystyle["x:#a b;"]', 'style["x:#a b;'], ['x-axis ["style", "x:#a", "b;"]', 'style", "x:#a", "b;'],
  ]) assert.equal(problemInLine(line), `Mermaid reads "${taken}" as a line of style, and does not show its last ";": write a space before the "#"`);
  for (const line of ['style x: #a b;', 'style x:a #b c;', 'Style x:#a b;', 'x:#a b;', 'style x:#a b', 'state "x:#a b;" as mystyle', 'style a fill:#fff', '']) assert.equal(problemInLine(line), undefined, line);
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
