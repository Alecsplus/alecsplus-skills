// Drawn again, what grows in a block brings down the blocks below it as much as it needs, and each block brought down is said moved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockTitleRoom } from './holo.mjs';
import { Refusal } from './refusals.mjs';
import { ASPETTI_MOVED, bottom, titledFlowchart } from './blocks-for-tests.mjs';
import { drawn, placeOf } from './pages-for-tests.mjs';
import { stradaPageText as textOf } from './texts-for-tests.mjs';

// A page of two blocks, the first a fence with a name of two lines, the second its card at `below`, and the lines of a drawing before that put the card of the fence at `top`.
function coveredAbove(top, below) {
  const text = textOf(titledFlowchart('la strada', 'subgraph F["the store keeps<br>every night"]', 'A["ticket"]', 'end'), titledFlowchart('quanto aspetti', 'B["one week"]'));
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
  const [fence, card] = ['la strada.F', 'quanto aspetti.B'].map((name) => placeOf(again, name));
  assert.ok(card.y - titleRoom >= bottom(fence) && bottom(fence) > 182, JSON.stringify({ fence, card }));
  assert.deepEqual(again.saying.filter((line) => line.startsWith('moved: quanto')), ['moved: quanto aspetti, in a provisional place so the blocks before it have room']);
  const far = coveredAbove(104, 400);
  const still = drawn(far.text, far.saved);
  assert.equal(placeOf(still, 'quanto aspetti.B').y, 400);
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
  const move = { name: 'B', x: 21, y: near.saved.at(-1).y, size: [] };
  const { positions, saying } = drawn(near.text, near.saved, { moves: [move], bends: [] });
  const [fence, card] = ['la strada.F', 'quanto aspetti.B'].map((name) => placeOf({ positions }, name));
  assert.equal(card.x, 21);
  assert.ok(card.y - blockTitleRoom('quanto aspetti') >= bottom(fence) && Number.isInteger(card.y - move.y), JSON.stringify({ fence, card, move }));
  assert.deepEqual(saying.filter((line) => line.includes('quanto')), [
    'moved: quanto aspetti, in a provisional place so the blocks before it have room', 'moved: quanto aspetti.B, in a provisional place with its block',
  ]);
  const two = [near.text.replace('B["one week"]', 'B["one week"]\nC["review"]'), [...near.saved, { ...near.saved.at(-1), name: 'quanto aspetti.C', x: 160 }]];
  assert.throws(() => drawn(...two, { moves: [{ ...move, x: 50 }], bends: [] }), (error) => error instanceof Refusal && error.message.includes(`--move "quanto aspetti.B" 50 ${move.y},`));
});

test('a block new on the page, below one that makes room, is said new and not moved, but for what the command places in it', () => {
  const near = coveredAbove(104, 182 + blockTitleRoom('quanto aspetti'));
  const text = `${near.text}\n${['```mermaid', ...titledFlowchart('review', 'C["yes"]'), '```', ''].join('\n')}`;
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
  assert.ok(placeOf({ positions }, 'quanto aspetti.B').y - blockTitleRoom('quanto aspetti') >= bottom(placeOf({ positions }, 'la strada.F')), JSON.stringify(positions));
});

test('the bends the command gives an arrow of a block that makes room come along with it', () => {
  const near = coveredAbove(104, 182 + blockTitleRoom('quanto aspetti'));
  const { y } = near.saved.at(-1);
  const text = near.text.replace('B["one week"]', 'B["one week"]\nC["review"]\nB --> C');
  const saved = [...near.saved, { ...near.saved.at(-1), name: 'quanto aspetti.C', y: y + 200 }];
  const { positions } = drawn(text, saved, { moves: [], bends: [{ from: 'B', to: 'C', points: [[200, y + 120]] }] });
  const [card, arrow] = [placeOf({ positions }, 'quanto aspetti.B'), positions.find(({ kind }) => kind === 'arrow')];
  assert.ok(card.y > y);
  assert.deepEqual(arrow.bends, [[200, y + 120 + card.y - y]]);
});

// A page of two blocks, the first a fence `name` with the card A of `words` and, put beside the second block, a person; and the lines of a drawing before in which the
// name of the fence and the words of the card took one line, with the second block 40 px below the fence and beside the person.
const FENCE_BOTTOM = 60 + 140;
const BELOW_FENCE = FENCE_BOTTOM + 40 + blockTitleRoom('quanto aspetti');
function besidePerson({ name = 'shop', words = 'ticket' } = {}) {
  const text = textOf(titledFlowchart('la strada', `subgraph F["${name}"]`, `A["${words}"]`, 'end', 'P["tu"]:::persona'), titledFlowchart('quanto aspetti', 'B["one week"]'));
  const strada = (line) => ({ block: 'la strada', ...line });
  const aspetti = (line) => ({ block: 'quanto aspetti', x: 20, y: BELOW_FENCE, width: 120, height: 54.5, ...line });
  const saved = [
    strada({ x: 20, y: 60, width: 440, height: BELOW_FENCE - 10 }), strada({ name: 'F', kind: 'fence', x: 20, y: 60, width: 260, height: 140 }),
    strada({ name: 'A', kind: 'card', x: 44, y: 110, width: 120, height: 54.5 }), strada({ name: 'P', kind: 'person', x: 400, y: BELOW_FENCE, width: 60, height: 50 }),
    aspetti({}), aspetti({ name: 'B', kind: 'card' }),
  ];
  return { text, saved };
}
const TALL = 'row<br>row<br>row<br>row<br>row<br>row';

test('a block below what grew in the block above comes down also when a person of that one stands beside it, whether what grew is the name of a fence or the words of a card; the person stays, and the next drawing changes nothing', () => {
  const titleRoom = blockTitleRoom('quanto aspetti');
  for (const grown of [{ name: 'the store keeps<br>every night<br>of the year<br>for the shop' }, { words: TALL }]) {
    const { text, saved } = besidePerson(grown);
    const { positions, saying } = drawn(text, saved);
    const [fence, card, person] = ['la strada.F', 'quanto aspetti.B', 'la strada.P'].map((name) => placeOf({ positions }, name));
    assert.ok(bottom(fence) > BELOW_FENCE - titleRoom, 'the fence reaches the title below');
    const gap = card.y - titleRoom - bottom(fence);
    assert.ok(gap >= 80 && gap < 81, `${gap} px between the fence and the title`);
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
  assert.deepEqual([placeOf(cleared, 'quanto aspetti.B').x, cleared.saying.filter((line) => line.includes('quanto'))], [600, []]);
});

test('a block under what the room for a name asked by the command reaches comes down, also when a person of the block of that name stands beyond it', () => {
  const text = textOf(titledFlowchart('la strada', 'subgraph F["the store keeps every night of the year"]', 'A["ticket"]', 'end', 'P["tu"]:::persona'), titledFlowchart('quanto aspetti', 'B["one week"]'));
  const strada = (line) => ({ block: 'la strada', ...line });
  const aspetti = { block: 'quanto aspetti', x: 330, y: 130, width: 120, height: 54.5 };
  const saved = [
    strada({ x: -600, y: 60, width: 1360, height: 140 }), strada({ name: 'F', kind: 'fence', x: -600, y: 60, width: 500, height: 140 }),
    strada({ name: 'A', kind: 'card', x: -576, y: 110, width: 120, height: 54.5 }), strada({ name: 'P', kind: 'person', x: 700, y: 60, width: 60, height: 50 }),
    aspetti, { ...aspetti, name: 'B', kind: 'card' },
  ];
  assert.deepEqual(drawn(text, saved).saying, []);
  const { saying, positions } = drawn(text, saved, { moves: [{ name: 'F', x: 20, y: 60, size: [200, 140] }], bends: [] });
  assert.ok(saying.includes(ASPETTI_MOVED) && placeOf({ positions }, 'quanto aspetti.B').y > bottom(placeOf({ positions }, 'la strada.F')), saying.join('\n'));
});

test('what stands beside a fence whose name grew makes room for it also when the command places that fence: put back where it stood, it stands over nothing', () => {
  const text = (name) => textOf(['flowchart TB', `subgraph L["${name}"]`, 'A["row"]', 'end', `subgraph R["${name}"]`, 'B["row"]', 'end']);
  const saved = [
    { name: 'L', kind: 'fence', x: 20, y: 20, width: 260, height: 130 }, { name: 'A', kind: 'card', x: 44, y: 70, width: 100, height: 54.5 },
    { name: 'R', kind: 'fence', x: 320, y: 20, width: 260, height: 130 }, { name: 'B', kind: 'card', x: 344, y: 70, width: 100, height: 54.5 },
  ];
  assert.deepEqual(drawn(text('shop'), saved).saying, []);
  const { positions } = drawn(text('the store keeps every night of the year'), saved, { moves: [{ name: 'R', x: 320, y: 20, size: [] }], bends: [] });
  const [left, right] = ['L', 'R'].map((name) => placeOf({ positions }, name));
  assert.equal(right.x, 320);
  assert.ok(left.width > 300 && left.x + left.width <= right.x, JSON.stringify({ left, right }));
});

test('a block that comes down for the name of a fence above brings its legend, which the page does not measure, over nothing: the next block comes down below it', () => {
  const near = coveredAbove(104, 182 + blockTitleRoom('quanto aspetti'));
  const text = `${near.text.replace('B["one week"]', 'B["one week"]\nk["plum: the store"]:::legend')}\n${['```mermaid', ...titledFlowchart('review', 'C["yes"]'), '```', ''].join('\n')}`;
  const { y } = near.saved.at(-1);
  const legend = { block: 'quanto aspetti', kind: 'legend', names: ['quanto aspetti.k'], x: 20, y: y + 54.5 + 40, width: 200, height: 26 };
  const review = { block: 'review', x: 20, y: bottom(legend) + blockTitleRoom('review') + 10, width: 80, height: 54.5 };
  const saved = [...near.saved.map((line) => (line.block === 'quanto aspetti' && line.name === undefined ? { ...line, width: 200, height: bottom(legend) - y } : line)), legend, review, { ...review, name: 'C', kind: 'card' }];
  const { positions, saying } = drawn(text, saved);
  const legendNow = positions.find(({ kind }) => kind === 'legend');
  assert.ok(legendNow.y > legend.y && placeOf({ positions }, 'review.C').y - blockTitleRoom('review') >= legendNow.y + 26, JSON.stringify(positions));
  assert.ok(saying.includes(ASPETTI_MOVED.replace('quanto aspetti', 'review')), saying.join('\n'));
});

test('a block grown over by the one above comes down onto the next, which comes down too', () => {
  const { text, saved } = besidePerson({ words: TALL });
  const third = [`${text}\n${['```mermaid', ...titledFlowchart('review', 'C["yes"]'), '```', ''].join('\n')}`, [
    ...saved, ...[{}, { name: 'C', kind: 'card' }].map((line) => ({ block: 'review', x: 20, y: BELOW_FENCE + 54.5 + 40 + blockTitleRoom('review'), width: 80, height: 54.5, ...line })),
  ]];
  const { positions, saying } = drawn(...third);
  assert.ok(placeOf({ positions }, 'review.C').y - blockTitleRoom('review') >= bottom(placeOf({ positions }, 'quanto aspetti.B')) + 80, JSON.stringify(positions));
  assert.deepEqual(saying.filter((line) => line.startsWith('moved:')), [ASPETTI_MOVED, ASPETTI_MOVED.replace('quanto aspetti', 'review')]);
});

test('a block whose things a --move put inside the block above, its title with them, does not come down when nothing grew, and comes down as much as the block above grew', () => {
  const twoBlocks = (says, ...strada) => textOf(titledFlowchart('la strada', 'A["ticket"]', 'Z["far"]', ...strada), titledFlowchart('quanto aspetti', 'W["one week"]', 'C["review"]', 'W --> C'))
    .replace('Says: a ticket goes down the strada', `Says: ${says}`);
  const { positions: first } = drawn(twoBlocks('a ticket goes down the strada'));
  const ticket = placeOf({ positions: first }, 'la strada.A');
  const besideTicket = (name, by, y = ticket.y) => ({ name, x: ticket.x + ticket.width + by, y, size: [] });
  const { positions: beside } = drawn(twoBlocks('a ticket goes down the strada'), first, {
    moves: [besideTicket('Z', 400), besideTicket('W', 80), besideTicket('C', 80, ticket.y + placeOf({ positions: first }, 'quanto aspetti.C').y - placeOf({ positions: first }, 'quanto aspetti.W').y)], bends: [],
  });
  const { positions: again, saying } = drawn(twoBlocks('a ticket waits on the strada'), beside);
  assert.deepEqual([again, saying], [beside, []]);
  const { positions: grown } = drawn(twoBlocks('a ticket waits on the strada', 'B["piece"]', 'A --> B'), beside);
  const lowestOf = (positions) => Math.max(...positions.filter(({ block }) => block === 'la strada').map(bottom));
  assert.equal(placeOf({ positions: grown }, 'quanto aspetti.W').y - placeOf({ positions: beside }, 'quanto aspetti.W').y, lowestOf(grown) - lowestOf(beside));
  assert.equal(placeOf({ positions: grown }, 'quanto aspetti.C').y - placeOf({ positions: beside }, 'quanto aspetti.C').y, lowestOf(grown) - lowestOf(beside));
});

test('a block beside what the name of a fence brings down, within the box its block takes then, comes down below that box, though nothing stands over it', () => {
  const near = coveredAbove(104, 182 + blockTitleRoom('quanto aspetti'));
  const saved = near.saved.map((line) => (line.block === 'quanto aspetti' ? { ...line, x: 400 } : line.name === undefined ? { ...line, width: 640 } : line));
  const cashier = { block: 'la strada', name: 'R', kind: 'card', x: 540, y: 60, width: 120, height: 54.5 };
  const { positions, saying } = drawn(near.text.replace('A["ticket"]\nend', 'A["ticket"]\nend\nR["row"]'), [...saved, cashier]);
  const [fence, card] = ['la strada.F', 'quanto aspetti.B'].map((name) => placeOf({ positions }, name));
  assert.deepEqual([card.x, card.y - blockTitleRoom('quanto aspetti') >= bottom(fence) && bottom(fence) > 182], [400, true], JSON.stringify({ fence, card }));
  assert.ok(saying.includes(ASPETTI_MOVED), saying.join('\n'));
});
