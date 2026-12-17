import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drawPage } from './blocks.mjs';
import { CARD_COLOR, blockTitleRoom, holo } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { Refusal } from './refusals.mjs';
import { overlaps } from './strokes.mjs';
import { assertZoneReads, readZone, withZone } from './zone.mjs';
import { PLOT_HEIGHT } from './xychart.mjs';

const drawPath = new URL('./draw.mjs', import.meta.url).pathname;
const NO_HANDS = { moves: [], bends: [] };
const CHART = ['xychart-beta', 'title "commit di alecsplus-skills, al mese"', 'x-axis "mese" [ott, nov, "dic 2026"]', 'y-axis "commit" 0 --> 130', 'bar [25, 71, 123]', 'line [25, 71, 123]'];

// A holo text of the blocks `blocks`, each the lines inside it, with prose between them.
const textOf = (...blocks) => ['Says: a ticket goes down the strada', '', 'Sources:', '- SKILL.md:9', '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose.', ''])].join('\n');
const titled = (title, ...lines) => ['---', `title: ${title}`, '---', ...lines];

/** The page of the text `markdown` drawn, from the lines `saved` of the drawing before (none: a first drawing), with `hands`. */
function drawn(markdown, saved, hands = NO_HANDS) {
  const read = readHoloText(markdown);
  assert.deepEqual(read.problems, []);
  const before = saved === undefined ? undefined : readZone(withZone('', '<svg/>', saved), 't.holo.md').zone;
  return drawPage(read, {
    newPage: () => holo({ says: read.says, sources: read.sources, writtenIn: 'the text t.holo.md' }),
    before: before && { lines: before.lines, problems: before.problems },
    refuseBefore: (problems) => assertZoneReads('t.holo.md', problems),
    hands,
    svgPath: 't.svg',
  });
}

const boxOf = ({ x, y, width, height }) => ({ x, y, width, height });
const bars = ({ elements }) => elements.filter(({ type, backgroundColor }) => type === 'rectangle' && backgroundColor === CARD_COLOR);
const words = ({ elements }) => elements.filter(({ type }) => type === 'text');
const wordNamed = (drawing, content) => words(drawing).find(({ text }) => text === content);

test('a chart is drawn with its bars as high as their values in the range, its line through their tops, each value above its bar and each category below the axis', () => {
  const { drawing, positions, saying } = drawn(textOf(CHART));
  const baseline = bars(drawing)[0].y + bars(drawing)[0].height;
  assert.deepEqual(bars(drawing).map(({ height }) => height), [25, 71, 123].map((value) => (value / 130) * PLOT_HEIGHT));
  assert.ok(bars(drawing).every(({ y, height }) => Math.abs(y + height - baseline) < 1e-9));
  const [trace] = drawing.elements.filter(({ type, points }) => type === 'line' && points.length === 3);
  assert.deepEqual(trace.points.map(([x, y]) => [Math.round(trace.x + x), Math.round(trace.y + y)]), bars(drawing).map(({ x, y, width }) => [Math.round(x + width / 2), Math.round(y)]));
  ['25', '71', '123'].forEach((value, index) => assert.ok(wordNamed(drawing, value).y + wordNamed(drawing, value).height <= bars(drawing)[index].y, value));
  ['ott', 'nov', 'dic 2026'].forEach((category) => assert.ok(wordNamed(drawing, category).y >= baseline, category));
  ['commit di alecsplus-skills, al mese', 'mese', 'commit', '0', '65', '130'].forEach((content) => assert.ok(wordNamed(drawing, content), content));
  assert.deepEqual([positions.length, saying], [0, []]);
});

test('a bar of the lowest value is not drawn and one of the highest reaches the top of the axis', () => {
  const { drawing } = drawn(textOf(['xychart', 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [0, 10]']));
  assert.deepEqual(bars(drawing).map(({ height }) => height), [PLOT_HEIGHT]);
});

test('a chart with a negative range draws its bars from the foot of the axis', () => {
  const { drawing } = drawn(textOf(['xychart', 'x-axis [a, b]', 'y-axis -10 --> 10', 'bar [-10, 0]']));
  assert.deepEqual(bars(drawing).map(({ height }) => height), [PLOT_HEIGHT / 2]);
});

/** The elements of the drawing that stand over one another: two words, or a word and a bar. */
function overlapping(drawing) {
  const shown = [...words(drawing), ...bars(drawing)];
  return shown.flatMap((one, index) => shown.slice(index + 1).filter((other) => overlaps(boxOf(one), boxOf(other))).map((other) => [one.text ?? 'bar', other.text ?? 'bar']));
}

test('at the limits no word covers another or a bar: a long category, twelve categories, a value of nothing and one at the top, a line far above its bars', () => {
  const months = Array.from({ length: 12 }, (_, index) => `month${index + 1}`);
  const cases = [
    ['xychart-beta', `x-axis [a, "${'a category that is far too long to stand over its bar'}", c]`, 'y-axis 0 --> 100', 'bar [100, 0, 50]'],
    ['xychart-beta', `x-axis [${months.join(', ')}]`, 'y-axis 0 --> 12', `bar [${months.map((_, index) => index + 1).join(', ')}]`],
    ['xychart-beta', 'x-axis [a, b, c]', 'y-axis 0 --> 100', 'bar [100, 0, 0]', 'line [0, 0, 100]'],
    ['xychart-beta', 'x-axis [a, b, c]', 'y-axis 0 --> 100', 'line [0, 100, 0]'],
    ['xychart-beta', 'x-axis [a, b]', 'y-axis 0 --> 100', 'line [3, 97]'],
    ['xychart-beta', 'x-axis "a title of the axis wider than the whole chart of one bar" [a]', 'y-axis "and one of the y-axis that is wide too" 0 --> 9', 'bar [9]'],
  ];
  for (const lines of cases) assert.deepEqual(overlapping(drawn(textOf(lines)).drawing), [], lines.join(' | '));
});

test('every category is as wide as the widest of its bar and its words: a long category keeps the bars beside it away from its words', () => {
  const long = 'a category that is far too long to stand over its bar';
  const { drawing } = drawn(textOf(['xychart-beta', `x-axis [a, "${long}", c]`, 'y-axis 0 --> 100', 'bar [100, 0, 50]']));
  const [first, third] = [bars(drawing)[0], bars(drawing)[1]];
  assert.ok(wordNamed(drawing, long).x >= first.x + first.width && wordNamed(drawing, long).x + wordNamed(drawing, long).width <= third.x, 'the long category stands between the bars beside it');
});

test('a measure that a chart fails is refused: a word over a bar stops the page', () => {
  const page = holo({ says: 'a', sources: ['b'] });
  page.bar(0, 0, 70, 100, { name: 'a' });
  page.text(10, 10, '12');
  assert.throws(() => page.drawingFor('t.svg'), Refusal);
});

test('a chart saves only where it stands, and drawn again from that it stays where it stood, whole', () => {
  const text = textOf(titled('la strada', 'flowchart TB', 'A["ticket"]'), titled('quanto aspetti', 'xychart-beta', 'x-axis ["oggi", "da costruire"]', 'y-axis "secondi" 0 --> 600', 'bar [600, 1]'));
  const first = drawn(text);
  assert.deepEqual(first.positions.filter(({ block }) => block === 'quanto aspetti').map((line) => Object.keys(line)), [['block', 'x', 'y', 'width', 'height']]);
  const again = drawn(text, first.positions);
  assert.deepEqual(again.drawing.elements, first.drawing.elements);
  assert.deepEqual(again.positions, first.positions);
});

test('a chart put beside the block before it stays there when drawn again: it is where the page saved it, not where its text alone would put it', () => {
  const text = textOf(titled('la strada', 'flowchart TB', 'A["ticket"]'), titled('quanto aspetti', 'xychart-beta', 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [5, 10]'));
  const aside = drawn(text, drawn(text).positions, { moves: [{ name: 'quanto aspetti', x: 600, y: 20, size: [] }], bends: [] });
  const again = drawn(text, aside.positions);
  assert.deepEqual(again.drawing.elements, aside.drawing.elements);
  assert.deepEqual(again.positions, aside.positions);
});

test('a chart stands below the block before it, goes down when that one grows, and a --move of its title puts it, whole, where said', () => {
  const chart = titled('quanto aspetti', 'xychart-beta', 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [5, 10]');
  const first = drawn(textOf(titled('la strada', 'flowchart TB', 'A["ticket"]'), chart));
  const grown = drawn(textOf(titled('la strada', 'flowchart TB', 'A["ticket"]', 'B["piece"]', 'A --> B'), chart), first.positions);
  const [placeBefore, placeNow] = [first, grown].map(({ positions }) => positions.find(({ block, name }) => block === 'quanto aspetti' && name === undefined));
  assert.ok(placeNow.y > placeBefore.y, JSON.stringify([placeBefore, placeNow]));
  assert.deepEqual([placeNow.x, placeNow.width, placeNow.height], [placeBefore.x, placeBefore.width, placeBefore.height]);
  const moved = drawn(textOf(titled('la strada', 'flowchart TB', 'A["ticket"]'), chart), first.positions, { moves: [{ name: 'quanto aspetti', x: 400, y: 300, size: [] }], bends: [] });
  const [barBefore, barMoved] = [first, moved].map(({ drawing }) => bars(drawing)[1]);
  const placeMoved = moved.positions.find(({ block, name }) => block === 'quanto aspetti' && name === undefined);
  assert.deepEqual([placeMoved.x, placeMoved.y - blockTitleRoom('quanto aspetti')], [400, 300]);
  assert.deepEqual([barMoved.x - barBefore.x, barMoved.y - barBefore.y], [placeMoved.x - placeBefore.x, placeMoved.y - placeBefore.y]);
});

test('a line of the zone that is not the place of a chart is refused with its number, and a --move of a name of the chart is refused: it has no thing to name', () => {
  const text = textOf(titled('la strada', 'flowchart TB', 'A["ticket"]'), titled('quanto aspetti', 'xychart-beta', 'x-axis [a, b]', 'y-axis 0 --> 10', 'bar [5, 10]'));
  const { positions } = drawn(text);
  const extra = [...positions, { block: 'quanto aspetti', name: 'a', x: 1, y: 2 }];
  assert.throws(() => drawn(text, extra), /line \d+ of the positions: an xychart saves no positions, only where it stands/);
  assert.throws(() => drawn(text, positions, { moves: [{ name: 'a', x: 1, y: 1, size: [] }], bends: [] }), /draw\.mjs did not move anything: the text has no thing named "a"/);
});

test('the command draws a page of a flowchart and a chart in one SVG, draws nothing again when nothing changed, and a --move of the flowchart leaves the chart where it stands', () => {
  const directory = mkdtempSync(join(tmpdir(), 'holo-xychart-'));
  try {
    const textPath = join(directory, 'road.holo.md');
    writeFileSync(textPath, textOf(titled('la strada', 'flowchart TB', 'A["ticket"]', 'B["piece"]', 'A --> B'), titled('quanto aspetti', 'xychart-beta', 'x-axis ["oggi", "da costruire"]', 'y-axis "secondi" 0 --> 600', 'bar [600, 1]')));
    const run = (...args) => execFileSync(process.execPath, [drawPath, textPath, '--no-png', ...args], { encoding: 'utf8', env: { PATH: '' } });
    assert.match(run(), /^.*road\.svg\nsays: a ticket goes down the strada\nsource: SKILL\.md:9\n$/);
    assert.match(readFileSync(join(directory, 'road.svg'), 'utf8'), />secondi<\/text>/);
    assert.match(run(), /^unchanged: .*road\.svg\n/);
    const placesOf = (block) => readZone(readFileSync(textPath, 'utf8'), textPath).zone.lines.map(({ line }) => line).filter((line) => line.block === block);
    const chartBefore = placesOf('quanto aspetti');
    run('--move', 'la strada', '600', '0');
    assert.deepEqual(placesOf('quanto aspetti'), chartBefore);
    assert.ok(placesOf('la strada').every(({ x }) => x >= 600), JSON.stringify(placesOf('la strada')));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
