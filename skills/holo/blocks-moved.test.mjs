// What a drawing says when the command puts a whole block somewhere (--move with its title) in the launch in which its text changed: of each
// thing that does not stand where the block saved, carried rigid with its corner there, would have it, and of no other. And what
// --move with the title of a block does: where the block and what is of it stand, what that does to the other blocks, and when it is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockTitleRoom } from './holo.mjs';
import { Refusal } from './refusals.mjs';
import { ORIGIN } from './thing-room.mjs';
import { ASPETTI_MOVED, titledFlowchart } from './blocks-for-tests.mjs';
import { drawn, moving, placeOf, wordNamed } from './pages-for-tests.mjs';
import { stradaPageText as textOf } from './texts-for-tests.mjs';

// A holo text of the block `uno`, of the lines `lines`, and of another below it.
const pageOf = (...lines) => ['Says: a ticket goes down the strada', '', 'Sources:', '- SKILL.md:9', '',
  '```mermaid', '---', 'title: uno', '---', ...lines, '```', '', '```mermaid', '---', 'title: due', '---', 'flowchart TB', 'Z["other"]', '```', ''].join('\n');
// The text `after` drawn from the drawing of the text `before`, with the block `uno` put at (300, 400).
const [X, Y] = [300, 400];
const movedAfter = (before, after, ...moves) => {
  const { positions: saved } = drawn(before);
  return { saved, ...drawn(after, saved, moving(['uno', X, Y], ...moves)) };
};
// The lines a drawing says of the block `uno`, each up to its provisional place or its size.
const saidOfUno = ({ saying }) => saying.filter((line) => line.includes(' uno.'));
const WITH_ROOM = 'in a provisional place so what is new or grew has room';

test('with a block moved, a card at its corner that grew stays there and is said wider alone; the ones it no longer stands over are said moved for the room; with nothing grown no line is said', () => {
  const flow = (words) => pageOf('flowchart TB', `A["${words}"]`, 'B["two rows of words"]', 'A --> B');
  const { positions, saying } = movedAfter(flow('row'), flow('row with very many more words than before'));
  const a = placeOf({ positions }, 'uno.A');
  assert.deepEqual([a.x, a.y], [X, Y + blockTitleRoom('uno')]);
  assert.deepEqual(saying, [`wider: uno.A, ${a.width} px so its words fit`, `moved: uno.B, ${WITH_ROOM}`]);
  assert.deepEqual(movedAfter(flow('row'), flow('row')).saying, []);
});

test('with a block moved, what stands elsewhere since a fence at its corner grew for its name is said moved for that name', () => {
  const flow = (name) => pageOf('flowchart TB', `subgraph F["${name}"]`, 'A["row"]', 'end', 'B["row"]', 'A --> B');
  const drawing = movedAfter(flow('store'), flow('the store that keeps every ticket of every night'));
  const fence = placeOf(drawing, 'uno.F');
  assert.equal(fence.x, X);
  const forName = 'in a provisional place so the name of uno.F has room';
  assert.deepEqual(saidOfUno(drawing), [`wider: uno.F, ${fence.width} px so its words fit`, `moved: uno.A, ${forName}`, `moved: uno.B, ${forName}`]);
});

test('with a block moved, a thing new at its corner is said new, and each one it pushes from there is said moved', () => {
  const drawing = movedAfter(pageOf('flowchart LR', 'A["row"]', 'B["row"]', 'A --> B'), pageOf('flowchart LR', 'N["new"]', 'A["row"]', 'B["row"]', 'N --> A', 'A --> B'));
  assert.deepEqual(saidOfUno(drawing), [`moved: uno.A, ${WITH_ROOM}`, `moved: uno.B, ${WITH_ROOM}`, 'new: uno.N, in a provisional place beside uno.A']);
});

test('with a block moved, what takes the corner of a thing gone from the text is said moved, for what is gone; with every thing gone, only what is new is said', () => {
  const flow = (...lines) => pageOf('flowchart LR', ...lines);
  const all = flow('A["row"]', 'B["row"]', 'C["row"]', 'A --> B', 'B --> C');
  const gone = 'in a provisional place so the block starts where --move puts it, without what is gone';
  assert.deepEqual(saidOfUno(movedAfter(all, flow('B["row"]', 'C["row"]', 'B --> C'))), [`moved: uno.B, ${gone}`, `moved: uno.C, ${gone}`]);
  assert.deepEqual(saidOfUno(movedAfter(all, flow('A["row"]', 'B["row"]', 'A --> B'))), []);
  assert.deepEqual(saidOfUno(movedAfter(all, flow('N["new"]'))), ['new: uno.N, in a provisional place at the bottom']);
});

test('with a block and a fence of it moved, what stands elsewhere only since a new thing takes the corner of the block when the fence is not moved is said moved for what is new, also when the name of the fence takes room where the command puts it', () => {
  const flow = (name, ...more) => pageOf('flowchart TB', `subgraph F["${name}"]`, 'A["row"]', 'B["row"]', 'end', 'K["kept"]', 'L["low"]', 'A --> B', ...more);
  // K leaves the new thing no room at the right of F, but when F, moved, takes its width back; L stands left of F, right of where the new thing goes else.
  const { positions } = drawn(flow('s'), drawn(flow('s')).positions, moving(['uno.K', 190, 80], ['uno.L', -210, 460]));
  const forName = 'in a provisional place so the name of uno.F has room';
  const [widerThanItsName, narrowerThanItsName] = [700, 300];
  for (const width of [widerThanItsName, narrowerThanItsName]) {
    const drawing = drawn(flow('the store that keeps every ticket of every night', 'N["new"]', 'A --> N'), positions, moving(['uno', X, Y], ['uno.F', 540, 1000, width, 300]));
    assert.deepEqual(saidOfUno(drawing).filter((line) => line.startsWith('moved:')), [`moved: uno.A, ${forName}`, `moved: uno.B, ${forName}`, `moved: uno.K, ${forName}`, `moved: uno.L, ${WITH_ROOM}`]);
  }
});

test('with a block moved, the bends of its arrows are of the corner: one that stands left of every card, and stays, says nothing of them', () => {
  const flow = pageOf('flowchart TB', 'A["row"]', 'B["row"]', 'A --> B');
  const { positions } = drawn(flow, drawn(flow).positions, { moves: [], bends: [{ from: 'uno.A', to: 'uno.B', label: undefined, points: [[-90, 120]] }] });
  const again = drawn(flow, positions, moving(['uno', X, Y]));
  assert.deepEqual(again.saying, []);
  assert.deepEqual(again.positions.find(({ kind }) => kind === 'arrow').bends[0][0], X);
  assert.deepEqual(drawn(flow, positions, { ...moving(['uno', X, Y]), bends: [{ from: 'uno.A', to: 'uno.B', label: undefined, points: [] }] }).saying, []);
});

const SEQUENCE = ['participant P as "the shop"', 'participant Q as "the kitchen"', 'P->>Q: one order'];
const MOMENTS = ['a : x', 'b : two', 'c : three'];
const beside = (name, other) => `uno.${name}, in a provisional place beside uno.${other}`;

test('with a sequence moved, a participant that a new one, a note or one gone sets elsewhere from the corner is said moved', () => {
  const sequence = (...lines) => pageOf('sequenceDiagram', ...lines);
  const saidWith = (...lines) => saidOfUno(movedAfter(sequence(...SEQUENCE), sequence(...lines)));
  assert.deepEqual(saidWith(...SEQUENCE), []);
  assert.deepEqual(saidWith('participant N as "new one"', ...SEQUENCE), [`moved: ${beside('P', 'N')}`, `moved: ${beside('Q', 'P')}`, `new: ${beside('N', 'P')}`]);
  assert.deepEqual(saidWith(SEQUENCE[0], 'participant N as "new one"', ...SEQUENCE.slice(1)), [`moved: ${beside('Q', 'N')}`, `new: ${beside('N', 'P')}`]);
  assert.deepEqual(saidWith(...SEQUENCE, 'Note left of P: written on the left'), [`moved: ${beside('P', 'Q')}`, `moved: ${beside('Q', 'P')}`]);
});

test('with a timeline moved, a moment that a new one, one gone or a title sets elsewhere from the corner is said moved', () => {
  const timeline = (...lines) => pageOf('timeline', ...lines);
  const saidWith = (...lines) => saidOfUno(movedAfter(timeline(...MOMENTS), timeline(...lines)));
  assert.deepEqual(saidWith(...MOMENTS), []);
  assert.deepEqual(saidWith('n : new', ...MOMENTS), [`moved: ${beside('a', 'n')}`, `moved: ${beside('b', 'a')}`, `moved: ${beside('c', 'b')}`, `new: ${beside('n', 'a')}`]);
  assert.deepEqual(saidWith(MOMENTS[0], 'n : new', ...MOMENTS.slice(1)), [`moved: ${beside('b', 'n')}`, `moved: ${beside('c', 'b')}`, `new: ${beside('n', 'a')}`]);
  assert.deepEqual(saidWith(...MOMENTS.slice(1)), [`moved: ${beside('b', 'c')}`, `moved: ${beside('c', 'b')}`]);
  assert.deepEqual(saidWith('title the days', ...MOMENTS), [`moved: ${beside('a', 'b')}`, `moved: ${beside('b', 'a')}`, `moved: ${beside('c', 'b')}`]);
});

test('with a timeline moved, a moment that narrowed at its corner is said moved with the ones after it, since its dot goes, and so is the only moment of a timeline, that has none beside it', () => {
  const [wide, narrow] = [['a : an event said in many more words', 'b : two'], ['a : x', 'b : two']].map((lines) => pageOf('timeline', ...lines));
  assert.deepEqual(saidOfUno(movedAfter(wide, narrow)), [`moved: ${beside('a', 'b')}`, `moved: ${beside('b', 'a')}`]);
  const alone = (...title) => pageOf('timeline', ...title, 'a : x');
  assert.deepEqual(saidOfUno(movedAfter(alone(), alone('title the days'))), ['moved: uno.a, in a provisional place in its block']);
});

test('with a sequence moved, a participant whose words shrank is said moved with the ones on its right when the words between it and the one before keep its lifeline away', () => {
  const sequence = (words) => pageOf('sequenceDiagram', 'participant P as "x"', `participant Q as "${words}"`, 'participant R as "the counter"', 'P->>Q: a message of many more words than these', 'Q->>R: go');
  assert.deepEqual(saidOfUno(movedAfter(sequence('the kitchen of the shop'), sequence('x'))), [`moved: ${beside('Q', 'P')}`, `moved: ${beside('R', 'Q')}`]);
});

test('with a timeline or a sequence moved, a `wider:` still tells of who moves for what grew, also when what grew is at the corner; a moment the command puts elsewhere is not said', () => {
  const grown = 'an event said in many more words';
  for (const [first, second] of [[grown, 'two'], ['x', grown], [grown, grown]]) {
    for (const [open, close] of [[[], []], [['section october'], ['section november']]]) {
      const timeline = (one, two) => pageOf('timeline', ...open, `a : ${one}`, `b : ${two}`, ...close, 'c : three');
      const said = saidOfUno(movedAfter(timeline('x', 'two'), timeline(first, second)));
      assert.ok(said.length > 0 && said.every((line) => line.startsWith('wider: ')), said.join('\n'));
    }
  }
  const [shop, ...others] = SEQUENCE;
  const wider = saidOfUno(movedAfter(pageOf('sequenceDiagram', shop, ...others), pageOf('sequenceDiagram', 'participant P as "the shop with many more words"', ...others)));
  assert.ok(wider.length === 1 && wider[0].startsWith('wider: uno.P'), wider.join('\n'));
  const put = movedAfter(pageOf('timeline', ...MOMENTS), pageOf('timeline', 'n : new', ...MOMENTS), ['uno.c', 1500, 500]);
  assert.deepEqual(saidOfUno(put), [`moved: ${beside('a', 'n')}`, `moved: ${beside('b', 'a')}`, `new: ${beside('n', 'a')}`]);
});

// The line of where the block titled `title` stands, as the page saves it: its block and its box, no kind.
const blockPlaceOf = (positions, title) => positions.find(({ block, kind }) => block === title && kind === undefined);
const moveBlock = (name, x, y, size = []) => ({ moves: [{ name, x, y, size }], bends: [] });

test('a block the command puts somewhere, which the words of the block above would have brought down, stands there and is not said moved', () => {
  const text = (words) => textOf(titledFlowchart('la strada', `A["${words}"]`), titledFlowchart('quanto aspetti', 'B["one week"]'));
  const { positions: saved } = drawn(text('ticket'));
  const tall = text('ticket<br>two<br>three<br>four<br>five');
  assert.ok(drawn(tall, saved).saying.includes(ASPETTI_MOVED));
  const { positions, saying } = drawn(tall, saved, moveBlock('quanto aspetti', 600, 400));
  assert.deepEqual([blockPlaceOf(positions, 'quanto aspetti').x, blockPlaceOf(positions, 'quanto aspetti').y], [600, 400 + blockTitleRoom('quanto aspetti')]);
  assert.deepEqual(saying.filter((line) => line.startsWith('moved:')), []);
});

test('--move with the title of a block puts the block, its title with it, where said, and takes along its things, its legend and the bends of its arrows; the rest of the page stays and nothing is said of the move', () => {
  const markdown = textOf(titledFlowchart('la strada', 'A["ticket"]', 'B["piece"]', 'A --> B'), titledFlowchart('quanto aspetti', 'W["one week"]'));
  const { positions: first } = drawn(markdown);
  const { positions: bent } = drawn(markdown, first, { moves: [], bends: [{ from: 'la strada.A', to: 'B', label: undefined, points: [[400, 90]] }] });
  const before = blockPlaceOf(bent, 'la strada');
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
    const markdown = textOf(blocks[title](direction), titledFlowchart('sotto', 'W["one week"]'));
    const { positions: first } = drawn(markdown);
    const { drawing, positions } = drawn(markdown, first, moveBlock(title, 400, 450));
    const things = positions.filter(({ block, kind }) => block === title && kind !== undefined);
    if (things.length === 0) things.push(blockPlaceOf(positions, title)); // a chart has no thing of its own
    const written = wordNamed(drawing, title);
    assert.deepEqual([written.x, Math.min(...things.map(({ x }) => x))], [400, 400], `${title} ${direction}: title and things across the page`);
    assert.equal(written.y, 450, `${title} ${direction}: the title down the page`);
  }
});

test('a label that stands left of the first column, with a legend, takes no room left of the page: the block starts where the page does, as the block below it', () => {
  const arrows = ['tu["tu"]:::persona', 'A["chiedi"]', 'B["leggi"]', 'tu -->|scrive una richiesta molto lunga davvero lunghissima| A', 'A -->|passa la palla a chi legge con calma tutto quanto| B',
    'B -->|torna indietro con le domande che restano aperte| tu', 'classDef persona fill:#fde7c8'];
  const withLegend = ['---', 'title: con legenda', '---', 'flowchart LR', 'k1["blu: lo tiene il fornitore"]:::legend', ...arrows, 'classDef legend fill:#1f4e8c'];
  const { positions, drawing } = drawn(textOf(withLegend, titledFlowchart('sotto', 'W["one week"]')));
  const [above, below] = ['con legenda', 'sotto'].map((title) => blockPlaceOf(positions, title));
  assert.equal(below.x, ORIGIN);
  assert.ok(above.x >= ORIGIN && above.x < ORIGIN + 1, `the block starts at ${above.x}`);
  assert.ok(Math.min(...drawing.elements.filter(({ type }) => type === 'text').map(({ x }) => x)) >= 0, 'a word left of the page');
  assert.ok(blockPlaceOf(drawn(textOf(withLegend)).positions, 'con legenda').x >= ORIGIN, 'alone');
});

test('a block moved beside another stays beside it when it grows: the one after it in the text moves aside as much as it needs, and is not brought down', () => {
  const twoBlocks = (...strada) => textOf(titledFlowchart('la strada', 'A["ticket"]', ...strada), titledFlowchart('quanto aspetti', 'W["one week"]'));
  const { positions: first } = drawn(twoBlocks());
  const strada = blockPlaceOf(first, 'la strada');
  const { positions: beside } = drawn(twoBlocks(), first, moveBlock('quanto aspetti', strada.x + strada.width + 100, strada.y - blockTitleRoom('la strada')));
  const wait = blockPlaceOf(beside, 'quanto aspetti');
  assert.deepEqual([wait.x, wait.y], [strada.x + strada.width + 100, strada.y]);
  const { positions: grown, saying } = drawn(twoBlocks('B["piece"]', 'C["review"]', 'A --> B', 'A --> C'), beside);
  const [stradaNow, waitNow] = ['la strada', 'quanto aspetti'].map((title) => blockPlaceOf(grown, title));
  assert.ok(stradaNow.width > strada.width, JSON.stringify(stradaNow));
  assert.deepEqual([waitNow.x, waitNow.y], [stradaNow.x + stradaNow.width + 40, wait.y]);
  assert.deepEqual(saying.filter((line) => !line.startsWith('new:')), ['moved: quanto aspetti, in a provisional place so the blocks before it have room']);
});

test('a block moved over another is refused as two cards that overlap, by the --move that put it there; nothing is saved', () => {
  const markdown = textOf(titledFlowchart('la strada', 'A["ticket"]'), titledFlowchart('quanto aspetti', 'W["one week"]'));
  const { positions } = drawn(markdown);
  const { x, y } = blockPlaceOf(positions, 'la strada');
  const over = y - blockTitleRoom('la strada');
  assert.throws(() => drawn(markdown, positions, moveBlock('quanto aspetti', x, over)), (error) => error instanceof Refusal
    && error.message.startsWith(`holo did not save t.svg; fix --move "quanto aspetti" ${x} ${over}, not the check:\n`)
    && /\n- (cards "ticket" and "one week" overlap|title "la strada" and card "one week" overlap)/.test(error.message), 'no refusal');
});

test('a block not in the drawing before, or in none, is put where --move says too', () => {
  const markdown = textOf(titledFlowchart('la strada', 'A["ticket"]'), titledFlowchart('quanto aspetti', 'W["one week"]'));
  const room = blockTitleRoom('quanto aspetti');
  const { positions: firstDrawing } = drawn(markdown, undefined, moveBlock('quanto aspetti', 600, 30));
  assert.deepEqual([blockPlaceOf(firstDrawing, 'quanto aspetti').x, blockPlaceOf(firstDrawing, 'quanto aspetti').y], [600, 30 + room]);
  const { positions: alone } = drawn(textOf(titledFlowchart('la strada', 'A["ticket"]')));
  const { positions: added, saying } = drawn(markdown, alone, moveBlock('quanto aspetti', 600, 30));
  assert.deepEqual([blockPlaceOf(added, 'quanto aspetti').x, blockPlaceOf(added, 'quanto aspetti').y], [600, 30 + room]);
  assert.deepEqual(saying.map((line) => line.split(',')[0]), ['new: quanto aspetti.W']);
});

test('a name that is the title of a block and a name of a thing is refused with the whole names of the things; a size is refused to a block', () => {
  const markdown = textOf(titledFlowchart('A', 'B["ticket"]'), titledFlowchart('la strada', 'A["piece"]'));
  const { positions } = drawn(markdown);
  assert.throws(() => drawn(markdown, positions, moveBlock('A', 500, 500)), (error) => error instanceof Refusal
    && error.message === 'draw.mjs did not move anything: "A" is the title of a block and a name of a thing: name the thing as one of "la strada.A", or give the block another title');
  assert.throws(() => drawn(markdown, positions, moveBlock('la strada', 500, 500, [300])), (error) => error instanceof Refusal
    && error.message === 'draw.mjs did not move anything: "la strada" is a block: it takes x and y');
});
