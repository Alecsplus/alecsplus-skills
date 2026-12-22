import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drawPage } from './blocks.mjs';
import { CARD_COLOR, holo } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { assertZoneReads, readZone, withZone } from './zone.mjs';

const drawPath = new URL('./draw.mjs', import.meta.url).pathname;
const NO_HANDS = { moves: [], bends: [] };
const TICKET = [
  'state "aperto, nessuno l\'ha letto" as new',
  '[*] --> new',
  'new --> waiting : la lettura ha domande',
  'new --> ready : la lettura non ha domande',
  'waiting --> ready : Alessandro risponde',
  'ready --> done : unito',
  'done --> closed : pubblicato',
  'closed --> [*]',
];
const LIFE = ['stateDiagram-v2', ...TICKET];

// A holo text of the blocks `blocks`, each the lines inside it, with prose between them.
const textOf = (...blocks) => ['Says: a ticket goes from new to closed', '', 'Sources:', '- ~/.claude/CLAUDE.md, Ticket di costruzione', '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose.', ''])].join('\n');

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

const cards = ({ elements }) => elements.filter(({ type, backgroundColor }) => type === 'rectangle' && backgroundColor === CARD_COLOR);
const circles = ({ elements }) => elements.filter(({ type }) => type === 'ellipse');
const arrows = ({ elements }) => elements.filter(({ type }) => type === 'arrow');
const words = ({ elements }) => elements.filter(({ type }) => type === 'text').map(({ text }) => text);
const placeOf = ({ positions }, name) => positions.find((line) => line.name === name);
const centreOf = ({ x, y, width, height }) => [x + width / 2, y + height / 2];

test('a state diagram is drawn as a flowchart: each state a card with its words, the start a dot, the end a dot in a ring, each transition an arrow with its label', () => {
  const page = drawn(textOf(LIFE));
  const { drawing } = page;
  assert.equal(cards(drawing).length, 5);
  assert.deepEqual(["aperto, nessuno l'ha letto", 'waiting', 'ready', 'done', 'closed', 'la lettura ha domande', 'unito', 'pubblicato'].filter((text) => !words(drawing).includes(text)), []);
  assert.equal(arrows(drawing).length, 7);
  const colourOf = (content) => drawing.elements.find(({ type, text }) => type === 'text' && text === content).strokeColor;
  assert.equal(colourOf('unito'), '#a8b0bc', 'the label of a transition is grey, as the one of an arrow of a flowchart');
  const [start, ring, end] = circles(drawing);
  assert.deepEqual([start.backgroundColor === start.strokeColor, ring.backgroundColor, centreOf(ring), end.backgroundColor === end.strokeColor], [true, 'transparent', centreOf(end), true]);
  const [first, opened, closed, last] = ['root_start', 'new', 'closed', 'root_end'].map((name) => placeOf(page, name));
  assert.deepEqual([first.kind, last.kind], ['start', 'end']);
  assert.deepEqual(centreOf(start), centreOf(first));
  assert.deepEqual(centreOf(ring), centreOf(last));
  assert.ok(first.y + first.height <= opened.y && closed.y + closed.height <= last.y, 'the start above the first state, the end below the last');
});

test('stateDiagram is drawn as stateDiagram-v2', () => {
  const [one, other] = ['stateDiagram-v2', 'stateDiagram'].map((opening) => drawn(textOf([opening, ...TICKET])));
  assert.deepEqual(other.positions, one.positions);
});

test('a --move of the start, of the end and of a state puts each where said, a --bend bends its transition, and drawn again each stays', () => {
  const first = drawn(textOf(LIFE));
  const ready = placeOf(first, 'ready');
  const hands = {
    moves: [{ name: 'root_start', x: 600, y: 20, size: [] }, { name: 'root_end', x: 600, y: 900, size: [] }, { name: 'ready', x: ready.x + 40, y: ready.y, size: [] }],
    bends: [{ from: 'new', to: 'waiting', label: 'la lettura ha domande', points: [[700, 200]] }],
  };
  const moved = drawn(textOf(LIFE), first.positions, hands);
  const again = drawn(textOf(LIFE), moved.positions);
  for (const page of [moved, again]) {
    assert.deepEqual(['root_start', 'root_end', 'ready'].map((name) => [placeOf(page, name).x, placeOf(page, name).y]), [[600, 20], [600, 900], [ready.x + 40, ready.y]]);
    assert.deepEqual(page.positions.find(({ kind, from, to }) => kind === 'arrow' && from === 'new' && to === 'waiting').bends, [[700, 200]]);
  }
  assert.equal(circles(again.drawing)[0].x, 600);
});

test('a --move of the start over a state is refused as two cards that overlap are, by the --move that put it there; nothing is saved', () => {
  const first = drawn(textOf(LIFE));
  const ready = placeOf(first, 'ready');
  const hands = { moves: [{ name: 'root_start', x: ready.x, y: ready.y, size: [] }], bends: [] };
  assert.throws(() => drawn(textOf(LIFE), first.positions, hands), (error) => error.message.startsWith(`holo did not save t.svg; fix --move root_start ${ready.x} ${ready.y}, not the check:\n- `)
    && /\n- (start "root_start" and card "ready"|card "ready" and start "root_start") overlap/.test(error.message), 'no refusal');
});

test('the command draws a page of a state diagram, says by name the start and the end it draws anew, a --move and a --bend stay in the drawings after, and an SVG changed by hand is refused and nothing is written', () => {
  const directory = mkdtempSync(join(tmpdir(), 'holo-state-'));
  try {
    const textPath = join(directory, 'life.holo.md');
    const run = (...args) => execFileSync(process.execPath, [drawPath, textPath, '--no-png', ...args], { encoding: 'utf8', env: { PATH: '' } });
    writeFileSync(textPath, textOf(LIFE.filter((line) => !line.includes('[*]'))));
    run();
    writeFileSync(textPath, readFileSync(textPath, 'utf8').replace('stateDiagram-v2\n', 'stateDiagram-v2\n[*] --> new\nclosed --> [*]\n'));
    const said = run();
    assert.match(said, /^new: root_start, in a provisional place/m);
    assert.match(said, /^new: root_end, in a provisional place/m);
    const lineOf = (wanted) => readZone(readFileSync(textPath, 'utf8'), textPath).zone.lines.map(({ line }) => line).find(wanted);
    const start = lineOf(({ name }) => name === 'root_start');
    run('--move', 'root_start', String(start.x - 30), String(start.y), '--bend', 'new', 'waiting', 'la lettura ha domande', '800,300');
    run();
    assert.deepEqual([lineOf(({ name }) => name === 'root_start').x, lineOf(({ name }) => name === 'root_start').y], [start.x - 30, start.y]);
    assert.deepEqual(lineOf(({ kind, from }) => kind === 'arrow' && from === 'new').bends, [[800, 300]]);
    const svgPath = join(directory, 'life.svg');
    const before = readFileSync(textPath, 'utf8');
    writeFileSync(svgPath, `${readFileSync(svgPath, 'utf8')}\n<!-- touched -->`);
    assert.throws(() => execFileSync(process.execPath, [drawPath, textPath, '--no-png', '--move', 'root_end', '1', '1'], { encoding: 'utf8', stdio: 'pipe' }), /changed outside holo/);
    assert.equal(readFileSync(textPath, 'utf8'), before);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
