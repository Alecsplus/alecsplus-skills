import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drawText } from './draw.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';

const drawPath = new URL('./draw.mjs', import.meta.url).pathname;
const head = 'Says: the Patatine are one row in MySQL\n\nSources:\n- db/schema.sql:42\n';
const textOf = (...block) => `${head}\n\`\`\`mermaid\nflowchart TB\n${block.join('\n')}\n\`\`\`\n`;

function drawn(markdown) {
  const text = readHoloText(markdown);
  assert.deepEqual(text.problems, []);
  const places = placeThings(text);
  const page = drawText(text, places, 'the text topic.holo.md');
  return { text, places, elements: page.drawingFor('topic.excalidraw').elements };
}

const arrowsOf = (elements) => elements.filter(({ type }) => type === 'arrow')
  .map(({ x, y, points: [, [dx, dy]] }) => ({ start: [x, y], end: [x + dx, y + dy] }));
const textNamed = (elements, content) => elements.find(({ type, text }) => type === 'text' && text === content);

test('the label of an arrow down the column stands beside it; the label of an arrow across stands above it', () => {
  const { elements } = drawn(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A -->|becomes| B', 'C -->|"is read by"| B'));
  const [down, across] = arrowsOf(elements);
  const besideDown = textNamed(elements, 'becomes');
  assert.ok(besideDown.x > down.start[0], 'beside, right of the arrow');
  assert.ok(besideDown.y > down.start[1] && besideDown.y + besideDown.height < down.end[1], 'between its ends');
  const aboveAcross = textNamed(elements, 'is read by');
  assert.ok(aboveAcross.y + aboveAcross.height <= Math.min(across.start[1], across.end[1]), 'above the arrow');
});

test('colours, opacity, corner words, sizes and dashes reach the page as the block gives them', () => {
  const { elements } = drawn(textOf(
    'title["the Patatine"]:::text', 'A["MySQL row<br><small>every time</small>"]:::old', 'B["Mongo document"]', 'you["the cashier"]:::persona',
    'A -.-> B', 'you --> A', 'classDef old fill:#5e2a4b,opacity:0.45', 'classDef persona fill:#f4d9a8', 'style title font-size:30px,color:#9a9a9a', 'linkStyle 1 stroke:#cc3333',
  ));
  const card = elements.find(({ type, backgroundColor }) => type === 'rectangle' && backgroundColor === '#5e2a4b');
  assert.equal(card.opacity, 45);
  assert.equal(textNamed(elements, 'every time').opacity, 45);
  assert.deepEqual([textNamed(elements, 'the Patatine').fontSize, textNamed(elements, 'the Patatine').strokeColor], [30, '#9a9a9a']);
  assert.equal(textNamed(elements, 'the cashier').strokeColor, '#f4d9a8');
  const [dotted, solid] = elements.filter(({ type }) => type === 'arrow');
  assert.deepEqual([dotted.strokeStyle, solid.strokeStyle, solid.strokeColor], ['dotted', 'solid', '#cc3333']);
});

// Texts of every shape holo reads, made from a seed so a failure can be drawn again.
function generatedText(seed) {
  let state = seed;
  const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const words = ['MySQL row', 'two Mongo documents', 'shop init', 'the cashier', 'one more, by itself', 'kitchen', 'a long sentence about the night shift'];
  const kinds = ['', '', '', ':::persona', ':::claude', ':::text', ':::slot'];
  const lines = [];
  const names = [];
  const fill = (depth) => {
    for (let count = 1 + Math.floor(random() * 4); count > 0; count -= 1) {
      const name = `n${names.length}`;
      if (depth < 3 && random() < 0.25) {
        lines.push(`subgraph ${name}["${pick(words)}"]`);
        names.push(name);
        fill(depth + 1);
        lines.push('end');
      } else {
        const corner = random() < 0.2 ? '<br><small>every time</small>' : '';
        const kind = pick(kinds);
        lines.push(`${name}["${pick(words)}${kind === '' ? corner : ''}"]${kind}`);
        names.push(name);
      }
    }
  };
  fill(0);
  if (random() < 0.3) lines.splice(Math.floor(random() * lines.length), 0, 'key["plum: the store"]:::legend');
  for (let count = Math.floor(random() * 2 * names.length); count > 0; count -= 1) {
    const [from, to] = [pick(names), pick(names)];
    if (from !== to) lines.push(`${from} ${pick(['-->', '-.->'])}${random() < 0.3 ? `|${pick(words)}|` : ''} ${to}`);
  }
  return textOf(...lines);
}

const apart = (one, other) => one.x + one.width <= other.x || other.x + other.width <= one.x
  || one.y + one.height <= other.y || other.y + other.height <= one.y;
const holds = (outer, inner) => inner.x >= outer.x && inner.y >= outer.y
  && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;

test('the drawing of a valid text passes every measure at the first go, and each fence holds its own things and no other', () => {
  for (let seed = 1; seed <= 1000; seed += 1) {
    const { text, places: { boxes } } = drawn(generatedText(seed));
    const parentOf = new Map(text.things.map(({ name, parent }) => [name, parent]));
    const under = (name, fence) => parentOf.get(name) === fence || (parentOf.get(name) !== null && parentOf.get(name) !== undefined && under(parentOf.get(name), fence));
    const placed = text.things.filter(({ kind }) => kind !== 'legend');
    for (const fence of placed.filter(({ kind }) => kind === 'fence')) {
      for (const thing of placed.filter(({ name }) => name !== fence.name && !under(fence.name, name))) {
        const [outer, inner] = [boxes.get(fence.name), boxes.get(thing.name)];
        assert.ok(under(thing.name, fence.name) ? holds(outer, inner) : apart(outer, inner), `seed ${seed}: ${fence.name} and ${thing.name}`);
      }
    }
  }
});

test('draw.mjs draws a text beside it and prints its sentence; a text it cannot read is refused with the line, and nothing is written', () => {
  const directory = mkdtempSync(join(tmpdir(), 'holo-draw-'));
  try {
    const run = (name, markdown) => {
      writeFileSync(join(directory, `${name}.holo.md`), markdown);
      try {
        return { output: execFileSync(process.execPath, [drawPath, join(directory, `${name}.holo.md`)], { encoding: 'utf8', env: { PATH: '' }, stdio: 'pipe' }), status: 0 };
      } catch (error) {
        return { output: error.stderr, status: error.status };
      }
    };
    const drawnText = run('store', textOf('A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B'));
    assert.equal(drawnText.status, 0, drawnText.output);
    assert.match(drawnText.output, /says: the Patatine are one row in MySQL\nsource: db\/schema\.sql:42\n$/);
    const drawing = JSON.parse(readFileSync(join(directory, 'store.excalidraw'), 'utf8'));
    assert.deepEqual(drawing.elements.filter(({ type }) => type === 'text').map(({ text }) => text), ['MySQL row', 'Mongo document', 'becomes']);
    const refused = run('broken', textOf('A["MySQL row"]', 'A --> C'));
    assert.equal(refused.status, 1);
    assert.match(refused.output, /holo did not save .*broken\.excalidraw; fix the text .*broken\.holo\.md, not the check:\n- line 9: the arrow names "C", which no thing declares/);
    assert.equal(existsSync(join(directory, 'broken.excalidraw')), false);
    assert.equal(existsSync(join(directory, 'broken.svg')), false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
