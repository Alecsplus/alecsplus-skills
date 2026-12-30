// The page of more blocks: where each block and its title stand, what the page saves of each block and how it finds it again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPage, titleCorner } from './blocks.mjs';
import { blockTitleRoom } from './holo.mjs';
import { Refusal } from './refusals.mjs';
import { bottom, titledFlowchart } from './blocks-for-tests.mjs';
import { pagesDrawnBy } from './drawings-for-tests.mjs';
import { readHoloText } from './holo-text.mjs';
import { NOTHING_GIVEN, drawn, placeOf, wordNamed } from './pages-for-tests.mjs';
import { stradaPageText as textOf } from './texts-for-tests.mjs';

// The lines of the things of a drawing, without the line of the place of each block, which carries no kind.
const thingsOf = (positions) => positions.filter(({ kind }) => kind !== undefined);

test('a page of two blocks draws them one below the other in the order of the text, each with its title above it, and saves each line with its block and the whole names', () => {
  const { drawing, positions, saying } = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titledFlowchart('quanto aspetti', 'A["one week"]')));
  const [first, second] = [placeOf({ positions }, 'la strada.A'), placeOf({ positions }, 'quanto aspetti.A')];
  assert.deepEqual(positions.map(({ block, name }) => [block, name]), [
    ['la strada', undefined], ['la strada', 'la strada.A'], ['la strada', 'la strada.B'], ['quanto aspetti', undefined], ['quanto aspetti', 'quanto aspetti.A'],
  ]);
  const [{ block: _, ...placeOfStrada }] = positions;
  assert.deepEqual(Object.keys(placeOfStrada), ['x', 'y', 'width', 'height']);
  assert.ok(placeOfStrada.y === first.y && bottom(placeOfStrada) === bottom(placeOf({ positions }, 'la strada.B')), JSON.stringify(positions));
  assert.equal(first.y, 20 + blockTitleRoom('la strada'));
  assert.ok(second.y - blockTitleRoom('quanto aspetti') > bottom(placeOf({ positions }, 'la strada.B')), JSON.stringify(positions));
  const [strada, aspetti] = ['la strada', 'quanto aspetti'].map((words) => wordNamed(drawing, words));
  assert.ok(bottom(strada) <= first.y && bottom(aspetti) <= second.y);
  assert.deepEqual(saying, []);
});

test('the title of a block is written larger than the name of a fence, and that larger than the words of a card', () => {
  const { drawing } = drawn(textOf(titledFlowchart('la strada', 'subgraph prima["1. prima"]', 'A["ticket"]', 'end'), titledFlowchart('quanto aspetti', 'B["one week"]')));
  const [title, fence, card] = ['la strada', '1. prima', 'ticket'].map((words) => wordNamed(drawing, words).fontSize);
  assert.ok(title > fence && fence > card, JSON.stringify({ title, fence, card }));
});

test('a page of one block is drawn as before the blocks, its title not drawn; with a title its lines carry its block, after a line of its own that says where the block stands', () => {
  const untitled = drawn(textOf(['flowchart TB', 'A["ticket"]'])).positions;
  const alone = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]')));
  assert.equal(wordNamed(alone.drawing, 'la strada'), undefined);
  assert.deepEqual(untitled.map(({ block, name }) => [block, name]), [[undefined, 'A']]);
  const [{ name, kind, ...box }] = untitled;
  assert.deepEqual(alone.positions, [{ block: 'la strada', ...box }, ...untitled.map((line) => ({ block: 'la strada', ...line }))]);
});

test('the first drawing of a page of one block, titled or not, draws the page once: the one its drawer drew to place it', () => {
  const lines = ['A["ticket"]', 'B["piece"]', 'A -->|asks| B', 'B --> A'];
  const pages = [['flowchart TB', ...lines], titledFlowchart('la strada', ...lines)].map((block) => {
    const read = readHoloText(textOf(block));
    return pagesDrawnBy(read, (newPage) => drawPage(read, { newPage, given: NOTHING_GIVEN, svgPath: 't.svg' }));
  });
  assert.deepEqual(pages, [1, 1]);
});

test('the title of a block stands above the label of an arrow too, which stands over the top of the things: the words of a card grown are said wider, not refused as an arrow over the title', () => {
  const twoBlocks = (words) => textOf(titledFlowchart('la strada', 'tu["tu"]:::persona', `A["${words}"]`, 'tu -->|scrive| A', 'classDef persona fill:#fde7c8'), titledFlowchart('quanto aspetti', 'W["one week"]'));
  const { positions: first } = drawn(twoBlocks('ask one thing<br>on two lines'));
  const { saying } = drawn(twoBlocks('ask one thing<br>on two lines and wider still'), first);
  assert.deepEqual(saying.map((line) => line.split(',')[0]), ['wider: la strada.A']);
});

test('the title of a block whose labels stand above its things, but away from the title, stays right above its things: only a label it would stand over raises it', () => {
  const lines = ['---', 'title: sopra', '---', 'flowchart RL', 'tu["tu"]:::persona', 'A["chiedi"]', 'B["leggi"]', 'tu -->|scrive una richiesta molto lunga davvero lunghissima| A',
    'A -->|passa la palla a chi legge con calma tutto quanto| B', 'B -->|torna indietro con le domande che restano aperte| tu', 'classDef persona fill:#fde7c8'];
  const { drawing, positions } = drawn(textOf(lines, titledFlowchart('sotto', 'W["one week"]')));
  const [place, ...things] = positions.filter(({ block }) => block === 'sopra');
  const title = wordNamed(drawing, 'sopra');
  const top = Math.min(...things.map(({ y }) => y));
  assert.ok(place.y < top, JSON.stringify(positions));
  assert.deepEqual([title.x, title.y], [Math.min(...things.map(({ x }) => x)), top - blockTitleRoom('sopra')]);
});

test('the title of a block rises only above the label it would stand over, its room, with the gap below its words, counted; a drawer that gives it no corner is stopped, never drawn at NaN', () => {
  const room = blockTitleRoom('sopra');
  const label = (y) => ({ x: 0, y, width: 400, height: 8 });
  assert.deepEqual(titleCorner('sopra', { x: 20, y: 100, labels: [label(100), label(20)] }), { x: 20, y: 100 }, 'one at the corner and one far above do not raise it');
  assert.deepEqual(titleCorner('sopra', { x: 20, y: 100, labels: [label(100 - 5)] }), { x: 20, y: 95 }, 'one in the gap below the words does');
  assert.deepEqual(titleCorner('sopra', { x: 20, y: 100, labels: [label(100 - 5), label(100 - 5 - room - 3)] }), { x: 20, y: 100 - 5 - room - 3 }, 'and above the next one it then stands over');
  for (const missing of [undefined, { x: 20, y: 100 }, { x: undefined, y: 100, labels: [] }, { x: 20, y: NaN, labels: [] }]) {
    assert.throws(() => titleCorner('sopra', missing), /gives no `beneathTitle`/, JSON.stringify(missing));
  }
});

test('drawn again, each block keeps its things where they stood; one that grows over the block below brings it down as much as it needs, never refused', () => {
  const twoBlocks = (...strada) => textOf(titledFlowchart('la strada', 'A["ticket"]', ...strada), titledFlowchart('quanto aspetti', 'W["one week"]'));
  const { positions: first } = drawn(twoBlocks());
  const moved = first.map((line) => (line.name === 'la strada.A' ? { ...line, x: 40 } : line));
  const { positions: again } = drawn(twoBlocks(), moved);
  assert.deepEqual(thingsOf(again), thingsOf(moved));
  const { positions: grown, saying } = drawn(twoBlocks('B["piece"]', 'C["review"]', 'A --> B', 'B --> C'), moved);
  assert.deepEqual(placeOf({ positions: grown }, 'la strada.A'), placeOf({ positions: moved }, 'la strada.A'));
  const lowest = Math.max(...grown.filter(({ block }) => block === 'la strada').map(bottom));
  const wait = placeOf({ positions: grown }, 'quanto aspetti.W');
  assert.ok(wait.y - blockTitleRoom('quanto aspetti') >= lowest, JSON.stringify(grown));
  assert.equal(wait.x, placeOf({ positions: first }, 'quanto aspetti.W').x);
  assert.deepEqual(saying.filter((line) => line.startsWith('new:')).length, 2);
});

test('drawn again, a block the drawing before did not have goes below the lowest block', () => {
  const { positions: one } = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]'), titledFlowchart('quanto aspetti', 'W["one week"]')));
  const { positions } = drawn(textOf(titledFlowchart('in mezzo', 'M["new"]'), titledFlowchart('la strada', 'A["ticket"]'), titledFlowchart('quanto aspetti', 'W["one week"]')), one);
  assert.deepEqual(positions.filter(({ block }) => block !== 'in mezzo'), one);
  assert.ok(placeOf({ positions }, 'in mezzo.M').y - blockTitleRoom('in mezzo') > bottom(placeOf({ positions: one }, 'quanto aspetti.W')));
});

test('the positions of a titled block drawn alone stay its own when a block is added below it: nothing moves, the names take its title, and the block added says its things new', () => {
  const { positions: alone } = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B')));
  const moved = alone.map((line) => (line.name === 'A' ? { ...line, x: 400 } : line));
  const { positions, saying } = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titledFlowchart('quanto aspetti', 'W["one week"]')), moved);
  assert.deepEqual(thingsOf(positions).filter(({ block }) => block === 'la strada'), thingsOf(moved).map((line) => ({ ...line, name: `la strada.${line.name}` })));
  assert.deepEqual(saying, ['new: quanto aspetti.W, in a provisional place with its block, drawn anew']);
});

test('the lines of a page of one block with no title carry no block: a text of more blocks is refused, nothing guessed', () => {
  const { positions: alone } = drawn(textOf(['flowchart TB', 'A["ticket"]']));
  assert.throws(() => drawn(textOf(titledFlowchart('la strada', 'A["ticket"]'), titledFlowchart('quanto aspetti', 'W["one week"]')), alone), (error) => error instanceof Refusal
    && error.message === 'the positions in the zone carry no block: draw the page with its first block titled, then add the others');
});

test('a block put above a titled block drawn alone goes below it, each of its things said new; the block below keeps its things and its bends, also when the two name their things alike', () => {
  const strada = titledFlowchart('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B');
  const { positions: alone } = drawn(textOf(strada), undefined, { moves: [], bends: [{ from: 'A', to: 'B', label: undefined, points: [[400, 90]] }] });
  const kept = ({ x, y, bends }) => [x, y, bends];
  [['Z["new"]'], ['A["new"]', 'B["other"]', 'A --> B']].forEach((top) => {
    const { positions, saying } = drawn(textOf(titledFlowchart('in cima', ...top), strada), alone);
    assert.deepEqual(thingsOf(positions).filter(({ block }) => block === 'la strada').map(kept), thingsOf(alone).map(kept));
    assert.deepEqual(saying, top.filter((line) => line.includes('[')).map((line) => `new: in cima.${line[0]}, in a provisional place with its block, drawn anew`));
  });
});

test('the positions of a block left alone on its page are its own, with its title taken away from their names: nothing moves', () => {
  const { positions: two } = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titledFlowchart('quanto aspetti', 'W["one week"]')));
  const moved = two.map((line) => (line.name === 'la strada.A' ? { ...line, x: 400 } : line));
  const { positions, saying } = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B')), moved);
  assert.deepEqual(thingsOf(positions), thingsOf(moved).filter(({ block }) => block === 'la strada').map(({ name, ...line }) => ({ ...line, name: name.slice('la strada.'.length) })));
  assert.deepEqual(saying, []);
});

test('on a page of one block, lines with no block are its own whatever its title, and lines of another title are not: the block of a title changed is drawn anew', () => {
  const { positions: untitled } = drawn(textOf(['flowchart TB', 'A["ticket"]']));
  const moved = untitled.map((line) => ({ ...line, x: 400 }));
  const titledNow = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]')), moved);
  assert.deepEqual([thingsOf(titledNow.positions), titledNow.saying], [moved.map((line) => ({ block: 'la strada', ...line })), []]);
  const renamed = drawn(textOf(titledFlowchart('la via', 'A["ticket"]')), titledNow.positions);
  assert.deepEqual(renamed.saying, ['new: A, in a provisional place with its block, drawn anew']);
  assert.deepEqual(placeOf(renamed, 'A'), { block: 'la via', ...untitled[0] });
});

test('a block whose title changed is a block the drawing before did not have: it goes below the lowest, each of its things said new', () => {
  const { positions: one } = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]'), titledFlowchart('quanto aspetti', 'W["one week"]')));
  const { positions, saying } = drawn(textOf(titledFlowchart('la via', 'A["ticket"]'), titledFlowchart('quanto aspetti', 'W["one week"]')), one);
  assert.ok(placeOf({ positions }, 'la via.A').y - blockTitleRoom('la via') > bottom(placeOf({ positions: one }, 'quanto aspetti.W')));
  assert.deepEqual(saying.map((line) => line.split(',')[0]), ['new: la via.A']);
});

test('a --move or a --bend names a thing by its whole name, or by its name alone when one block alone has it; a name of more blocks is refused with the whole names to choose from', () => {
  const markdown = textOf(titledFlowchart('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titledFlowchart('quanto aspetti', 'A["one week"]'));
  const { positions } = drawn(markdown);
  const moved = (name) => drawn(markdown, positions, { moves: [{ name, x: 500, y: placeOf({ positions }, 'la strada.B').y, size: [] }], bends: [] }).positions;
  assert.equal(placeOf({ positions: moved('B') }, 'la strada.B').x, 500);
  assert.equal(placeOf({ positions: moved('la strada.A') }, 'la strada.A').x, 500);
  const bent = drawn(markdown, positions, { moves: [], bends: [{ from: 'la strada.A', to: 'B', label: undefined, points: [[400, 90]] }] }).positions;
  assert.deepEqual(bent.find(({ kind }) => kind === 'arrow'), { block: 'la strada', kind: 'arrow', from: 'la strada.A', to: 'la strada.B', label: undefined, bends: [[400, 90]] });
  assert.throws(() => moved('A'), (error) => error instanceof Refusal
    && error.message === 'draw.mjs did not move anything: "A" is a thing of more blocks: name it as one of "la strada.A", "quanto aspetti.A"');
  assert.throws(() => moved('Z'), (error) => error instanceof Refusal && error.message === 'draw.mjs did not move anything: the text has no thing named "Z"');
});
