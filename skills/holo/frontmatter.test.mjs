import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';

const FLOWCHART = ['flowchart TB', 'A["x"]'];
const STATE = ['stateDiagram-v2', 's1 --> s2'];

/** What holo reads of a text with one block, of these `lines`: its title, its subtitle and its problems. */
function readOf(...lines) {
  const { blocks: [{ title, subtitle }], problems } = readHoloText(['```mermaid', ...lines, '```', ''].join('\n'));
  return { title, subtitle, problems };
}
/** The same of a block that opens with a frontmatter of these `lines`. */
const readWith = (lines, block = FLOWCHART) => readOf('---', ...lines, '---', ...block);

const PROBLEM = /^line 3: (.*?)(?:: write (title: .*))?$/;

test('the words of a title are read as Mermaid shows them: with no quotes when they start with a letter or a digit, between quotes any', () => {
  for (const [written, words] of [
    ['la strada', 'la strada'], ['C#', 'C#'], ["l'avvio", "l'avvio"], ['a - b, c', 'a - b, c'], ['a:b', 'a:b'], ['R&D', 'R&D'], ['alle 10:30', 'alle 10:30'], ['1. Oggi', '1. Oggi'],
    ['3 strade', '3 strade'], ['è così', 'è così'], ['true or false', 'true or false'], ['nullo', 'nullo'], ['C:\\temp', 'C:\\temp'], ['dice "ciao"', 'dice "ciao"'], ['a **x**', 'a **x**'],
    ['"issue #94"', 'issue #94'], ['"1.0"', '1.0'], ['"la strada: oggi"', 'la strada: oggi'], ['"l\'avvio"', "l'avvio"], ['"x:"', 'x:'], ['"- x"', '- x'],
    ["'l''avvio'", "l'avvio"], ["'''x'' y'", "'x' y"], ["'dice \"ciao\"'", 'dice "ciao"'], ["'C:\\temp'", 'C:\\temp'], ["''''", "'"],
    ['', undefined], ['""', undefined], ["''", undefined],
  ]) assert.deepEqual(readWith([`title: ${written}`, `subtitle: ${written}`]), { title: words, subtitle: words, problems: [] }, written);
});

test('the words of a title Mermaid may not read as they are written are refused, and the line the refusal says to write is read with those words', () => {
  const atStart = (sign) => `Mermaid may read "${sign}" at the start of a title with no quotes as a sign of its own`;
  const alone = (word) => `Mermaid may read "${word}", alone in a title with no quotes, as a number or a value, and show it otherwise`;
  const aroundAll = 'Mermaid reads quotes only around all the words, with none of their own inside';
  const aComment = 'Mermaid reads " #" in a title with no quotes as the start of a comment, and does not show it';
  const aCode = 'Mermaid reads a "\\" between double quotes as the start of a code';
  for (const [written, why, line, words] of [
    ['issue #94', aComment, '"issue #94"', 'issue #94'], ['x # y', aComment, '"x # y"', 'x # y'], ['x\t# y', aComment, '"x\t# y"', 'x\t# y'],
    ...['#94', '~', '.5', '-3', '[a]', '{a}', '- x', '? x', '*x', '!x', '| x', '> x', '%x', '@x', '`x`', '&x', '(x) y', ', x', ': x'].map((each) => [each, atStart(each[0]), `"${each}"`, each]),
    ...['1.0', '012', '0x10', '1e3', '42', '2026-12-31', 'null', 'NULL', 'true', 'False'].map((each) => [each, alone(each), `"${each}"`, each]),
    ['x: y', 'Mermaid refuses ": " in a title with no quotes', '"x: y"', 'x: y'], ['x:', 'Mermaid refuses ":" at the end of a title with no quotes', '"x:"', 'x:'],
    ['"x" y', aroundAll, '\'"x" y\'', '"x" y'], ['"x', aroundAll, '\'"x\'', '"x'], ["'l'avvio'", aroundAll, '"l\'avvio"', "l'avvio"], ["'a' e 'b'", aroundAll, '"\'a\' e \'b\'"', "'a' e 'b'"],
    ["'dice \"l'ora\"'", aroundAll, "'dice \"l''ora\"'", 'dice "l\'ora"'],
    ['"C:\\temp"', aCode, "'C:\\temp'", 'C:\\temp'], ['"C:\\\\temp"', aCode, "'C:\\temp'", 'C:\\temp'], ['"dice \\"ciao\\""', aCode, "'dice \"ciao\"'", 'dice "ciao"'],
  ]) {
    const { problems } = readWith([`title: ${written}`]);
    assert.equal(problems.length, 1, `${written}: ${problems.join(' ')}`);
    assert.deepEqual(PROBLEM.exec(problems[0]).slice(1), [why, `title: ${line}`]);
    assert.deepEqual(readWith([`title: ${line}`]), { title: words, subtitle: undefined, problems: [] }, line);
  }
  assert.deepEqual(readWith(['subtitle: #94']).problems, ['line 3: Mermaid may read "#" at the start of a subtitle with no quotes as a sign of its own: write subtitle: "#94"']);
});

test('the codes, the tags and the line breaks in a title are refused as in the words of a block, before its quotes', () => {
  for (const [words, said, quotes = ['', '"', '\'']] of [
    ['a&region', 'Mermaid reads "&reg" as one character, where holo would write its signs: write the character itself, or, to show the signs, a space after "&"'],
    ['x #35;y', 'Mermaid reads "#35;" as one character, where holo would write its signs: write the character itself, or, to show the signs, "#35" with no ";" stuck to it', ['"', '\'']],
    ['x &lt; y', 'Mermaid reads "&lt;" as one character, where holo would write its signs: to show the signs, write a space after "&"'],
    ['<b>x</b>', 'holo reads no tag in a frontmatter: write the words without "<b>"'], ['a < b', 'Mermaid does not show "<" as it is written in a frontmatter: write the words without it'],
    ['C:\\new', 'Mermaid breaks the line at "\\n": write the words without it'],
  ]) for (const key of ['title', 'subtitle']) for (const quote of quotes) {
    assert.deepEqual(readWith([`${key}: ${quote}${words}${quote}`]).problems, [`line 3: ${said}`], `${key}: ${quote}${words}${quote}`);
  }
});

test('the refusal of a code in a title says the quotes to put around the words, where the character or its signs are read only between them', () => {
  const codeSaid = (code, write) => [`line 3: Mermaid reads "${code}" as one character, where holo would write its signs: ${write}`];
  for (const [written, code, write] of [
    ['#35; x', '#35;', 'write the character itself, with "…" around the words, or, to show the signs, "#35" with no ";" stuck to it, with "…" around the words'],
    ['x&colon; y', '&colon;', 'write the character itself, with "…" around the words, or, to show the signs, a space after "&"'],
    ['&quot;x&quot; y', '&quot;', 'write the character itself, with \'…\' around the words, or, to show the signs, a space after "&", with "…" around the words'],
    ['x &quot; y', '&quot;', 'write the character itself, or, to show the signs, a space after "&"'],
    ['"x &quot; y"', '&quot;', 'write \' or “ ”, since words between quotes cannot hold the quote itself, or, to show the signs, a space after "&"'],
    ['\'x &apos; y\'', '&apos;', 'to show the signs, write a space after "&"'],
    ['"C:\\dir &amp; x"', '&amp;', 'write the character itself, with \'…\' around the words, or, to show the signs, a space after "&", with \'…\' around the words'],
  ]) assert.deepEqual(readWith([`title: ${written}`]).problems, codeSaid(code, write), written);
});

test('words that stand all between two "`" with quotes of their own are refused in a title, and read with none', () => {
  assert.deepEqual(readWith(["title: '\"`x`\"'"]).problems, ['line 3: Mermaid reads words that stand all between two "`" as Markdown, and does not show the "`": write the words without them']);
  for (const words of ['`x`', '"`x`" y']) assert.deepEqual(readWith([`title: '${words}'`]), { title: words, subtitle: undefined, problems: [] });
});

test('the signs of Markdown are refused in the title of a state diagram, where Mermaid 13 alone reads them, and nowhere else', () => {
  const said = 'line 3: Mermaid 13 reads the signs of Markdown in the title of a state diagram, and does not show them: write the words without them';
  for (const words of ['a **x**', 'i file *.mjs e *.md', 'usa `npm test`', 'a _b_', 'a \\* b']) {
    assert.deepEqual(readWith([`title: ${words}`], STATE).problems, [said], words);
    assert.deepEqual(readWith([`title: ${words}`]), { title: words, subtitle: undefined, problems: [] });
    assert.deepEqual(readWith([`subtitle: ${words}`], STATE).problems, []);
  }
  for (const words of ['a * b', 'a_b_c', 'C:\\temp']) assert.deepEqual(readWith([`title: ${words}`], STATE).problems, [], words);
});

test('a line of the frontmatter Mermaid would not read where it stands is refused: stuck to its ":", said twice, with more space before it, a comment', () => {
  assert.deepEqual(readWith(['title:x']).problems, ['line 3: Mermaid reads a title only with a space behind its ":": write title: "x"']);
  assert.deepEqual(readWith(['title:\u00a0x']).problems, ['line 3: Mermaid reads a title only with a space behind its ":": write title: "x"']);
  assert.deepEqual(readWith(['title: x', 'subtitle: z', 'title: y']).problems, ['line 5: a second title: the first is on line 3']);
  assert.deepEqual(readWith(['title: x', '  subtitle: y']).problems, ['line 4: Mermaid may not read a subtitle with more space before it than the "---" above: write subtitle: "y"']);
  assert.deepEqual(readWith(['title: x', '%% y']).problems, ['line 4: holo does not read "%% y" in the frontmatter: it reads the title and the subtitle']);
  assert.deepEqual(readWith(['', 'title: x', '', 'subtitle:\ty ']), { title: 'x', subtitle: 'y', problems: [] });
});

test('a frontmatter is read at the top of its block only, between two "---" with the same space before them, which its lines may have too', () => {
  const atTop = 'Mermaid reads a frontmatter only at the top of its block: write its "---" on the first line';
  for (const above of ['', '%% x']) assert.deepEqual(readOf(above, '---', 'title: x', '---', ...FLOWCHART).problems, [`line 3: ${atTop}`]);
  assert.deepEqual(readOf('---', 'title: x', '  ---', ...FLOWCHART).problems, ['line 2: the frontmatter has no closing "---"']);
  const empty = ['line 2: Mermaid does not read a frontmatter with nothing in it: write a title: in it, or the block without its two "---"'];
  for (const indent of ['', '  ']) assert.deepEqual(readOf(`${indent}---`, `${indent}---`, ...FLOWCHART).problems, empty);
  for (const blank of ['', ' ', 'title:']) assert.deepEqual(readWith([blank]), { title: undefined, subtitle: undefined, problems: [] });
  assert.deepEqual(readOf('  --- ', '  title: x', '  ---', '', '%% x', ...FLOWCHART), { title: 'x', subtitle: undefined, problems: [] });
});
