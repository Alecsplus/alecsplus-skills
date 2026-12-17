import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPage } from './blocks.mjs';
import { blockTitleRoom, holo } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { Refusal } from './refusals.mjs';
import { assertZoneReads, readZone, withZone } from './zone.mjs';

// A holo text of the blocks `blocks`, each the lines inside it, with prose between them.
const textOf = (...blocks) => ['Says: a ticket goes down the strada', '', 'Sources:', '- SKILL.md:9', '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose.', ''])].join('\n');
// A flowchart block titled `title`, of the lines `lines`.
const titled = (title, ...lines) => ['---', `title: ${title}`, '---', 'flowchart TB', ...lines];
const NO_HANDS = { moves: [], bends: [] };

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

const boxOf = (positions, name) => positions.find((line) => line.name === name);
// The lines of the things of a drawing, without the line of the place of each block, which carries no kind.
const thingsOf = (positions) => positions.filter(({ kind }) => kind !== undefined);
const bottom = ({ y, height }) => y + height;
const textNamed = (drawing, words) => drawing.elements.find(({ type, text }) => type === 'text' && text === words);

test('a page of two blocks draws them one below the other in the order of the text, each with its title small above it, and saves each line with its block and the whole names', () => {
  const { drawing, positions, saying } = drawn(textOf(titled('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titled('quanto aspetti', 'A["one week"]')));
  const [first, second] = [boxOf(positions, 'la strada.A'), boxOf(positions, 'quanto aspetti.A')];
  assert.deepEqual(positions.map(({ block, name }) => [block, name]), [
    ['la strada', undefined], ['la strada', 'la strada.A'], ['la strada', 'la strada.B'], ['quanto aspetti', undefined], ['quanto aspetti', 'quanto aspetti.A'],
  ]);
  const [{ block: _, ...placeOfStrada }] = positions;
  assert.deepEqual(Object.keys(placeOfStrada), ['x', 'y', 'width', 'height']);
  assert.ok(placeOfStrada.y === first.y && bottom(placeOfStrada) === bottom(boxOf(positions, 'la strada.B')), JSON.stringify(positions));
  assert.equal(first.y, 20 + blockTitleRoom('la strada'));
  assert.ok(second.y - blockTitleRoom('quanto aspetti') > bottom(boxOf(positions, 'la strada.B')), JSON.stringify(positions));
  const [strada, aspetti] = ['la strada', 'quanto aspetti'].map((words) => textNamed(drawing, words));
  assert.ok(bottom(strada) <= first.y && bottom(aspetti) <= second.y && strada.fontSize < 18);
  assert.deepEqual(saying, []);
});

test('a page of one block is drawn as before the blocks, its title not drawn; with a title its lines carry its block, after a line of its own that says where the block stands', () => {
  const untitled = drawn(textOf(['flowchart TB', 'A["ticket"]'])).positions;
  const alone = drawn(textOf(titled('la strada', 'A["ticket"]')));
  assert.equal(textNamed(alone.drawing, 'la strada'), undefined);
  assert.deepEqual(untitled.map(({ block, name }) => [block, name]), [[undefined, 'A']]);
  const [{ name, kind, ...box }] = untitled;
  assert.deepEqual(alone.positions, [{ block: 'la strada', ...box }, ...untitled.map((line) => ({ block: 'la strada', ...line }))]);
});

test('drawn again, each block keeps its things where they stood; one that grows over the block below brings it down as much as it needs, never refused', () => {
  const twoBlocks = (...strada) => textOf(titled('la strada', 'A["ticket"]', ...strada), titled('quanto aspetti', 'W["one week"]'));
  const { positions: first } = drawn(twoBlocks());
  const moved = first.map((line) => (line.name === 'la strada.A' ? { ...line, x: 40 } : line));
  const { positions: again } = drawn(twoBlocks(), moved);
  assert.deepEqual(thingsOf(again), thingsOf(moved));
  const { positions: grown, saying } = drawn(twoBlocks('B["piece"]', 'C["review"]', 'A --> B', 'B --> C'), moved);
  assert.deepEqual(boxOf(grown, 'la strada.A'), boxOf(moved, 'la strada.A'));
  const lowest = Math.max(...grown.filter(({ block }) => block === 'la strada').map(bottom));
  const wait = boxOf(grown, 'quanto aspetti.W');
  assert.ok(wait.y - blockTitleRoom('quanto aspetti') >= lowest, JSON.stringify(grown));
  assert.equal(wait.x, boxOf(first, 'quanto aspetti.W').x);
  assert.deepEqual(saying.filter((line) => line.startsWith('new:')).length, 2);
});

test('a block whose things a hand put inside the block above, its title with them, does not come down when nothing grew, and comes down as much as the block above grew', () => {
  const twoBlocks = (says, ...strada) => textOf(titled('la strada', 'A["ticket"]', 'Z["far"]', ...strada), titled('quanto aspetti', 'W["one week"]', 'C["review"]', 'W --> C'))
    .replace('Says: a ticket goes down the strada', `Says: ${says}`);
  const { positions: first } = drawn(twoBlocks('a ticket goes down the strada'));
  const ticket = boxOf(first, 'la strada.A');
  const besideTicket = (name, by, y = ticket.y) => ({ name, x: ticket.x + ticket.width + by, y, size: [] });
  const { positions: beside } = drawn(twoBlocks('a ticket goes down the strada'), first, {
    moves: [besideTicket('Z', 400), besideTicket('W', 80), besideTicket('C', 80, ticket.y + boxOf(first, 'quanto aspetti.C').y - boxOf(first, 'quanto aspetti.W').y)], bends: [],
  });
  const { positions: again, saying } = drawn(twoBlocks('a ticket waits on the strada'), beside);
  assert.deepEqual([again, saying], [beside, []]);
  const { positions: grown } = drawn(twoBlocks('a ticket waits on the strada', 'B["piece"]', 'A --> B'), beside);
  const lowestOf = (positions) => Math.max(...positions.filter(({ block }) => block === 'la strada').map(bottom));
  assert.equal(boxOf(grown, 'quanto aspetti.W').y - boxOf(beside, 'quanto aspetti.W').y, lowestOf(grown) - lowestOf(beside));
  assert.equal(boxOf(grown, 'quanto aspetti.C').y - boxOf(beside, 'quanto aspetti.C').y, lowestOf(grown) - lowestOf(beside));
});

test('drawn again, a block the drawing before did not have goes below the lowest block', () => {
  const { positions: one } = drawn(textOf(titled('la strada', 'A["ticket"]'), titled('quanto aspetti', 'W["one week"]')));
  const { positions } = drawn(textOf(titled('in mezzo', 'M["new"]'), titled('la strada', 'A["ticket"]'), titled('quanto aspetti', 'W["one week"]')), one);
  assert.deepEqual(positions.filter(({ block }) => block !== 'in mezzo'), one);
  assert.ok(boxOf(positions, 'in mezzo.M').y - blockTitleRoom('in mezzo') > bottom(boxOf(one, 'quanto aspetti.W')));
});

test('the positions of a titled block drawn alone stay its own when a block is added below it: nothing moves, the names take its title, and the block added says its things new', () => {
  const { positions: alone } = drawn(textOf(titled('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B')));
  const moved = alone.map((line) => (line.name === 'A' ? { ...line, x: 400 } : line));
  const { positions, saying } = drawn(textOf(titled('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titled('quanto aspetti', 'W["one week"]')), moved);
  assert.deepEqual(thingsOf(positions).filter(({ block }) => block === 'la strada'), thingsOf(moved).map((line) => ({ ...line, name: `la strada.${line.name}` })));
  assert.deepEqual(saying, ['new: quanto aspetti.W, in a provisional place with its block, drawn anew']);
});

test('the lines of a page of one block with no title carry no block: a text of more blocks is refused, nothing guessed', () => {
  const { positions: alone } = drawn(textOf(['flowchart TB', 'A["ticket"]']));
  assert.throws(() => drawn(textOf(titled('la strada', 'A["ticket"]'), titled('quanto aspetti', 'W["one week"]')), alone), (error) => error instanceof Refusal
    && error.message === 'the positions in the zone carry no block: draw the page with its first block titled, then add the others');
});

test('a block put above a titled block drawn alone goes below it, each of its things said new; the block below keeps its things and its bends, also when the two name their things alike', () => {
  const strada = titled('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B');
  const { positions: alone } = drawn(textOf(strada), undefined, { moves: [], bends: [{ from: 'A', to: 'B', label: undefined, points: [[400, 90]] }] });
  const kept = ({ x, y, bends }) => [x, y, bends];
  [['Z["new"]'], ['A["new"]', 'B["other"]', 'A --> B']].forEach((top) => {
    const { positions, saying } = drawn(textOf(titled('in cima', ...top), strada), alone);
    assert.deepEqual(thingsOf(positions).filter(({ block }) => block === 'la strada').map(kept), thingsOf(alone).map(kept));
    assert.deepEqual(saying, top.filter((line) => line.includes('[')).map((line) => `new: in cima.${line[0]}, in a provisional place with its block, drawn anew`));
  });
});

test('the positions of a block left alone on its page are its own, with its title taken away from their names: nothing moves', () => {
  const { positions: two } = drawn(textOf(titled('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titled('quanto aspetti', 'W["one week"]')));
  const moved = two.map((line) => (line.name === 'la strada.A' ? { ...line, x: 400 } : line));
  const { positions, saying } = drawn(textOf(titled('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B')), moved);
  assert.deepEqual(thingsOf(positions), thingsOf(moved).filter(({ block }) => block === 'la strada').map(({ name, ...line }) => ({ ...line, name: name.slice('la strada.'.length) })));
  assert.deepEqual(saying, []);
});

test('on a page of one block, lines with no block are its own whatever its title, and lines of another title are not: the block of a title changed is drawn anew', () => {
  const { positions: untitled } = drawn(textOf(['flowchart TB', 'A["ticket"]']));
  const moved = untitled.map((line) => ({ ...line, x: 400 }));
  const titledNow = drawn(textOf(titled('la strada', 'A["ticket"]')), moved);
  assert.deepEqual([thingsOf(titledNow.positions), titledNow.saying], [moved.map((line) => ({ block: 'la strada', ...line })), []]);
  const renamed = drawn(textOf(titled('la via', 'A["ticket"]')), titledNow.positions);
  assert.deepEqual(renamed.saying, ['new: A, in a provisional place with its block, drawn anew']);
  assert.deepEqual(boxOf(renamed.positions, 'A'), { block: 'la via', ...untitled[0] });
});

test('a block whose title changed is a block the drawing before did not have: it goes below the lowest, each of its things said new', () => {
  const { positions: one } = drawn(textOf(titled('la strada', 'A["ticket"]'), titled('quanto aspetti', 'W["one week"]')));
  const { positions, saying } = drawn(textOf(titled('la via', 'A["ticket"]'), titled('quanto aspetti', 'W["one week"]')), one);
  assert.ok(boxOf(positions, 'la via.A').y - blockTitleRoom('la via') > bottom(boxOf(one, 'quanto aspetti.W')));
  assert.deepEqual(saying.map((line) => line.split(',')[0]), ['new: la via.A']);
});

test('a hand names a thing by its whole name, or by its name alone when one block alone has it; a name of more blocks is refused with the whole names to choose from', () => {
  const markdown = textOf(titled('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titled('quanto aspetti', 'A["one week"]'));
  const { positions } = drawn(markdown);
  const moved = (name) => drawn(markdown, positions, { moves: [{ name, x: 500, y: boxOf(positions, 'la strada.B').y, size: [] }], bends: [] }).positions;
  assert.equal(boxOf(moved('B'), 'la strada.B').x, 500);
  assert.equal(boxOf(moved('la strada.A'), 'la strada.A').x, 500);
  const bent = drawn(markdown, positions, { moves: [], bends: [{ from: 'la strada.A', to: 'B', label: undefined, points: [[400, 90]] }] }).positions;
  assert.deepEqual(bent.find(({ kind }) => kind === 'arrow'), { block: 'la strada', kind: 'arrow', from: 'la strada.A', to: 'la strada.B', label: undefined, bends: [[400, 90]] });
  assert.throws(() => moved('A'), (error) => error instanceof Refusal
    && error.message === 'draw.mjs did not move anything: "A" is a thing of more blocks: name it as one of "la strada.A", "quanto aspetti.A"');
  assert.throws(() => moved('Z'), (error) => error instanceof Refusal && error.message === 'draw.mjs did not move anything: the text has no thing named "Z"');
});

test('a mark of a block over a mark of another is refused as two cards that overlap, by the hand that brought it', () => {
  const markdown = textOf(titled('la strada', 'A["ticket"]'), titled('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const { x, y } = boxOf(positions, 'la strada.A');
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'W', x, y, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && /fix --move quanto aspetti\.W [\d.]+ [\d.]+, not the check:\n- cards "ticket" and "one week" overlap/.test(error.message));
});

test('the title of a block is a mark of its block: a thing of another under it is refused as two cards that overlap', () => {
  const markdown = textOf(titled('in cima', 'A["one"]'), titled('la strada', 'C["ticket"]', 'D["piece"]', 'C --> D'));
  const { positions } = drawn(markdown);
  const a = boxOf(positions, 'in cima.A');
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'la strada.C', x: a.x, y: bottom(a) + 5, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && /\n- title "la strada" and card "one" overlap/.test(error.message));
});

test('an arrow of a block bent over the title of another is refused, by the bend that brought it', () => {
  const markdown = textOf(titled('in cima', 'A["one"]', 'E["two"]', 'A --> E'), titled('la strada', 'C["ticket"]'));
  const { drawing, positions } = drawn(markdown);
  const title = textNamed(drawing, 'la strada');
  const over = [boxOf(positions, 'in cima.A').x + 10, title.y + title.height / 2];
  assert.throws(() => drawn(markdown, positions, { moves: [], bends: [{ from: 'in cima.A', to: 'in cima.E', label: undefined, points: [over] }] }), (error) => error instanceof Refusal
    && /fix the bends of the arrow \(--bend in cima\.A in cima\.E [^\n]*, not the check:\n- arrow from "in cima\.A" to "in cima\.E" passes over title "la strada"/.test(error.message));
});

test('an arrow over a thing of another block, said and saved, is the same crossing the next time: a hand that leaves the page as it is, is not refused for it', () => {
  const markdown = textOf(titled('in cima', 'A["one"]', 'E["two"]'), titled('la strada', 'C["ticket"]', 'D["piece"]', 'C --> D'));
  const { positions } = drawn(markdown);
  const [c, d, e] = ['la strada.C', 'la strada.D', 'in cima.E'].map((name) => boxOf(positions, name));
  const across = { x: c.x + (c.width - e.width) / 2, y: (bottom(c) + d.y - e.height) / 2 };
  const overArrow = positions.map((line) => (line.name === 'in cima.E' ? { ...line, ...across }
    : line.block === 'in cima' && line.name === undefined ? { ...line, height: across.y + e.height - line.y } : line));
  const crosses = ['crosses: arrow la strada.C → la strada.D over in cima.E'];
  const said = drawn(markdown, overArrow);
  assert.deepEqual(said.saying, crosses);
  const { x, y } = boxOf(said.positions, 'in cima.A');
  assert.deepEqual(drawn(markdown, said.positions, { moves: [{ name: 'in cima.A', x, y, size: [] }], bends: [] }).saying, crosses);
});

test('lines of the positions that do not read, in more blocks and not JSON, are refused at once, each by its number in the zone', () => {
  const markdown = textOf(titled('la strada', 'A["ticket"]'), titled('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const zone = withZone('', '<svg/>', positions.map(({ height, ...line }) => line)).replace('-->', '{"not json\n-->');
  const read = readHoloText(markdown);
  const { lines, problems } = readZone(zone, 't.holo.md').zone;
  assert.throws(() => drawPage(read, {
    newPage: () => holo({ says: read.says, sources: read.sources }), before: { lines, problems }, refuseBefore: (all) => assertZoneReads('t.holo.md', all), hands: NO_HANDS, svgPath: 't.svg',
  }), (error) => error instanceof Refusal && new RegExp([
    'its zone does not read:', '- line 5 of the positions: it is not JSON [^\\n]*',
    ...[1, 2, 3, 4].map((number) => `- line ${number} of the positions: it needs "x", "y", "width" and "height" as numbers`), 'fix the zone',
  ].join('\\n')).test(error.message));
});
