import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPage, titleCorner } from './blocks.mjs';
import { ORIGIN } from './layout.mjs';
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

test('a page of two blocks draws them one below the other in the order of the text, each with its title above it, and saves each line with its block and the whole names', () => {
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
  assert.ok(bottom(strada) <= first.y && bottom(aspetti) <= second.y);
  assert.deepEqual(saying, []);
});

test('the title of a block is written larger than the name of a fence, and that larger than the words of a card', () => {
  const { drawing } = drawn(textOf(titled('la strada', 'subgraph prima["1. prima"]', 'A["ticket"]', 'end'), titled('quanto aspetti', 'B["one week"]')));
  const [title, fence, card] = ['la strada', '1. prima', 'ticket'].map((words) => textNamed(drawing, words).fontSize);
  assert.ok(title > fence && fence > card, JSON.stringify({ title, fence, card }));
});

test('a page of one block is drawn as before the blocks, its title not drawn; with a title its lines carry its block, after a line of its own that says where the block stands', () => {
  const untitled = drawn(textOf(['flowchart TB', 'A["ticket"]'])).positions;
  const alone = drawn(textOf(titled('la strada', 'A["ticket"]')));
  assert.equal(textNamed(alone.drawing, 'la strada'), undefined);
  assert.deepEqual(untitled.map(({ block, name }) => [block, name]), [[undefined, 'A']]);
  const [{ name, kind, ...box }] = untitled;
  assert.deepEqual(alone.positions, [{ block: 'la strada', ...box }, ...untitled.map((line) => ({ block: 'la strada', ...line }))]);
});

test('the title of a block stands above the label of an arrow too, which stands over the top of the things: the words of a card grown are said wider, not refused as an arrow over the title', () => {
  const twoBlocks = (words) => textOf(titled('la strada', 'tu["tu"]:::persona', `A["${words}"]`, 'tu -->|scrive| A', 'classDef persona fill:#fde7c8'), titled('quanto aspetti', 'W["one week"]'));
  const { positions: first } = drawn(twoBlocks('ask one thing<br>on two lines'));
  const { saying } = drawn(twoBlocks('ask one thing<br>on two lines and wider still'), first);
  assert.deepEqual(saying.map((line) => line.split(',')[0]), ['wider: la strada.A']);
});

test('the title of a block whose labels stand above its things, but away from the title, stays right above its things: only a label it would stand over raises it', () => {
  const lines = ['---', 'title: sopra', '---', 'flowchart RL', 'tu["tu"]:::persona', 'A["chiedi"]', 'B["leggi"]', 'tu -->|scrive una richiesta molto lunga davvero lunghissima| A',
    'A -->|passa la palla a chi legge con calma tutto quanto| B', 'B -->|torna indietro con le domande che restano aperte| tu', 'classDef persona fill:#fde7c8'];
  const { drawing, positions } = drawn(textOf(lines, titled('sotto', 'W["one week"]')));
  const [place, ...things] = positions.filter(({ block }) => block === 'sopra');
  const title = textNamed(drawing, 'sopra');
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

// A page of two blocks, the first a fence with a name of two lines, the second its card at `below`, and the lines of a drawing before that put the card of the fence at `top`.
function coveredAbove(top, below) {
  const text = textOf(titled('la strada', 'subgraph F["the store keeps<br>every night"]', 'A["ticket"]', 'end'), titled('quanto aspetti', 'B["one week"]'));
  const card = (x, y) => ({ kind: 'card', x, y, width: 120, height: 54.5 });
  const saved = [
    { block: 'la strada', x: 20, y: 60, width: 260, height: 122 },
    { block: 'la strada', name: 'F', kind: 'fence', x: 20, y: 60, width: 260, height: 122 }, { block: 'la strada', name: 'A', ...card(44, top) },
    { block: 'quanto aspetti', x: 20, y: below, width: 120, height: 54.5 }, { block: 'quanto aspetti', name: 'B', ...card(20, below) },
  ];
  return { text, saved };
}

test('a block below one whose fence grew for its name comes down as much as it needs, said moved by its title, and stays where it is and unsaid when it has room', () => {
  const titleRoom = blockTitleRoom('quanto aspetti');
  const near = coveredAbove(104, 182 + titleRoom);
  const again = drawn(near.text, near.saved);
  const [fence, card] = ['la strada.F', 'quanto aspetti.B'].map((name) => boxOf(again.positions, name));
  assert.ok(card.y - titleRoom >= bottom(fence) && bottom(fence) > 182, JSON.stringify({ fence, card }));
  assert.deepEqual(again.saying.filter((line) => line.startsWith('moved: quanto')), ['moved: quanto aspetti, in a provisional place so the blocks before it have room']);
  const far = coveredAbove(104, 400);
  const still = drawn(far.text, far.saved);
  assert.equal(boxOf(still.positions, 'quanto aspetti.B').y, 400);
  assert.deepEqual(still.saying.filter((line) => line.startsWith('moved: quanto')), []);
});

test('a --move that puts a thing under the name of its fence, or makes the fence narrower than its name, is not refused for the block the room it asks reaches: that block makes room', () => {
  const near = coveredAbove(134, 200 + blockTitleRoom('quanto aspetti'));
  const beside = near.saved.map((line) => (line.block === 'quanto aspetti' ? { ...line, x: 330, y: 100 } : line));
  const [under, narrow] = [
    drawn(near.text, near.saved, { moves: [{ name: 'A', x: 44, y: 70, size: [] }, { name: 'F', x: 20, y: 60, size: [260, 122] }], bends: [] }),
    drawn(near.text.replace('the store keeps<br>every night', 'the store keeps every night of the year'), beside, { moves: [{ name: 'F', x: 20, y: 60, size: [200, 140] }], bends: [] }),
  ];
  for (const { saying } of [under, narrow]) assert.ok(saying.includes('moved: quanto aspetti, in a provisional place so the blocks before it have room'), saying.join('\n'));
  assert.ok(narrow.saying.some((line) => line.startsWith('wider: la strada.F, ')), narrow.saying.join('\n'));
});

test('what the command places in a block that makes room for the names above comes along with it, said by its own name, and is refused, if it must be, with the place it was given', () => {
  const near = coveredAbove(104.3, 182 + blockTitleRoom('quanto aspetti'));
  const given = { name: 'B', x: 21, y: near.saved.at(-1).y, size: [] };
  const { positions, saying } = drawn(near.text, near.saved, { moves: [given], bends: [] });
  const [fence, card] = ['la strada.F', 'quanto aspetti.B'].map((name) => boxOf(positions, name));
  assert.equal(card.x, 21);
  assert.ok(card.y - blockTitleRoom('quanto aspetti') >= bottom(fence) && Number.isInteger(card.y - given.y), JSON.stringify({ fence, card, given }));
  assert.deepEqual(saying.filter((line) => line.includes('quanto')), [
    'moved: quanto aspetti, in a provisional place so the blocks before it have room', 'moved: quanto aspetti.B, in a provisional place with its block',
  ]);
  const two = [near.text.replace('B["one week"]', 'B["one week"]\nC["review"]'), [...near.saved, { ...near.saved.at(-1), name: 'quanto aspetti.C', x: 160 }]];
  assert.throws(() => drawn(...two, { moves: [{ ...given, x: 50 }], bends: [] }), (error) => error instanceof Refusal && error.message.includes(`--move "quanto aspetti.B" 50 ${given.y},`));
});

test('a block new on the page, below one that makes room, is said new and not moved, but for what the command places in it', () => {
  const near = coveredAbove(104, 182 + blockTitleRoom('quanto aspetti'));
  const text = `${near.text}\n${['```mermaid', ...titled('review', 'C["yes"]'), '```', ''].join('\n')}`;
  const ofReview = ({ saying }) => saying.filter((line) => line.includes('review'));
  assert.deepEqual(ofReview(drawn(text, near.saved)), ['new: review.C, in a provisional place with its block, drawn anew']);
  const justBelow = bottom(near.saved.at(-1)) + blockTitleRoom('review') + 5;
  assert.deepEqual(ofReview(drawn(text, near.saved, { moves: [{ name: 'C', x: 20, y: justBelow, size: [] }], bends: [] })), [
    'moved: review, in a provisional place so the blocks before it have room', 'moved: review.C, in a provisional place with its block',
  ]);
});

test('a card under the name of its fence that grows, in a launch that puts something else in its block, makes the room of one placed anew: the block below comes down for it', () => {
  const near = coveredAbove(104, 182 + blockTitleRoom('quanto aspetti'));
  const text = near.text.replace('A["ticket"]\nend', 'A["row<br>row<br>row<br>row<br>row"]\nD["d"]\nend');
  const { positions } = drawn(text, [...near.saved, { ...near.saved[2], name: 'D', x: 180, width: 60 }], { moves: [{ name: 'D', x: 181, y: 104, size: [] }], bends: [] });
  assert.ok(boxOf(positions, 'quanto aspetti.B').y - blockTitleRoom('quanto aspetti') >= bottom(boxOf(positions, 'la strada.F')), JSON.stringify(positions));
});

test('the bends the command gives an arrow of a block that makes room come along with it', () => {
  const near = coveredAbove(104, 182 + blockTitleRoom('quanto aspetti'));
  const { y } = near.saved.at(-1);
  const text = near.text.replace('B["one week"]', 'B["one week"]\nC["review"]\nB --> C');
  const saved = [...near.saved, { ...near.saved.at(-1), name: 'quanto aspetti.C', y: y + 200 }];
  const { positions } = drawn(text, saved, { moves: [], bends: [{ from: 'B', to: 'C', points: [[200, y + 120]] }] });
  const [card, arrow] = [boxOf(positions, 'quanto aspetti.B'), positions.find(({ kind }) => kind === 'arrow')];
  assert.ok(card.y > y);
  assert.deepEqual(arrow.bends, [[200, y + 120 + card.y - y]]);
});

// A page of two blocks, the first a fence `name` with the card A of `words` and, put beside the second block, a person; and the lines of a drawing before in which the
// name of the fence and the words of the card took one line, with the second block 40 px below the fence and beside the person.
const FENCE_BOTTOM = 60 + 140;
const BELOW_FENCE = FENCE_BOTTOM + 40 + blockTitleRoom('quanto aspetti');
function besidePerson({ name = 'shop', words = 'ticket' } = {}) {
  const text = textOf(titled('la strada', `subgraph F["${name}"]`, `A["${words}"]`, 'end', 'P["tu"]:::persona'), titled('quanto aspetti', 'B["one week"]'));
  const strada = (line) => ({ block: 'la strada', ...line });
  const aspetti = (line) => ({ block: 'quanto aspetti', x: 20, y: BELOW_FENCE, width: 120, height: 54.5, ...line });
  const saved = [
    strada({ x: 20, y: 60, width: 440, height: BELOW_FENCE - 10 }), strada({ name: 'F', kind: 'fence', x: 20, y: 60, width: 260, height: 140 }),
    strada({ name: 'A', kind: 'card', x: 44, y: 110, width: 120, height: 54.5 }), strada({ name: 'P', kind: 'person', x: 400, y: BELOW_FENCE, width: 60, height: 50 }),
    aspetti({}), aspetti({ name: 'B', kind: 'card' }),
  ];
  return { text, saved };
}
const ASPETTI_MOVED = 'moved: quanto aspetti, in a provisional place so the blocks before it have room';
const TALL = 'row<br>row<br>row<br>row<br>row<br>row';

test('a block below what grew in the block above comes down also when a person of that one stands beside it, whether what grew is the name of a fence or the words of a card; the person stays, and the next drawing changes nothing', () => {
  const titleRoom = blockTitleRoom('quanto aspetti');
  for (const grown of [{ name: 'the store keeps<br>every night<br>of the year<br>for the shop' }, { words: TALL }]) {
    const { text, saved } = besidePerson(grown);
    const { positions, saying } = drawn(text, saved);
    const [fence, card, person] = ['la strada.F', 'quanto aspetti.B', 'la strada.P'].map((name) => boxOf(positions, name));
    assert.ok(bottom(fence) > BELOW_FENCE - titleRoom, 'the fence reaches the title below');
    const gap = card.y - titleRoom - bottom(fence);
    assert.ok(gap >= 40 && gap < 41, `${gap} px between the fence and the title`);
    assert.equal(person.y, BELOW_FENCE);
    assert.ok(saying.includes(ASPETTI_MOVED), saying.join('\n'));
    assert.deepEqual(drawn(text, positions).saying, []);
  }
});

test('a block a card above grew over comes down whatever the command puts elsewhere, taking along what the command puts in it; not when the command itself clears it', () => {
  const { text, saved } = besidePerson({ words: TALL });
  const withMove = (name, x, y) => drawn(text, saved, { moves: [{ name, x, y, size: [] }], bends: [] });
  assert.ok(withMove('P', 420, BELOW_FENCE).saying.includes(ASPETTI_MOVED));
  assert.deepEqual(withMove('B', 21, BELOW_FENCE).saying.filter((line) => line.includes('quanto')), [ASPETTI_MOVED, 'moved: quanto aspetti.B, in a provisional place with its block']);
  const cleared = withMove('quanto aspetti', 600, 400);
  assert.deepEqual([boxOf(cleared.positions, 'quanto aspetti.B').x, cleared.saying.filter((line) => line.includes('quanto'))], [600, []]);
});

test('a block under what the room for a name asked by the command reaches comes down, also when a person of the block of that name stands beyond it', () => {
  const text = textOf(titled('la strada', 'subgraph F["the store keeps every night of the year"]', 'A["ticket"]', 'end', 'P["tu"]:::persona'), titled('quanto aspetti', 'B["one week"]'));
  const strada = (line) => ({ block: 'la strada', ...line });
  const aspetti = { block: 'quanto aspetti', x: 330, y: 130, width: 120, height: 54.5 };
  const saved = [
    strada({ x: -600, y: 60, width: 1360, height: 140 }), strada({ name: 'F', kind: 'fence', x: -600, y: 60, width: 500, height: 140 }),
    strada({ name: 'A', kind: 'card', x: -576, y: 110, width: 120, height: 54.5 }), strada({ name: 'P', kind: 'person', x: 700, y: 60, width: 60, height: 50 }),
    aspetti, { ...aspetti, name: 'B', kind: 'card' },
  ];
  assert.deepEqual(drawn(text, saved).saying, []);
  const { saying, positions } = drawn(text, saved, { moves: [{ name: 'F', x: 20, y: 60, size: [200, 140] }], bends: [] });
  assert.ok(saying.includes(ASPETTI_MOVED) && boxOf(positions, 'quanto aspetti.B').y > bottom(boxOf(positions, 'la strada.F')), saying.join('\n'));
});

test('what stands beside a fence whose name grew makes room for it also when the command places that fence: put back where it stood, it stands over nothing', () => {
  const text = (name) => textOf(['flowchart TB', `subgraph L["${name}"]`, 'A["row"]', 'end', `subgraph R["${name}"]`, 'B["row"]', 'end']);
  const saved = [
    { name: 'L', kind: 'fence', x: 20, y: 20, width: 260, height: 130 }, { name: 'A', kind: 'card', x: 44, y: 70, width: 100, height: 54.5 },
    { name: 'R', kind: 'fence', x: 320, y: 20, width: 260, height: 130 }, { name: 'B', kind: 'card', x: 344, y: 70, width: 100, height: 54.5 },
  ];
  assert.deepEqual(drawn(text('shop'), saved).saying, []);
  const { positions } = drawn(text('the store keeps every night of the year'), saved, { moves: [{ name: 'R', x: 320, y: 20, size: [] }], bends: [] });
  const [left, right] = ['L', 'R'].map((name) => boxOf(positions, name));
  assert.equal(right.x, 320);
  assert.ok(left.width > 300 && left.x + left.width <= right.x, JSON.stringify({ left, right }));
});

test('a block that comes down for the name of a fence above brings its legend, which the page does not measure, over nothing: the next block comes down below it', () => {
  const near = coveredAbove(104, 182 + blockTitleRoom('quanto aspetti'));
  const text = `${near.text.replace('B["one week"]', 'B["one week"]\nk["plum: the store"]:::legend')}\n${['```mermaid', ...titled('review', 'C["yes"]'), '```', ''].join('\n')}`;
  const { y } = near.saved.at(-1);
  const legend = { block: 'quanto aspetti', kind: 'legend', names: ['quanto aspetti.k'], x: 20, y: y + 54.5 + 40, width: 200, height: 26 };
  const review = { block: 'review', x: 20, y: bottom(legend) + blockTitleRoom('review') + 10, width: 80, height: 54.5 };
  const saved = [...near.saved.map((line) => (line.block === 'quanto aspetti' && line.name === undefined ? { ...line, width: 200, height: bottom(legend) - y } : line)), legend, review, { ...review, name: 'C', kind: 'card' }];
  const { positions, saying } = drawn(text, saved);
  const legendNow = positions.find(({ kind }) => kind === 'legend');
  assert.ok(legendNow.y > legend.y && boxOf(positions, 'review.C').y - blockTitleRoom('review') >= legendNow.y + 26, JSON.stringify(positions));
  assert.ok(saying.includes(ASPETTI_MOVED.replace('quanto aspetti', 'review')), saying.join('\n'));
});

test('a block grown over by the one above comes down onto the next, which comes down too', () => {
  const { text, saved } = besidePerson({ words: TALL });
  const third = [`${text}\n${['```mermaid', ...titled('review', 'C["yes"]'), '```', ''].join('\n')}`, [
    ...saved, ...[{}, { name: 'C', kind: 'card' }].map((line) => ({ block: 'review', x: 20, y: BELOW_FENCE + 54.5 + 40 + blockTitleRoom('review'), width: 80, height: 54.5, ...line })),
  ]];
  const { positions, saying } = drawn(...third);
  assert.ok(boxOf(positions, 'review.C').y - blockTitleRoom('review') >= bottom(boxOf(positions, 'quanto aspetti.B')) + 40, JSON.stringify(positions));
  assert.deepEqual(saying.filter((line) => line.startsWith('moved:')), [ASPETTI_MOVED, ASPETTI_MOVED.replace('quanto aspetti', 'review')]);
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
    && /fix --move "quanto aspetti\.W" [\d.]+ [\d.]+, not the check:\n- cards "ticket" and "one week" overlap/.test(error.message));
});

test('the title of a block is a mark of its block: a thing of another under it is refused as two cards that overlap', () => {
  const markdown = textOf(titled('in cima', 'A["one"]'), titled('la strada', 'C["ticket"]', 'D["piece"]', 'C --> D'));
  const { positions } = drawn(markdown);
  const a = boxOf(positions, 'in cima.A');
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'la strada.C', x: a.x, y: bottom(a) + 5, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && /\n- title "la strada" and card "one" overlap/.test(error.message));
});

test('a title covered because a --move of this launch moved things of its block is refused by that --move, not by the text', () => {
  const markdown = textOf(titled('in cima', 'A["one"]'), titled('la strada', 'C["ticket"]', 'D["piece"]', 'C --> D'));
  const { positions } = drawn(markdown);
  const a = boxOf(positions, 'in cima.A');
  const [x, y] = [a.x, bottom(a) + 5];
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'la strada.C', x, y, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && error.message.startsWith(`holo did not save t.svg; fix --move "la strada.C" ${x} ${y}, not the check:\n- title "la strada" and card "one" overlap`), 'no refusal by the --move');
});

test('a thing put by a --move over the caption of a person alone is refused as over the person, by that --move', () => {
  const markdown = textOf(['flowchart TB', 'P["padrone"]:::persona', 'F["pompiere"]', 'P --> F']);
  const { positions } = drawn(markdown);
  const person = boxOf(positions, 'P');
  const [x, y] = [person.x + 40, person.y];
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'F', x, y, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && new RegExp(`; fix --move F ${x} ${y}, not the check:\\n- (person "padrone" and card "pompiere"|card "pompiere" and person "padrone") overlap$`).test(error.message));
});

test('a block moved over another, its person under the title of that one, is refused by that --move, naming the person, not the text', () => {
  const markdown = textOf(titled('quanto aspetti', 'W["one week"]'), titled('la strada', 'T["tu"]:::persona', 'C["ticket"]', 'T --> C'));
  const { positions } = drawn(markdown);
  const week = boxOf(positions, 'quanto aspetti.W');
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'la strada', x: week.x, y: week.y - 60, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && /fix --move "la strada" [\d.]+ -?[\d.]+, not the check:\n(- [^\n]*\n)*- title "quanto aspetti" and person "tu" overlap\n/.test(error.message)
    && !/title "quanto aspetti" and text "tu"/.test(error.message));
});

test('a title crossed by an arrow of a block moved over it is refused by that --move, not by the text', () => {
  const markdown = textOf(['---', 'title: la strada', '---', 'flowchart LR', 'T["tu"]', 'C["ticket"]', 'T -->|goes a long way across| C'], titled('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const [week, tu] = [boxOf(positions, 'quanto aspetti.W'), boxOf(positions, 'la strada.T')];
  const [x, y] = [week.x - tu.width - 8, week.y - 33 - blockTitleRoom('la strada')];
  assert.throws(() => drawn(markdown, positions, { moves: [{ name: 'la strada', x, y, size: [] }], bends: [] }), (error) => error instanceof Refusal
    && /fix --move "la strada" -?[\d.]+ -?[\d.]+, not the check:\n(- [^\n]*\n)*- arrow from "la strada\.T" to "la strada\.C" labelled "goes a long way across" passes over title "quanto aspetti"/.test(error.message));
});

test('a title covered because a --bend of this launch widened its block is refused by that --bend, not by the text', () => {
  const markdown = textOf(titled('in cima', 'A["one"]'), titled('la strada', 'C["ticket"]', 'D["piece"]', 'C --> D'));
  const { positions } = drawn(markdown);
  const [a, c] = ['in cima.A', 'la strada.C'].map((name) => boxOf(positions, name));
  const bends = [{ from: 'la strada.C', to: 'la strada.D', label: undefined, points: [[a.x + 100, c.y - 100]] }];
  assert.throws(() => drawn(markdown, positions, { moves: [], bends }), (error) => error instanceof Refusal
    && error.message.startsWith('holo did not save t.svg; fix the bends of the arrow (--bend "la strada.C" "la strada.D" <x>,<y> ...), not the check:\n- title "la strada" and card "one" overlap'));
});

test('a refusal that comes from positions saved says the --move to give with the whole name in quotes, as it can be pasted', () => {
  const markdown = textOf(titled('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titled('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const a = boxOf(positions, 'la strada.A');
  const overlapped = positions.map((line) => (line.name === 'la strada.B' ? { ...line, x: a.x, y: a.y } : line));
  assert.throws(() => drawn(markdown, overlapped), (error) => error instanceof Refusal
    && error.message.startsWith('holo did not save t.svg; fix the position of la strada.A (--move "la strada.A" <x> <y>) or the position of la strada.B (--move "la strada.B" <x> <y>), not the check:\n'));
});

test('an arrow of a block bent over the title of another is refused, by the bend that brought it', () => {
  const markdown = textOf(titled('in cima', 'A["one"]', 'E["two"]', 'A --> E'), titled('la strada', 'C["ticket"]'));
  const { drawing, positions } = drawn(markdown);
  const title = textNamed(drawing, 'la strada');
  const over = [boxOf(positions, 'in cima.A').x + 10, title.y + title.height / 2];
  assert.throws(() => drawn(markdown, positions, { moves: [], bends: [{ from: 'in cima.A', to: 'in cima.E', label: undefined, points: [over] }] }), (error) => error instanceof Refusal
    && /fix the bends of the arrow \(--bend "in cima\.A" "in cima\.E" [^\n]*, not the check:\n- arrow from "in cima\.A" to "in cima\.E" passes over title "la strada"/.test(error.message));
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

// The line of where the block titled `title` stands, as the page saves it: its block and its box, no kind.
const placeOf = (positions, title) => positions.find(({ block, kind }) => block === title && kind === undefined);
test('a block beside what the name of a fence brings down, within the box its block takes then, comes down below that box, though nothing stands over it', () => {
  const near = coveredAbove(104, 182 + blockTitleRoom('quanto aspetti'));
  const saved = near.saved.map((line) => (line.block === 'quanto aspetti' ? { ...line, x: 400 } : line.name === undefined ? { ...line, width: 640 } : line));
  const cashier = { block: 'la strada', name: 'R', kind: 'card', x: 540, y: 60, width: 120, height: 54.5 };
  const { positions, saying } = drawn(near.text.replace('A["ticket"]\nend', 'A["ticket"]\nend\nR["row"]'), [...saved, cashier]);
  const [fence, card] = ['la strada.F', 'quanto aspetti.B'].map((name) => boxOf(positions, name));
  assert.deepEqual([card.x, card.y - blockTitleRoom('quanto aspetti') >= bottom(fence) && bottom(fence) > 182], [400, true], JSON.stringify({ fence, card }));
  assert.ok(saying.includes(ASPETTI_MOVED), saying.join('\n'));
});

const moveBlock = (name, x, y, size = []) => ({ moves: [{ name, x, y, size }], bends: [] });

test('a block the command puts somewhere, which the words of the block above would have brought down, stands there and is not said moved', () => {
  const text = (words) => textOf(titled('la strada', `A["${words}"]`), titled('quanto aspetti', 'B["one week"]'));
  const { positions: saved } = drawn(text('ticket'));
  const tall = text('ticket<br>two<br>three<br>four<br>five');
  assert.ok(drawn(tall, saved).saying.includes(ASPETTI_MOVED));
  const { positions, saying } = drawn(tall, saved, moveBlock('quanto aspetti', 600, 400));
  assert.deepEqual([placeOf(positions, 'quanto aspetti').x, placeOf(positions, 'quanto aspetti').y], [600, 400 + blockTitleRoom('quanto aspetti')]);
  assert.deepEqual(saying.filter((line) => line.startsWith('moved:')), []);
});

test('--move with the title of a block puts the block, its title with it, where said, and takes along its things, its legend and the bends of its arrows; the rest of the page stays and nothing is said of the move', () => {
  const markdown = textOf(titled('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titled('quanto aspetti', 'W["one week"]'));
  const { positions: first } = drawn(markdown);
  const { positions: bent } = drawn(markdown, first, { moves: [], bends: [{ from: 'la strada.A', to: 'B', label: undefined, points: [[400, 90]] }] });
  const before = placeOf(bent, 'la strada');
  const { positions: moved, saying } = drawn(markdown, bent, moveBlock('la strada', 300, 500));
  const [dx, dy] = [300 - before.x, 500 + blockTitleRoom('la strada') - before.y];
  const carried = (line) => (line.bends !== undefined ? { ...line, bends: line.bends.map(([x, y]) => [x + dx, y + dy]) } : { ...line, x: line.x + dx, y: line.y + dy });
  const ofBlock = (positions, title) => positions.filter(({ block }) => block === title);
  assert.deepEqual(ofBlock(moved, 'la strada'), ofBlock(bent, 'la strada').map(carried));
  assert.deepEqual(ofBlock(moved, 'quanto aspetti'), ofBlock(bent, 'quanto aspetti'));
  assert.deepEqual(saying, []);
  const again = drawn(markdown, moved);
  assert.deepEqual([again.positions, again.saying], [moved, []]);
});

test('--move with the title of a block puts the corner of its title and its things where it says, whatever the labels of its arrows and its legend stand beyond: a flowchart in LR, in RL, with a legend, and a sequence, a timeline, a chart', () => {
  const arrows = ['tu["tu"]:::persona', 'A["chiedi"]', 'B["leggi"]', 'tu -->|scrive una richiesta molto lunga davvero lunghissima| A', 'A -->|passa la palla a chi legge con calma tutto quanto| B',
    'B -->|torna indietro con le domande che restano aperte| tu', 'classDef persona fill:#fde7c8'];
  const blocks = {
    sopra: (direction) => ['---', 'title: sopra', '---', `flowchart ${direction}`, ...arrows],
    'con legenda': () => ['---', 'title: con legenda', '---', 'flowchart LR', 'k1["blu: lo tiene il fornitore"]:::legend', ...arrows, 'classDef legend fill:#1f4e8c'],
    'chi parla': () => ['---', 'title: chi parla', '---', 'sequenceDiagram', 'participant A as tu', 'participant B as Claude', 'A->>B: chiede', 'B->>A: risponde'],
    quando: () => ['---', 'title: quando', '---', 'timeline', 'ott : uno', 'nov : due'],
    'il grafico': () => ['---', 'title: il grafico', '---', 'xychart-beta', 'x-axis [ott, nov]', 'y-axis 0 --> 10', 'bar [2, 7]'],
  };
  const scenes = [['sopra', 'LR'], ['sopra', 'RL'], ['con legenda', 'LR'], ['chi parla'], ['quando'], ['il grafico']];
  for (const [title, direction] of scenes) {
    const markdown = textOf(blocks[title](direction), titled('sotto', 'W["one week"]'));
    const { positions: first } = drawn(markdown);
    const { drawing, positions } = drawn(markdown, first, moveBlock(title, 400, 450));
    const things = positions.filter(({ block, kind }) => block === title && kind !== undefined);
    if (things.length === 0) things.push(placeOf(positions, title)); // a chart has no thing of its own
    const written = textNamed(drawing, title);
    assert.deepEqual([written.x, Math.min(...things.map(({ x }) => x))], [400, 400], `${title} ${direction}: title and things across the page`);
    assert.equal(written.y, 450, `${title} ${direction}: the title down the page`);
  }
});

test('a label that stands left of the first column, with a legend, takes no room left of the page: the block starts where the page does, as the block below it', () => {
  const arrows = ['tu["tu"]:::persona', 'A["chiedi"]', 'B["leggi"]', 'tu -->|scrive una richiesta molto lunga davvero lunghissima| A', 'A -->|passa la palla a chi legge con calma tutto quanto| B',
    'B -->|torna indietro con le domande che restano aperte| tu', 'classDef persona fill:#fde7c8'];
  const withLegend = ['---', 'title: con legenda', '---', 'flowchart LR', 'k1["blu: lo tiene il fornitore"]:::legend', ...arrows, 'classDef legend fill:#1f4e8c'];
  const { positions, drawing } = drawn(textOf(withLegend, titled('sotto', 'W["one week"]')));
  const [above, below] = ['con legenda', 'sotto'].map((title) => placeOf(positions, title));
  assert.equal(below.x, ORIGIN);
  assert.ok(above.x >= ORIGIN && above.x < ORIGIN + 1, `the block starts at ${above.x}`);
  assert.ok(Math.min(...drawing.elements.filter(({ type }) => type === 'text').map(({ x }) => x)) >= 0, 'a word left of the page');
  assert.ok(placeOf(drawn(textOf(withLegend)).positions, 'con legenda').x >= ORIGIN, 'alone');
});

test('a block moved beside another stays beside it when it grows: the one after it in the text moves aside as much as it needs, and is not brought down', () => {
  const twoBlocks = (...strada) => textOf(titled('la strada', 'A["ticket"]', ...strada), titled('quanto aspetti', 'W["one week"]'));
  const { positions: first } = drawn(twoBlocks());
  const strada = placeOf(first, 'la strada');
  const { positions: beside } = drawn(twoBlocks(), first, moveBlock('quanto aspetti', strada.x + strada.width + 100, strada.y - blockTitleRoom('la strada')));
  const wait = placeOf(beside, 'quanto aspetti');
  assert.deepEqual([wait.x, wait.y], [strada.x + strada.width + 100, strada.y]);
  const { positions: grown, saying } = drawn(twoBlocks('B["piece"]', 'C["review"]', 'A --> B', 'A --> C'), beside);
  const [stradaNow, waitNow] = ['la strada', 'quanto aspetti'].map((title) => placeOf(grown, title));
  assert.ok(stradaNow.width > strada.width, JSON.stringify(stradaNow));
  assert.deepEqual([waitNow.x, waitNow.y], [stradaNow.x + stradaNow.width + 40, wait.y]);
  assert.deepEqual(saying.filter((line) => !line.startsWith('new:')), ['moved: quanto aspetti, in a provisional place so the blocks before it have room']);
});

test('a block moved over another is refused as two cards that overlap, by the --move that put it there; nothing is saved', () => {
  const markdown = textOf(titled('la strada', 'A["ticket"]'), titled('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const { x, y } = placeOf(positions, 'la strada');
  const over = y - blockTitleRoom('la strada');
  assert.throws(() => drawn(markdown, positions, moveBlock('quanto aspetti', x, over)), (error) => error instanceof Refusal
    && error.message.startsWith(`holo did not save t.svg; fix --move "quanto aspetti" ${x} ${over}, not the check:\n`)
    && /\n- (cards "ticket" and "one week" overlap|title "la strada" and card "one week" overlap)/.test(error.message), 'no refusal');
});

test('a block not in the drawing before, or in none, is put where --move says too', () => {
  const markdown = textOf(titled('la strada', 'A["ticket"]'), titled('quanto aspetti', 'W["one week"]'));
  const room = blockTitleRoom('quanto aspetti');
  const { positions: firstDrawing } = drawn(markdown, undefined, moveBlock('quanto aspetti', 600, 30));
  assert.deepEqual([placeOf(firstDrawing, 'quanto aspetti').x, placeOf(firstDrawing, 'quanto aspetti').y], [600, 30 + room]);
  const { positions: alone } = drawn(textOf(titled('la strada', 'A["ticket"]')));
  const { positions: added, saying } = drawn(markdown, alone, moveBlock('quanto aspetti', 600, 30));
  assert.deepEqual([placeOf(added, 'quanto aspetti').x, placeOf(added, 'quanto aspetti').y], [600, 30 + room]);
  assert.deepEqual(saying.map((line) => line.split(',')[0]), ['new: quanto aspetti.W']);
});

test('a name that is the title of a block and a name of a thing is refused with the whole names of the things; a size is refused to a block', () => {
  const markdown = textOf(titled('A', 'B["ticket"]'), titled('la strada', 'A["piece"]'));
  const { positions } = drawn(markdown);
  assert.throws(() => drawn(markdown, positions, moveBlock('A', 500, 500)), (error) => error instanceof Refusal
    && error.message === 'draw.mjs did not move anything: "A" is the title of a block and a name of a thing: name the thing as one of "la strada.A", or give the block another title');
  assert.throws(() => drawn(markdown, positions, moveBlock('la strada', 500, 500, [300])), (error) => error instanceof Refusal
    && error.message === 'draw.mjs did not move anything: "la strada" is a block: it takes x and y');
});
