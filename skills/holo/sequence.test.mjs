import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inDirectory, printedBy } from './command-for-tests.mjs';
import { CARD_COLOR, blockTitleRoom } from './holo.mjs';
import { drawn, moving, placeOf } from './pages-for-tests.mjs';
import { sequenceDrawer } from './sequence.mjs';
import { overlaps } from './strokes.mjs';
import { readZone } from './zone.mjs';

const ROAD = [
  'sequenceDiagram', 'autonumber', 'actor A as Alessandro', 'participant S as la sessione', 'participant L as la lettura', 'participant P',
  'A->>S: /implementa-ticket 04', 'S->>L: leggi il codice', 'Note right of L: legge il codice', 'L-->>S: costo e domande',
  'Note over S,L: una lettura sola', 'Note left of A: guarda', 'S-)P: scrivi il pezzo', 'P->>R: rileggi', 'R-->>S: va bene',
];
const TRIO = ['sequenceDiagram', 'participant A', 'participant B', 'participant C', 'A->>B: one', 'B->>C: two'];
// The words between S and C ask more room than their cards: a --move can put C nearer than they ask.
const CROWD = ['sequenceDiagram', 'participant A', 'participant S', 'participant C', 'actor U', 'A->>S: one', 'S->>C: two', 'C->>U: three', 'Note over S,C: a note', 'U-->>A: back'];

// A holo text of the blocks `blocks`, each the lines inside it, with prose between them.
const textOf = (...blocks) => ['Says: a ticket goes down the strada', '', 'Sources:', '- SKILL.md:9', '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose.', ''])].join('\n');
const titled = (title, ...lines) => ['---', `title: ${title}`, '---', ...lines];

const boxOf = ({ x, y, width, height }) => ({ x, y, width, height });
const cards = ({ elements }) => elements.filter(({ type, backgroundColor }) => type === 'rectangle' && backgroundColor === CARD_COLOR);
const lifelines = ({ elements }) => elements.filter(({ type, strokeStyle }) => type === 'line' && strokeStyle === 'dashed');
const arrows = ({ elements }) => elements.filter(({ type }) => type === 'arrow');
const words = ({ elements }) => elements.filter(({ type }) => type === 'text');
const wordNamed = (drawing, content) => words(drawing).find(({ text }) => text === content);
const columns = (drawing) => [...new Set(lifelines(drawing).map(({ x }) => x))].sort((one, other) => one - other);
const endsOf = ({ x, y, points }) => [[x, y], [x + points.at(-1)[0], y + points.at(-1)[1]]];

test('a sequence is drawn with a card or a person for each participant in the order of the text, a dashed lifeline under each, and each message a line down the page between the lifelines of its two participants', () => {
  const { drawing, positions, saying } = drawn(textOf(ROAD));
  const xs = columns(drawing);
  assert.equal(xs.length, 5);
  assert.equal(cards(drawing).length, 4);
  assert.equal(drawing.elements.filter(({ type }) => type === 'ellipse').length, 1);
  const centreOf = (content) => { const word = wordNamed(drawing, content); return word.x + word.width / 2; };
  [['la sessione', 1], ['la lettura', 2], ['P', 3], ['R', 4]].forEach(([content, index]) => assert.ok(Math.abs(centreOf(content) - xs[index]) < 1, content));
  assert.ok(wordNamed(drawing, 'Alessandro'));
  const pairs = [[0, 1], [1, 2], [2, 1], [1, 3], [3, 4], [4, 1]];
  const lines = arrows(drawing);
  assert.deepEqual(lines.map((line) => endsOf(line).map(([x]) => x)), pairs.map(([from, to]) => [xs[from], xs[to]]));
  assert.ok(lines.every((line) => endsOf(line)[0][1] === endsOf(line)[1][1]));
  assert.deepEqual(lines.map((line) => endsOf(line)[0][1]), [...lines.map((line) => endsOf(line)[0][1])].sort((one, other) => one - other));
  assert.deepEqual([positions.length, saying], [5, []]);
});

test('a message has its words above its line, numbered when autonumber is there, between the lifelines of its first stretch', () => {
  const { drawing } = drawn(textOf(ROAD));
  const lines = arrows(drawing);
  const verbs = ['1. /implementa-ticket 04', '2. leggi il codice', '3. costo e domande', '4. scrivi il pezzo', '5. rileggi', '6. va bene'];
  const xs = columns(drawing);
  verbs.forEach((content, index) => {
    const word = wordNamed(drawing, content);
    const [[from, y], [to]] = endsOf(lines[index]);
    assert.ok(word.y + word.height <= y, content);
    assert.ok(word.x >= Math.min(from, to) && word.x + word.width <= Math.max(from, to), content);
    assert.ok(xs.every((x) => x <= word.x || x >= word.x + word.width), content);
  });
});

test('the words of a message have the colour of the words of a card: they are the words of the drawing, not a label beside an arrow', () => {
  const { drawing } = drawn(textOf(ROAD));
  assert.equal(wordNamed(drawing, '2. leggi il codice').strokeColor, wordNamed(drawing, 'la lettura').strokeColor);
});

test('a reply is dotted, and a message has a filled head, but the one written -) an open one', () => {
  const { drawing } = drawn(textOf(ROAD));
  assert.deepEqual(arrows(drawing).map(({ strokeStyle, endArrowhead }) => [strokeStyle, endArrowhead]), [
    ['solid', 'triangle'], ['solid', 'triangle'], ['dotted', 'triangle'], ['solid', 'arrow'], ['solid', 'triangle'], ['dotted', 'triangle'],
  ]);
});

test('a note stands in a row of its own, beside the lifeline for right and left, over it for over, and between the two of a pair; no lifeline passes under its words', () => {
  const { drawing } = drawn(textOf(ROAD));
  const xs = columns(drawing);
  const [right, between, left] = ['legge il codice', 'una lettura sola', 'guarda'].map((content) => wordNamed(drawing, content));
  assert.ok(right.x >= xs[2], 'right of L');
  assert.ok(left.x + left.width <= xs[0], 'left of A');
  assert.ok(Math.abs(between.x + between.width / 2 - (xs[1] + xs[2]) / 2) < 1, 'over S and L');
  const rows = [right, between, left].map(({ y, height }) => [y, y + height]);
  const messageRows = arrows(drawing).map((line) => endsOf(line)[0][1]);
  assert.ok(rows.every(([top, bottom]) => messageRows.every((y) => y < top || y > bottom)));
  assert.ok(words(drawing).every((word) => lifelines(drawing).every((life) => !overlaps(boxOf(word), { x: life.x, y: life.y, width: 0, height: life.height }))));
});

test('a note over a lifeline breaks the lifeline for its row, and a note beside it leaves it whole', () => {
  const alone = (note) => lifelines(drawn(textOf(['sequenceDiagram', 'participant A', note])).drawing).length;
  assert.deepEqual(['Note over A: on it', 'Note right of A: beside', 'Note left of A: beside'].map(alone), [2, 1, 1]);
});

test('at the limits no word covers a lifeline or another word: a verb as long as a line between neighbours, a note wider than the two it stands over, a verb across a participant, a participant alone, a sequence with no message', () => {
  const long = 'a verb that is far too long to stand between two neighbours at the distance of the cards';
  const wide = 'a note much wider than the two columns it stands over, so they must move away';
  const cases = [
    ['sequenceDiagram', 'A->>B: ok', `B->>C: ${long}`, 'C->>A: back'],
    ['sequenceDiagram', 'A->>B: ok', 'B->>C: ok', `Note over B,C: ${wide}`],
    ['sequenceDiagram', 'A->>B: ok', 'B->>C: ok', `Note over A: ${wide}`, `Note right of C: ${wide}`, `Note left of A: ${wide}`],
    ['sequenceDiagram', 'A->>B: ok', 'B->>C: ok', `A->>C: ${long}`, `C-->>A: ${long}`],
    ['sequenceDiagram', 'participant A', 'Note left of A: one', 'Note over A: two', 'Note right of A: three'],
    ['sequenceDiagram', 'participant A', 'participant B'],
    ['sequenceDiagram', 'actor A as a person with a name so long it stands wide', 'actor B as the other', 'A->>B: hi', 'B-->>A: hello'],
  ];
  for (const lines of cases) {
    const { drawing } = drawn(textOf(lines));
    const shown = words(drawing).map(boxOf);
    assert.ok(shown.every((word, index) => shown.slice(index + 1).every((other) => !overlaps(word, other))), lines.join(' | '));
    assert.ok(shown.every((word) => lifelines(drawing).every((life) => !overlaps(word, { x: life.x, y: life.y, width: 0, height: life.height }))), lines.join(' | '));
  }
});

test('the columns stand apart by as much as the longest verb between them and the widest card ask', () => {
  const long = 'a verb that is far too long to stand between two neighbours';
  const { drawing } = drawn(textOf(['sequenceDiagram', 'A->>B: ok', `B->>C: ${long}`]));
  const xs = columns(drawing);
  assert.ok(xs[2] - xs[1] >= wordNamed(drawing, long).width, 'B and C');
  assert.ok(xs[1] - xs[0] < xs[2] - xs[1], 'A and B stand nearer');
  const [first, second] = cards(drawing);
  assert.ok(first.x + first.width < second.x, 'the cards do not touch');
});

test('a --move of a participant puts its card, its lifeline and the ends of its messages where said, and drawn again it stays there', () => {
  const text = textOf(TRIO);
  const first = drawn(text);
  const moved = drawn(text, first.positions, moving(['C', 800, 120]));
  const card = cards(moved.drawing).at(-1);
  assert.deepEqual([card.x, card.y], [800, 120]);
  const x = columns(moved.drawing).at(-1);
  assert.ok(Math.abs(x - (800 + card.width / 2)) < 1e-9);
  const [, second] = arrows(moved.drawing);
  assert.equal(endsOf(second)[1][0], x);
  assert.equal(lifelines(moved.drawing).at(-1).y, 120 + card.height);
  assert.deepEqual(columns(moved.drawing).slice(0, 2), columns(first.drawing).slice(0, 2));
  const again = drawn(text, moved.positions);
  assert.deepEqual(again.drawing.elements, moved.drawing.elements);
  assert.deepEqual(again.positions, moved.positions);
});

test('a participant that is new stands beside the one before it in the text, and the drawing says it is in a provisional place', () => {
  const first = drawn(textOf(['sequenceDiagram', 'A->>B: one']));
  const later = drawn(textOf(TRIO), first.positions);
  assert.deepEqual(columns(later.drawing).slice(0, 2), columns(first.drawing));
  assert.equal(columns(later.drawing).length, 3);
  assert.deepEqual(later.saying, ['new: C, in a provisional place beside B']);
});

test('a new participant moved with --move in the same drawing is not said in a provisional place', () => {
  const placeOfC = ({ positions }) => positions.find(({ name }) => name === 'C');
  const first = drawn(textOf(['sequenceDiagram', 'A->>B: one']));
  const { x, y } = placeOfC(drawn(textOf(TRIO), first.positions));
  const later = drawn(textOf(TRIO), first.positions, moving(['C', x + 40, y]));
  assert.equal(placeOfC(later).x, x + 40);
  assert.deepEqual(later.saying, []);
});

test('a participant new between two saved stands beside the one before it and the ones after it move away as far as its head and their words ask', () => {
  const first = drawn(textOf(['sequenceDiagram', 'participant A', 'participant B', 'A->>B: one']));
  const later = drawn(textOf(['sequenceDiagram', 'participant A', 'actor P', 'participant B', 'A->>B: one']), first.positions);
  assert.deepEqual(later.saying, ['new: P, in a provisional place beside A']);
  const fresh = drawn(textOf(['sequenceDiagram', 'participant A', 'actor P', 'participant B', 'A->>B: one']));
  const gaps = (drawing) => columns(drawing).slice(1).map((x, index) => x - columns(drawing)[index]);
  assert.deepEqual(gaps(later.drawing), gaps(fresh.drawing));
  assert.equal(columns(later.drawing)[0], columns(first.drawing)[0]);
});

test('a participant new stands on the row of the highest head, not on that of a head a --move put lower beside it', () => {
  const first = drawn(textOf(['sequenceDiagram', 'A->>B: one']));
  const [a, b] = first.positions;
  const lower = drawn(textOf(['sequenceDiagram', 'A->>B: one']), first.positions, moving(['B', b.x, a.y + 20]));
  const later = drawn(textOf(TRIO), lower.positions);
  assert.equal(later.positions.find(({ name }) => name === 'C').y, a.y);
});

test('the name of a participant grown longer widens its head from its left and the lifelines on its right move away as far as the heads ask, said wider, and drawn again nothing moves', () => {
  const first = drawn(textOf(TRIO));
  const text = textOf(TRIO.map((line) => (line === 'participant B' ? 'participant B as the service that grew a long name' : line)));
  const grown = drawn(text, first.positions);
  const [, b, c] = cards(grown.drawing);
  assert.equal(b.x, first.positions[1].x);
  assert.ok(b.x + b.width < c.x, 'the card of B stands clear of the one of C');
  assert.deepEqual(grown.saying, [`wider: B, ${b.width} px so its words fit`]);
  const again = drawn(text, grown.positions);
  assert.deepEqual(again.saying, []);
  assert.deepEqual(again.drawing.elements, grown.drawing.elements);
});

test('the name of the last participant grown longer is said wider with the width of its card, as the one of a participant in the middle is, though nothing stands on its right to move away', () => {
  const last = ['sequenceDiagram', 'participant A', 'participant B', 'A->>B: one'];
  const first = drawn(textOf(last));
  const grown = drawn(textOf(last.map((line) => (line === 'participant B' ? 'participant B as the last one with a long grown name' : line))), first.positions);
  const widthOf = grown.positions.find(({ name }) => name === 'B').width;
  assert.ok(widthOf > first.positions[1].width);
  assert.equal(cards(grown.drawing).at(-1).width, widthOf);
  assert.deepEqual(grown.saying, [`wider: B, ${widthOf} px so its words fit`]);
});

test('a verb grown longer widens the stretch it stands in: the lifelines on its right move away as much as needed, the drawing says the participant on its left is wider, and drawn again nothing moves', () => {
  const first = drawn(textOf(TRIO));
  const long = 'two, said now in many more words than it was before';
  const text = textOf(TRIO.map((line) => (line === 'B->>C: two' ? `B->>C: ${long}` : line)));
  const grown = drawn(text, first.positions);
  const [, b, c] = columns(grown.drawing);
  assert.deepEqual(columns(grown.drawing).slice(0, 2), columns(first.drawing).slice(0, 2));
  const [, said] = /^wider: B, (\d+) px so its words fit$/.exec(grown.saying.join('\n')) ?? [];
  assert.ok(Math.abs(c - b - Number(said)) < 1e-9, grown.saying.join('\n'));
  const verb = wordNamed(grown.drawing, long);
  assert.ok(verb.x > b && verb.x + verb.width < c, 'the verb stands between B and C');
  const again = drawn(text, grown.positions);
  assert.deepEqual(again.saying, []);
  assert.deepEqual(again.drawing.elements, grown.drawing.elements);
});

test('the name and the verb on its right of one participant grown together are said once, wider, with the width of its card', () => {
  const first = drawn(textOf(TRIO));
  const text = textOf(TRIO.map((line) => (line === 'participant B' ? 'participant B as the service that grew a long name' : line === 'B->>C: two' ? 'B->>C: two, said now in many more words than it was before' : line)));
  const grown = drawn(text, first.positions);
  const [, b] = cards(grown.drawing);
  assert.deepEqual(grown.saying, [`wider: B, ${b.width} px so its words fit`]);
});

test('a head that narrowed brings its lifeline nearer than the words before it ask: it moves away with the ones on its right, each said moved, since no `wider:` tells of them', () => {
  const lines = (words) => ['participant P as "x"', `participant Q as "${words}"`, 'participant R as "the counter"', 'P->>Q: a message of many more words than these', 'Q->>R: go'];
  const [wide, narrow] = ['the kitchen of the shop', 'x'].map((words) => textOf(['sequenceDiagram', ...lines(words)]));
  const first = drawn(wide);
  const later = drawn(narrow, first.positions);
  assert.deepEqual(['Q', 'R'].map((name) => placeOf(later, name).x > placeOf(first, name).x), [true, true]);
  assert.deepEqual(later.saying, ['moved: Q, in a provisional place beside P', 'moved: R, in a provisional place beside Q']);
});

test('a participant put with --move nearer than the words beside it ask, with no word grown, stays where the --move put it, drawn again and again, and the drawing says nothing', () => {
  const text = textOf(CROWD);
  const first = drawn(text);
  const [c, u] = ['C', 'U'].map((name) => first.positions.find((line) => line.name === name));
  const near = drawn(text, first.positions, moving(['C', c.x - 8, c.y], ['U', u.x - 8, u.y]));
  const again = drawn(text, near.positions);
  assert.deepEqual(again.saying, []);
  assert.deepEqual(again.positions, near.positions);
});

test('a participant put with --move beyond its neighbour stays there, its neighbour too, when a word of another message changes', () => {
  const first = drawn(textOf(CROWD));
  const c = first.positions.find(({ name }) => name === 'C');
  const beyond = drawn(textOf(CROWD), first.positions, moving(['C', 400, c.y]));
  const changed = drawn(textOf(CROWD.map((line) => (line === 'A->>S: one' ? 'A->>S: uno' : line))), beyond.positions);
  const placesOf = ({ positions }) => positions.filter(({ name }) => name === 'C' || name === 'U').map(({ name, x, y }) => [name, x, y]);
  assert.deepEqual(placesOf(changed), placesOf(beyond));
});

test('a sequence saves where each participant stands, and a line of another kind, or one that is not a participant, is refused with its number', () => {
  const { positions } = drawn(textOf(TRIO));
  assert.deepEqual(positions.map(({ name, kind }) => [name, kind]), [['A', 'card'], ['B', 'card'], ['C', 'card']]);
  assert.ok(positions.every((line) => ['x', 'y', 'width', 'height'].every((key) => Number.isFinite(line[key]))));
  assert.deepEqual(sequenceDrawer.readPositions([{ kind: 'arrow', from: 'A', to: 'B', bends: [[1, 2]] }, { name: 'A', kind: 'card', x: 1, y: 2 }, { name: 'B', kind: 'person', x: 1, y: 2, width: 3, height: 4 }]).problems.map(({ index }) => index), [0, 1]);
});

test('a sequence has no arrow to bend and no size for a participant: both are refused', () => {
  const first = drawn(textOf(TRIO));
  assert.throws(() => drawn(textOf(TRIO), first.positions, { moves: [], bends: [{ from: 'A', to: 'B', label: undefined, points: [[1, 2]] }] }), /draw\.mjs did not bend anything: a sequence draws its messages straight between the lifelines/);
  assert.throws(() => drawn(textOf(TRIO), first.positions, moving(['A', 1, 1, 100])), /draw\.mjs did not move anything: "A" is a participant: it takes x and y/);
});

test('a participant moved so a lifeline passes under a verb is refused, saying which --move to fix', () => {
  const text = textOf(['sequenceDiagram', 'participant A', 'participant B', 'participant C', 'A->>C: a verb that cannot fit']);
  const first = drawn(text);
  const near = first.positions.find(({ name }) => name === 'A');
  assert.throws(() => drawn(text, first.positions, moving(['B', near.x + 60, near.y])), /fix the text t\.holo\.md or --move B [\d.]+ [\d.]+, not the check:\n- lifeline "[AB]" passes over text "a verb that cannot fit"/);
});

test('a message left in empty space by where its participant stands is refused saying the --move that put it there, or the saved positions of the two it joins', () => {
  const text = textOf(['sequenceDiagram', 'participant A as the cashier', 'participant B as the store', 'A->>B: hello there']);
  assert.throws(() => drawn(text, undefined, moving(['B', 129, 313])), { message: /; fix --move B 129 313, not the check:\n- arrow from "A" to "B" labelled "hello there": its end \(190, 134\) lands on no element$/ });
  const low = drawn(text).positions.map((line) => (line.name === 'B' ? { ...line, y: 313 } : line));
  assert.throws(() => drawn(text, low), { message: /; fix the position of A \(--move A <x> <y>\) or the position of B \(--move B <x> <y>\), not the check:\n- arrow from "A" to "B" labelled "hello there": its end / });
});

test('a sequence on a page of more blocks is named by its title, goes below the block before it, and a --move of its title carries it whole', () => {
  const road = titled('la strada', 'flowchart TB', 'X["ticket"]');
  const talk = titled('chi parla', ...TRIO);
  const first = drawn(textOf(road, talk));
  const place = (result) => result.positions.find(({ block, name }) => block === 'chi parla' && name === undefined);
  const moved = drawn(textOf(road, talk), first.positions, moving(['chi parla', 400, 300]));
  assert.deepEqual([place(moved).x, place(moved).y - blockTitleRoom('chi parla')], [400, 300]);
  const [before, after] = [first, moved].map((result) => result.positions.filter(({ block, name }) => block === 'chi parla' && name === 'chi parla.A')[0]);
  assert.deepEqual([after.x - before.x, after.y - before.y], [place(moved).x - place(first).x, place(moved).y - place(first).y]);
  const again = drawn(textOf(road, talk), moved.positions);
  assert.deepEqual(again.drawing.elements, moved.drawing.elements);
  assert.throws(() => drawn(textOf(road, talk), first.positions, moving(['Z', 1, 1])), /the text has no thing named "Z"/);
  const placeOf = (result) => result.positions.find(({ name }) => name === 'chi parla.A');
  const { y } = placeOf(first);
  assert.deepEqual([moving(['A', 700, y]), moving(['chi parla.A', 700, y])].map((given) => placeOf(drawn(textOf(road, talk), first.positions, given)).x), [700, 700]);
});

test('the command draws a page of a sequence and a chart in one SVG, a --move of a participant stays in the drawings after, and an SVG changed outside holo is refused and nothing is written', () => {
  inDirectory((directory) => {
    const textPath = join(directory, 'road.holo.md');
    writeFileSync(textPath, textOf(titled('chi parla', ...TRIO), titled('quanto aspetti', 'xychart-beta', 'x-axis ["oggi", "da costruire"]', 'y-axis "secondi" 0 --> 600', 'bar [600, 1]')));
    const run = (...args) => printedBy(directory, textPath, '--no-png', ...args);
    assert.match(run(), /^.*road\.svg\nsays: a ticket goes down the strada\nsource: SKILL\.md:9\n$/);
    assert.match(readFileSync(join(directory, 'road.svg'), 'utf8'), />one<\/text>/);
    assert.match(run(), /^unchanged: .*road\.svg\n/);
    const columnOf = (name) => readZone(readFileSync(textPath, 'utf8'), textPath).zone.lines.map(({ line }) => line).find((line) => line.name === `chi parla.${name}`);
    run('--move', 'C', '900', '40');
    assert.deepEqual([columnOf('C').x, columnOf('C').y], [900, 40]);
    const apart = columnOf('C').x - columnOf('A').x;
    run('--move', 'chi parla', '1200', '0');
    assert.deepEqual([columnOf('C').x - columnOf('A').x, columnOf('A').x >= 1200], [apart, true]);
    const svg = readFileSync(join(directory, 'road.svg'), 'utf8');
    const before = readFileSync(textPath, 'utf8');
    writeFileSync(join(directory, 'road.svg'), `${svg}\n<!-- touched -->`);
    assert.throws(() => run('--move', 'C', '1', '1'), /changed outside holo/);
    assert.equal(readFileSync(textPath, 'utf8'), before);
  });
});
