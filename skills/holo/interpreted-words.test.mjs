import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  problemInChart, problemInFlowchart, problemInLine, problemInMoment, problemInNodeLabel, problemInSequence, problemInState, problemInTimeline,
  problemInTransitionLabel,
} from './interpreted-words.mjs';
import { readHoloText } from './holo-text.mjs';
import { assertSaid } from './said-for-tests.mjs';

const FLOWCHART_AND_STATE = { 'a flowchart': problemInFlowchart, 'a state diagram': problemInState };
// A sequence reads no ";" and no "#", which the codes and what is written in their place may hold.
const EVERYWHERE_BUT_SEQUENCE = { ...FLOWCHART_AND_STATE, 'a chart': problemInChart, 'a timeline': problemInTimeline };
const EVERYWHERE = { ...EVERYWHERE_BUT_SEQUENCE, 'a sequence': problemInSequence };
const SEQUENCE = { 'a sequence': problemInSequence };

/** What a block says of the code of a character, by the code and what it says to write. */
const oneCharacterSaid = (code, write) => `Mermaid reads "${code}" as one character, where holo would write its signs: ${write}`;
/** The same where the character and its signs can both be written. */
const codeSaid = (code, signs, character = 'the character itself') => oneCharacterSaid(code, `write ${character}, or, to show the signs, ${signs}`);

test('the code of a character is refused in every block, with "#" or "&", and with no ";" where HTML reads it so', () => {
  for (const [words, code, signs] of [
    ['x #35; y', '#35;', '"#35" with no ";" stuck to it'], ['x #amp; y', '#amp;', '"#amp" with no ";" stuck to it'], ['issue #94; then', '#94;', '"#94" with no ";" stuck to it'],
  ]) assertSaid(EVERYWHERE_BUT_SEQUENCE, words, codeSaid(code, signs));
  for (const [words, code, signs] of [
    ['&amp', '&amp', 'a space after "&"'], ['?a=1&copy=2', '&copy', 'a space after "&"'], ['a&region', '&reg', 'a space after "&"'],
  ]) assertSaid(EVERYWHERE, words, codeSaid(code, signs));
  for (const code of ['&amp;', '&nbsp;', '&eacute;']) {
    assertSaid(EVERYWHERE_BUT_SEQUENCE, `x ${code} y`, codeSaid(code, 'a space after "&"'));
    assertSaid(SEQUENCE, `x ${code} y`, codeSaid(code, 'a space after "&" and no ";"'));
  }
  for (const [words, code] of [['x &#8364; y', '&#8364;'], ['x &#x20AC; y', '&#x20AC;'], ['&#x41 x', '&#x41']]) {
    assertSaid(EVERYWHERE_BUT_SEQUENCE, words, codeSaid(code, 'a space after "&#"'));
    assertSaid(SEQUENCE, words, oneCharacterSaid(code, 'write the character itself'));
  }
  assertSaid(EVERYWHERE_BUT_SEQUENCE, '&#35', codeSaid('&#35', 'a space after "&#"'));
  assertSaid(SEQUENCE, '&#35', oneCharacterSaid('&#35', 'write the words without it'));
  // A chart, a timeline and a sequence hold no "<": only its signs can be written there.
  for (const [code, inSequence] of [['&lt;', 'a space after "&" and no ";"'], ['&lt', 'a space after "&"']]) {
    assertSaid(FLOWCHART_AND_STATE, `x ${code} y`, codeSaid(code, 'a space after "&"', '"<" with a space after it'));
    assertSaid({ 'a chart': problemInChart, 'a timeline': problemInTimeline }, `x ${code} y`, oneCharacterSaid(code, 'to show the signs, write a space after "&"'));
    assertSaid(SEQUENCE, `x ${code} y`, oneCharacterSaid(code, `to show the signs, write ${inSequence}`));
  }
  for (const [code, signs] of [
    ['#quot;', '"#quot" with no ";" stuck to it'], ['#34;', '"#34" with no ";" stuck to it'], ['&quot;', 'a space after "&"'], ['&#34;', 'a space after "&#"'], ['&quot', 'a space after "&"'],
    ['&#x22;', 'a space after "&#"'], ['&#034;', 'a space after "&#"'],
  ]) {
    assertSaid({ ...FLOWCHART_AND_STATE, 'a chart': problemInChart }, `dice ${code}ciao`, codeSaid(code, signs, '\' or “ ”, since words between quotes cannot hold the quote itself'));
    assertSaid({ 'a timeline': problemInTimeline }, `dice ${code}ciao`, codeSaid(code, signs));
  }
  // What the refusals say to write.
  for (const words of ['issue #94 then', 'issue #94 ; then', 'x & amp; y', 'x &# 8364; y', '&# 35', '&# x41 x', 'dice #34 ;ciao']) assertSaid(EVERYWHERE_BUT_SEQUENCE, words);
  for (const words of ['x & lt y', '?a=1& copy=2', 'a & region']) assertSaid(EVERYWHERE, words);
  for (const words of ['a & b', 'a&b', 'x&y', 'R&D', '&', '&&', 'x &', 'x & lt', '& reg', '&Region']) assertSaid(EVERYWHERE, words);
  for (const words of ['2>&1; x', '&;', '&#', '&#;', '# 35; y', '#35', 'a;b']) assertSaid(EVERYWHERE_BUT_SEQUENCE, words);
});

const inFlowchart = (line) => ['flowchart TB', 'b["w"]', 'c["w"]', line];
const inChart = ({ title = '"w"', category = 'one', axis = '"w"' }) => ['xychart-beta', `title ${title}`, `x-axis [${category}, two]`, `y-axis ${axis} 0 --> 10`, 'bar [1, 2]'];
const inFrontmatter = (line, block) => ['---', line, '---', ...block];
/** The label with `words` as its corner word: quotes around them go around the whole label. */
const asCornerWord = (words) => words.replace(/^("?)(.*)\1$/, '$1x<br><sub>$2</sub>$1');
// Every place a block has words in, by how it is written around them.
const WITH_QUOTES = {
  'a card': (words) => inFlowchart(`a[${words}]`),
  'a corner word': (words) => inFlowchart(`a[${asCornerWord(words)}]`),
  'a diamond': (words) => inFlowchart(`a{${words}}`),
  'a label between bars': (words) => inFlowchart(`b -->|${words}| c`),
  'a label in line': (words) => inFlowchart(`b -- ${words} --> c`),

  'a title': (words) => inFrontmatter(`title: ${words}`, inFlowchart('a["w"]')),
  'a subtitle': (words) => inFrontmatter(`subtitle: ${words}`, inFlowchart('a["w"]')),
  'the title of a state diagram': (words) => inFrontmatter(`title: ${words}`, ['stateDiagram-v2', 's1']),
  'a category': (words) => inChart({ category: words }),
};
const WITH_QUOTES_ALWAYS = {
  'a shape': (words) => inFlowchart(`a@{ shape: cyl, label: ${words} }`),
  'a state': (words) => ['stateDiagram-v2', `state ${words} as s1`],
  'the title of a chart': (words) => inChart({ title: words }),
  'the title of an axis': (words) => inChart({ axis: words }),
};
const WITH_NO_QUOTES = {
  'a transition': (words) => ['stateDiagram-v2', `s1 --> s2 : ${words}`],
  'a participant': (words) => ['sequenceDiagram', `participant A as ${words}`],
  'a message': (words) => ['sequenceDiagram', `A->>B: ${words}`],
  'a note': (words) => ['sequenceDiagram', `Note over A: ${words}`],
  'the title of a timeline': (words) => ['timeline', `title ${words}`, 'z : y'],
  'a section': (words) => ['timeline', `section ${words}`, 'z : y'],
  'a moment': (words) => ['timeline', `${words} : y`],
  'an event': (words) => ['timeline', `z : ${words} : y`],
};
const quoting = (quote, places) => Object.fromEntries(Object.entries(places).map(([name, write]) => [`${name} in ${quote}`, (words) => write(`${quote}${words}${quote}`)]));
const inSingleQuotes = quoting('\'', Object.fromEntries(Object.entries(WITH_QUOTES).filter(([name]) => name.includes('title'))));
const PLACES = { ...WITH_QUOTES, ...WITH_NO_QUOTES, ...quoting('"', { ...WITH_QUOTES, ...WITH_QUOTES_ALWAYS }), ...inSingleQuotes };

/** What holo reads of a text with one block, of these `lines`. */
const readOf = (lines) => readHoloText(['```mermaid', ...lines, '```', ''].join('\n'));

/** What the refusal `said` of `code`, which writes `character`, says to write in its place: each `{ written, quote }`, with the quote to put around the words too, if any. */
function advisedBy(said, code, character) {
  const [opening] = /^(?:&#?|#)/.exec(code);
  const spaced = `${opening} ${code.slice(opening.length)}`;
  const forms = [
    ['the character itself', [character]], ['"<" with a space after it', ['< ']], ['\' or “ ”(?:, since words between quotes cannot hold the quote itself)?', ['\'', '“']],
    ['the words without it', ['']], [`a space after "${opening}"(?! and)`, [spaced]], [`a space after "${opening}" and no ";"`, [spaced.replace(';', '')]],
    [`"${code.slice(0, -1)}" with no ";" stuck to it`, [code.slice(0, -1)]],
  ];
  return forms.flatMap(([form, writings]) => {
    const [found, quote = ''] = new RegExp(`${form}(?:, with (["'])…\\1 around the words)?`).exec(said) ?? [];
    return found === undefined ? [] : writings.map((written) => ({ written, quote }));
  });
}

const CODES = {
  '&num;': '#', '#35;': '#', '&colon;': ':', '&percnt;': '%', '&ast;': '*', '&grave;': '`', '&#x22;': '"', '&quot;': '"', '&lt;': '<', '&gt;': '>', '&amp;': '&', '&nbsp;': '\u00a0', '&semi;': ';',
  '&apos;': '\'', '&bsol;': '\\', '&lpar;': '(', '&#45;': '-', '&period;': '.', '&equals;': '=', '&eacute;': 'é', '&check;': undefined,
};
// The words around a code, with "@" where it stands.
const AROUND = ['x @ y', 'a@b', '@ x', 'x @', '@', 'n@@', '-@- y', '@lt;'];

test('what the refusal of a code says to write is read where the code stood, with the same words, in every place of every block', () => {
  for (const [where, write] of Object.entries(PLACES)) for (const [code, character] of Object.entries(CODES)) for (const around of AROUND) {

    const wordsWith = (written) => around.replaceAll('@', () => written);
    const refused = readOf(write(wordsWith(code))).problems;
    const [said] = refused.filter((problem) => problem.includes(`"${code}" as one character`));
    const advised = said === undefined ? [] : advisedBy(said, code, character);
    assert.ok(refused.length > 0, `${wordsWith(code)}, in ${where}, is refused`);
    assert.ok(said === undefined || advised.length > 0, `${said} says what to write`);
    // Nothing takes a letter for its own.
    assert.ok(said === undefined || character !== 'é' || advised.some(({ written }) => written === character), `${wordsWith(code)}, in ${where}, can be written with the character`);
    for (const { written, quote } of advised) {
      const words = wordsWith(written);
      const { blocks, problems } = readOf(write(`${quote}${words}${quote}`));
      const told = `${quote}${words}${quote}, advised for ${wordsWith(code)}, in ${where}`;
      // Words that were only the code are no words without it.
      assert.ok(problems.length === 0 || words.trim() === '', `${told}: ${problems}`);
      assert.ok(problems.length > 0 || JSON.stringify(blocks).includes(JSON.stringify(words.trim()).slice(1, -1)), `${told}, is read with the same words: ${JSON.stringify(blocks)}`);
    }
  }
});

test('in a sequence every ";", "#" and "<" is refused, a code with "#" too', () => {
  for (const words of ['one; two', 'issue #94', '#35;', 'x #lt; y', '& amp;', '<b>x</b>', 'a < b']) {
    assertSaid({ 'a sequence': problemInSequence }, words, 'a text holds no ";", "#" or "<": Mermaid ends a statement at ";" and "#", and holo reads no tag');
  }
});

test('a "<" that Mermaid takes for the start of a tag is refused, and one it shows is read', () => {
  for (const [words, opening] of [['<b', '<b'], ['a <b c', '<b'], ['a<b', '<b'], ['x </b', '</b'], ['</ b', '</ b'], ['<!-- x -->', '<!--'], ['<?x', '<?x'], ['<!', '<!'], ['</>', '</>']]) {
    assertSaid(FLOWCHART_AND_STATE, words, `Mermaid reads "${opening}" as the start of a tag, and does not show it: write a space after "<"`);
  }
  for (const words of ['a < b', '<', 'a <', '<3', 'a <- b', '<=', '<>', '< /b', 'x </', '<é', '<_x', 'a > b', 'a>b', '->']) assertSaid(FLOWCHART_AND_STATE, words);
});

test('a whole tag is refused, with what each block reads of tags and how a word in "< >" is kept', () => {
  for (const tag of ['<b>', '</b>', '<a href=x>', '<sub>', '<small>', '<nome>']) {
    assert.equal(problemInFlowchart(`x ${tag} y`), 'a label holds words, <br> and a final <sub> corner word; no other tag: write the words without it, or a space after "<" to show it');
  }
  for (const tag of ['<b>', '<br>', '<br/>', '<String>']) {
    assert.equal(problemInState(`x${tag}y`), `holo reads no tag in a state diagram, as Mermaid does with "${tag}": write the words without it, or a space after "<" to show it`);
  }
  for (const words of ['< nome>.holo.md', 'List< String>']) assertSaid(FLOWCHART_AND_STATE, words);
});

test('"%%{", which Mermaid takes for a directive, is refused in every block, and every other "%" is read', () => {
  for (const words of ['x %%{y}', 'x %%{ y } z', 'x%%{init: {}}%%', 'x %%%{y}']) {
    assertSaid(EVERYWHERE, words, 'Mermaid reads "%%{" as the start of a directive, and does not show it: write a space after "%%"');
  }
  for (const words of ['x %% {y}', '50%', '100%%', '100%% x', 'x %{y}']) assertSaid(EVERYWHERE, words);
});

test('"wrap:" and "nowrap:" at the start of the words of a sequence are refused, and read anywhere else', () => {
  for (const sign of ['wrap:', 'nowrap:', ':wrap:', ':nowrap:']) for (const words of [`${sign} ciao`, `${sign}ciao`, sign]) {
    assertSaid({ 'a sequence': problemInSequence }, words, `Mermaid takes "${sign}" away from the start of the words, and does not show it: write the words without it, or a space before its last ":"`);
  }
  for (const words of ['wrap : ciao', 'Wrap: ciao', 'wrap ciao', 'wrapping: ciao', 'the wrap: ciao', '::wrap: ciao']) assertSaid({ 'a sequence': problemInSequence }, words);
  assertSaid(EVERYWHERE_BUT_SEQUENCE, 'wrap: ciao');
});

test('in a chart every "<" and a "%%" at the start are refused, and what Mermaid shows there as it is written is read', () => {
  const inChart = { 'a chart': problemInChart };
  for (const [words, tag] of [['List<String>', '<String>'], ['x<br>y', '<br>'], ['<b>x</b>', '<b>']]) assertSaid(inChart, words, `holo reads no tag in a chart: write the words without "${tag}"`);
  for (const words of ['a <b c', 'a < b', '<3']) assertSaid(inChart, words, 'Mermaid does not show "<" as it is written in a chart: write the words without it');
  for (const words of ['%% x', '%%x', '%%{x}']) assertSaid(inChart, words, 'Mermaid does not read words of a chart that start with "%%": write them without it');
  for (const words of ['x; y', 'x # y', '#1', 'a & b', 'a > b', '**x**', '__init__', 'fa:fa-car', '$$x$$', 'wrap: x', 'x %% y']) assertSaid(inChart, words);
});

test('in a timeline every "<" is refused, and every sign that Mermaid shows there as it is written is read', () => {
  const inTimeline = { 'a timeline': problemInTimeline };
  for (const words of ['issue #94', 'C#', '#', '#94', '#35 ;', 'a # b; c', 'x #é;']) assertSaid(inTimeline, words);
  for (const words of ['<b>x</b>', 'a < b', '<3']) assertSaid(inTimeline, words, 'holo reads no tag and no "<" in a timeline: write the words without it');
  for (const words of ['prima; poi', '2>&1; x', 'a: b', 'alle 10:30', '**x**', '$$x$$', 'fa:fa-car', 'wrap: x', '']) assertSaid(inTimeline, words);
});

test('words that stand all between two "`" are refused where Mermaid takes them for Markdown: with quotes around them, those of the block or their own', () => {
  const said = 'Mermaid reads words that stand all between two "`" as Markdown, and does not show the "`": write the words without them';
  const inQuotes = { 'a chart': problemInChart, 'the label of a thing': problemInNodeLabel };
  const withTheirQuotes = { 'a sequence': problemInSequence, 'a timeline': problemInTimeline, 'a moment': problemInMoment };
  for (const words of ['`x`', '`npm test`', ' `x`', '`x` ', '` x `', '``', '` `', '`**x**`']) {
    assertSaid(inQuotes, words, said);
    assertSaid(withTheirQuotes, words);
    for (const quoted of [`"${words.trim()}"`, ` "${words.trim()}" `]) assertSaid(withTheirQuotes, quoted, said);
  }
  for (const words of ['`npm test` secondi', 'x `y`', '`x` e `y`', '`x', 'x`', '`']) for (const written of [words, `"${words}"`]) assertSaid({ ...inQuotes, ...withTheirQuotes }, written);
  for (const words of ['"`x`" y', 'x "`y`"', '" `x` "', '"x"']) assertSaid(withTheirQuotes, words);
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
    assertSaid(FLOWCHART_AND_STATE, `${icon} the car`, `Mermaid draws "${icon}" as an icon, which holo does not have: write the words without it`);
  }
  const formulaSaid = (formula) => `Mermaid draws "${formula}" as a formula, where holo would write its signs: write it without "$$"`;
  for (const formula of ['$$x^2$$', '$$ b $$', '$$\\neq$$']) assertSaid({ ...FLOWCHART_AND_STATE, 'a sequence': problemInSequence }, `a ${formula} c`, formulaSaid(formula));
  for (const words of ['fa:x', 'fa-car', 'fa:fa-', '$x$', '$$', '$$x$']) assertSaid(EVERYWHERE, words);
});

test('a line break written "\\n" is refused in every block, with a capital letter too, and only a flowchart, which reads <br>, says to write it', () => {
  const { 'a flowchart': inFlowchart, ...inOthers } = { ...EVERYWHERE, 'a moment': problemInMoment };
  for (const [words, sign] of [['one\\ntwo', '\\n'], ['C:\\new', '\\n'], ['C:\\New', '\\N'], ['x\\\\ny', '\\n'], ['\\n', '\\n']]) {
    assert.equal(inFlowchart(words), `Mermaid breaks the line at "${sign}": write <br> for a new line, or the words without it`);
    assertSaid(inOthers, words, `Mermaid breaks the line at "${sign}": write the words without it`);
  }
  for (const words of ['x\\y', 'x\\', 'C:\\Users']) assertSaid(EVERYWHERE, words);
});
