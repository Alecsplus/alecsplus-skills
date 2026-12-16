import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crossingSaid, drawText, drawingOf } from './draw.mjs';
import { drawnLine } from './drawn-line.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { placeAgain } from './place-again.mjs';
import { positionsMarkup, readPositions } from './positions.mjs';
import { crossingNamed, isOverThing, sameCrossing } from './refusals.mjs';

const drawPath = new URL('./draw.mjs', import.meta.url).pathname;
const renderPath = new URL('./render.mjs', import.meta.url).pathname;
const head = 'Says: the Patatine are one row in MySQL\n\nSources:\n- db/schema.sql:42\n';
const textOf = (...block) => `${head}\n\`\`\`mermaid\nflowchart TB\n${block.join('\n')}\n\`\`\`\n`;

function drawn(markdown) {
  const read = readHoloText(markdown);
  assert.deepEqual(read.problems, []);
  const { text, places, crossings, drawing } = drawingOf(read, undefined, {}, 'topic.excalidraw', 'the text topic.holo.md');
  return { text, places, crossings, elements: drawing.elements };
}

const arrowsOf = (elements) => elements.filter(({ type }) => type === 'arrow')
  .map(({ x, y, points }) => ({ start: [x, y], end: [x + points.at(-1)[0], y + points.at(-1)[1]] }));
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

test('the line drawn for an arrow that the first drawing bends round a card never passes over its own label', () => {
  const { elements } = drawn(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]',
    'A -->|becomes| B', 'B -->|is copied to| C', 'C -->|invalidates the row| A'));
  const back = elements.find(({ type, points }) => type === 'arrow' && points.at(-1)[1] < 0);
  const line = drawnLine(back.points.map(([x, y]) => [back.x + x, back.y + y]));
  const label = textNamed(elements, 'invalidates the row');
  const inside = line.filter(([x, y]) => x > label.x && x < label.x + label.width && y > label.y && y < label.y + label.height);
  assert.deepEqual(inside, []);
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
  if (random() < 0.3) lines.splice(random() < 0.5 ? 0 : lines.length, 0, 'key["plum: the store"]:::legend'); // a legend belongs to the drawing, not to a fence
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

// How many of the 1000 generated texts have, at the first drawing, an arrow passing over a thing no detour took it around:
// 244 before the first drawing turned arrows around things.
const CROSSED_AT_MOST = 68;
// How many have a label over another, over a thing or across the border of a fence, or an arrow over a label, that
// neither its other side nor a detour took away: 147 with labels only on their free side, before the first drawing
// turned arrows around them; 107 before a label with no free place by the middle of its arrow went on along it; 71 when
// a label over a thing or across the border of a fence was not said; 134 before a label with no free place went under a
// line rather than over a name, 138 after, at the cost of 10 fewer names covered.
const LABELS_CROSSED_AT_MOST = 138;
// How many have the name of a fence under the line of an arrow or under a label: 210 with a line over one and 51 with a
// label over one before the page saw the names; 103 before a label with no free place went under a line rather than over one.
const NAMES_CROSSED_AT_MOST = 93;

test('the drawing of a valid text passes every measure at the first go, what its arrows pass over included, and each fence holds its own things and no other; few have an arrow passing over a thing, few a label covered, few the name of a fence', () => {
  let crossed = 0;
  let labelsCrossed = 0;
  let namesCrossed = 0;
  for (let seed = 1; seed <= 1000; seed += 1) {
    const { text, places: { boxes }, crossings } = drawn(generatedText(seed));
    const overName = ({ over }) => over.kind === 'fence name';
    crossed += crossings.some(isOverThing) ? 1 : 0;
    labelsCrossed += crossings.some((crossing) => !isOverThing(crossing) && !overName(crossing)) ? 1 : 0;
    namesCrossed += crossings.some(overName) ? 1 : 0;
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
  assert.ok(crossed <= CROSSED_AT_MOST, `${crossed} first drawings have an arrow passing over a thing`);
  assert.ok(labelsCrossed <= LABELS_CROSSED_AT_MOST, `${labelsCrossed} first drawings have a label covered`);
  assert.ok(namesCrossed <= NAMES_CROSSED_AT_MOST, `${namesCrossed} first drawings have the name of a fence covered`);
});

test('a text drawn again from the positions its SVG carries gives back the first drawing: no thing loses its place', () => {
  for (let seed = 1; seed <= 1000; seed += 1) {
    const text = readHoloText(generatedText(seed)).blocks[0].diagram;
    const first = placeThings(text);
    const carried = readPositions(`<svg><metadata>${positionsMarkup(first, text.things)}</metadata></svg>`, 'topic.svg');
    const again = placeAgain(text, carried);
    assert.deepEqual(again.news, [], `seed ${seed}`);
    assert.deepEqual(again.places, first, `seed ${seed}`);
  }
});

// The text with one card more, tied by an arrow to its first card, which takes one line more.
function grownText(markdown) {
  const [, card, words] = /^(\w+)\["([^"]*)"\]$/m.exec(markdown) ?? [];
  const more = card === undefined ? markdown : markdown.replace(`${card}["${words}"]`, `${card}["${words}<br>one line more"]`)
    .replace(/\n```\n$/, `\nadded["one card more"]\n${card} --> added\n\`\`\`\n`);
  return more;
}

// The text with one arrow more, from its first card to its last, two things it had already.
function rewiredText(markdown) {
  const cards = [...markdown.matchAll(/^(\w+)\["/gm)].map(([, card]) => card).filter((card) => card !== 'key');
  return cards.length < 2 ? markdown : markdown.replace(/\n```\n$/, `\n${cards[0]} -->|one arrow more| ${cards.at(-1)}\n\`\`\`\n`);
}

test('a text drawn again with a card more and a line more in a card, or with an arrow more between things it had, is never refused: what its arrows pass over anew is said', () => {
  for (let seed = 1; seed <= 1000; seed += 1) {
    const markdown = generatedText(seed);
    const first = drawn(markdown);
    const carried = readPositions(`<svg><metadata>${positionsMarkup(first.places, first.text.things, first.text.arrows, first.crossings)}</metadata></svg>`, 'topic.svg');
    for (const changed of [grownText, rewiredText]) {
      assert.doesNotThrow(() => drawingOf(readHoloText(changed(markdown)), carried, {}, 'topic.svg', 'the text topic.holo.md'), `seed ${seed}, ${changed.name}`);
    }
  }
});

// Runs draw.mjs, or another script beside it, in `directory` with no browser on the PATH: what it printed, and how it ended.
function run(directory, script, ...args) {
  try {
    return { output: execFileSync(process.execPath, [script, ...args], { cwd: directory, encoding: 'utf8', env: { PATH: '' }, stdio: 'pipe' }), status: 0 };
  } catch (error) {
    return { output: error.stderr, status: error.status };
  }
}

function inDirectory(use) {
  const directory = mkdtempSync(join(tmpdir(), 'holo-draw-'));
  try {
    use(directory, (name, ...block) => writeFileSync(join(directory, `${name}.holo.md`), textOf(...block)));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const placesIn = (svgPath) => readPositions(readFileSync(svgPath, 'utf8'), svgPath);

test('draw.mjs draws a text as an SVG beside it and prints its sentence; a text it cannot read is refused with the line, and nothing is written', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B');
    const drawnText = run(directory, drawPath, 'store.holo.md');
    assert.equal(drawnText.status, 0, drawnText.output);
    assert.match(drawnText.output, /^store\.svg\nPNG not written: no Chrome .*\nsays: the Patatine are one row in MySQL\nsource: db\/schema\.sql:42\n$/);
    assert.ok(readFileSync(join(directory, 'store.svg'), 'utf8').includes('>MySQL row</text>'));
    assert.deepEqual([...placesIn(join(directory, 'store.svg')).boxes.keys()], ['A', 'B']);
    assert.equal(existsSync(join(directory, 'store.excalidraw')), false);
    write('broken', 'A["MySQL row"]', 'A --> C');
    const refused = run(directory, drawPath, 'broken.holo.md');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /holo did not save broken\.svg; fix the text broken\.holo\.md, not the check:\n- line 9: the arrow names "C", which no thing declares/);
    assert.equal(existsSync(join(directory, 'broken.svg')), false);
  });
});

test('drawn again, a text keeps what was moved by hand, loses what it lost, and says where the new card went', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A --> B', 'B --> C');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const moved = run(directory, drawPath, 'store.holo.md', '--move', 'B', '400', '-20', '340', '--no-png');
    assert.equal(moved.status, 0, moved.output);
    const first = placesIn(join(directory, 'store.svg'));
    write('store', 'A["MySQL key"]', 'B["Mongo document"]', 'N["two prices"]', 'A --> B', 'B -.-> N');
    const again = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^store\.svg\nnew: N, in a provisional place beside B\nsays: /);
    const { boxes } = placesIn(join(directory, 'store.svg'));
    assert.deepEqual([boxes.get('A'), boxes.get('B'), boxes.has('C'), boxes.has('N')], [first.boxes.get('A'), { ...first.boxes.get('B'), x: 400, y: -20, width: 340 }, false, true]);
    const unknown = run(directory, drawPath, 'store.holo.md', '--move', 'Z', '0', '0');
    assert.deepEqual([unknown.status, unknown.output], [1, 'draw.mjs did not move anything: the text has no thing named "Z"\n']);
  });
});

test('a move that puts a thing over another is refused by naming the move to fix, not the text', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('A');
    const refused = run(directory, drawPath, 'store.holo.md', '--move', 'B', `${x}`, `${y}`, '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, new RegExp(`^holo did not save store\\.svg; fix --move B ${x} ${y}, not the check:\\n- cards "MySQL row" and "Mongo document" overlap`));
  });
});

test('a text with no sentence, drawn with a move, is refused by naming the text to fix, not the move', () => {
  inDirectory((directory) => {
    writeFileSync(join(directory, 'store.holo.md'), textOf('runner["runner"]', 'B["Mongo document"]', 'runner --> B').replace(/^Says: .*\n\n/, ''));
    const refused = run(directory, drawPath, 'store.holo.md', '--move', 'runner', '413', '492', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md, not the check:\n- no sentence/);
  });
});

test('drawn again, a card that takes lines more with no room where it stood is said moved by name; moved by hand, it stands where the move puts it and nothing is said of it', () => {
  inDirectory((directory, write) => {
    const lines = (words) => [`X["${words}"]`, 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z'];
    write('store', ...lines('shop init'));
    const old = readHoloText(textOf(...lines('shop init'))).blocks[0].diagram;
    const first = placeThings(old);
    const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
    const before = { boxes: new Map([at('X', 200, 20), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] };
    const drawnBefore = `<svg><metadata>${positionsMarkup(before, old.things)}</metadata></svg>`;
    writeFileSync(join(directory, 'store.svg'), drawnBefore);
    write('store', ...lines('shop init<br>for<br>every<br>till'));
    const again = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^store\.svg\nmoved: X, in a provisional place at the bottom\nsays: /);
    writeFileSync(join(directory, 'store.svg'), drawnBefore);
    const moved = run(directory, drawPath, 'store.holo.md', '--move', 'X', '600', '160', '--no-png');
    assert.equal(moved.status, 0, moved.output);
    assert.match(moved.output, /^store\.svg\nsays: /);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('X');
    assert.deepEqual([x, y], [600, 160]);
  });
});

test('drawn again, a card whose words no longer fit is drawn wider, and the command says it by name', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    write('store', 'A["MySQL row of every night shift"]', 'B["Mongo document"]', 'A --> B');
    const again = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^store\.svg\nwider: A, 329 px so its words fit\nsays: /);
  });
});

test('drawn again, a card that takes lines more and stays where it stood is drawn taller, and the command says it by name', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    write('store', 'A["MySQL row<br>one<br>two"]', 'B["Mongo document"]', 'A --> B');
    const again = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^store\.svg\ntaller: A, [\d.]+ px so its words fit\nsays: /);
  });
});

test('with --excalidraw the drawing is also written for Excalidraw, with the same boxes: render.mjs draws the same SVG from it', () => {
  inDirectory((directory, write) => {
    write('store', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'you["the cashier"]:::persona', 'you -->|reads| A');
    const drawn = run(directory, drawPath, 'store.holo.md', '--excalidraw', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    assert.match(drawn.output, /^store\.svg\nstore\.excalidraw\nsays: /);
    writeFileSync(join(directory, 'copy.excalidraw'), readFileSync(join(directory, 'store.excalidraw')));
    assert.equal(run(directory, renderPath, 'copy.excalidraw', '--no-png').status, 0);
    const withoutPositions = readFileSync(join(directory, 'store.svg'), 'utf8').replace(/<metadata>[\s\S]*<\/metadata>/, '');
    assert.equal(withoutPositions, readFileSync(join(directory, 'copy.svg'), 'utf8'));
  });
});

test('an SVG beside the text that carries no positions is not drawn over, and the command says why', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]');
    writeFileSync(join(directory, 'store.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');
    const refused = run(directory, drawPath, 'store.holo.md');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not draw over store\.svg, so nothing placed by hand is lost:\n- it carries no positions/);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');
  });
});

// A thing that changes size when its words change is made room for as a card grown wider is (place-again.mjs, refit).
const drawnAgain = (before, after) => {
  const first = placeThings(readHoloText(textOf(...before)).blocks[0].diagram);
  const carried = readPositions(`<svg><metadata>${positionsMarkup(first, readHoloText(textOf(...before)).blocks[0].diagram.things)}</metadata></svg>`, 'topic.svg');
  const read = readHoloText(textOf(...after));
  const text = read.blocks[0].diagram;
  assert.deepEqual(read.problems, []);
  const again = placeAgain(text, carried);
  const page = drawText({ says: read.says, sources: read.sources, ...text }, again.places, 'the text topic.holo.md');
  assert.ok(page.drawingFor('topic.excalidraw').elements.length > 0, 'the drawing passes every measure');
  return { first, again };
};

test('drawn again, a person whose caption grows over what stands beside it is placed as a new thing and the command says it by name', () => {
  const block = (caption) => ['A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', `you["${caption}"]:::persona`, 'A --> B', 'B --> C', 'you --> B'];
  const { again } = drawnAgain(block('cashier'), block('the cashier of the night shift, who closes the shop late'));
  assert.deepEqual(again.moved, [{ name: 'you', where: 'beside B' }]);
});

test('drawn again, a card that takes lines more brings down what is below it in its column by as much as it grew, and its fence grows', () => {
  const block = (words) => ['subgraph F["the store keeps"]', `A["${words}"]`, 'B["Mongo document"]', 'C["shop init"]', 'end', 'A -->|is copied every night into| B', 'B --> C'];
  const { first, again } = drawnAgain(block('MySQL row'), block('MySQL row<br>one<br>two<br>three<br>four'));
  const [before, now] = [first, again.places].map(({ boxes }) => [boxes.get('A'), boxes.get('B'), boxes.get('C'), boxes.get('F')]);
  const grew = now[0].height - before[0].height;
  assert.ok(grew > 0, 'A is taller');
  assert.deepEqual(now.slice(0, 3).map(({ y }) => y), [before[0].y, before[1].y + grew, before[2].y + grew]);
  assert.equal(now[3].y + now[3].height, before[3].y + before[3].height + grew);
  assert.deepEqual([again.news, again.moved], [[], []]);
});


// An SVG beside the text, as a drawing before would have left it, with `edit` moving things in it by hand.
function drawnBeforeWith(directory, markdown, edit) {
  const old = readHoloText(markdown).blocks[0].diagram;
  const { boxes, legends } = placeThings(old);
  const moved = new Map([...boxes].map(([name, box]) => [name, edit[name] === undefined ? box : { ...box, ...edit[name] }]));
  writeFileSync(join(directory, 'store.svg'), `<svg><metadata>${positionsMarkup({ boxes: moved, legends }, old.things)}</metadata></svg>`);
}

test('a refusal that comes from positions read from the SVG says to fix those positions by name, with the --move to give, not the text', () => {
  inDirectory((directory, write) => {
    const block = ['A["MySQL row"]', 'B["Mongo document"]', 'A --> B'];
    const markdown = textOf(...block);
    const { boxes } = placeThings(readHoloText(markdown).blocks[0].diagram);
    write('store', ...block);
    drawnBeforeWith(directory, markdown, { B: { x: boxes.get('A').x, y: boxes.get('A').y } });
    const refused = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the position of A \(--move A <x> <y>\) or the position of B \(--move B <x> <y>\), not the check:\n- cards "MySQL row" and "Mongo document" overlap/);
  });
});

test('a card that the SVG puts outside its fence is refused by naming the text and the card position, both, since either puts it wrong', () => {
  inDirectory((directory, write) => {
    const block = ['subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'B["Mongo document"]', 'A --> B'];
    const markdown = textOf(...block);
    const { boxes } = placeThings(readHoloText(markdown).blocks[0].diagram);
    write('store', ...block);
    drawnBeforeWith(directory, markdown, { A: { x: boxes.get('B').x + 400, y: boxes.get('B').y } });
    const refused = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or the position of A \(--move A <x> <y>\), not the check:\n- "A" is in fence "F" in the text, and stands outside it\n$/);
  });
});

test('a thing that the SVG keeps inside a fence the text no longer puts it in is refused by naming the text and the position, both', () => {
  inDirectory((directory, write) => {
    write('store', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'C["shop init"]', 'end', 'A --> C');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    write('store', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'C["shop init"]', 'A --> C');
    const refused = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or the position of C \(--move C <x> <y>\), not the check:\n- "C" stands inside fence "F", where the text does not put it\n$/);
  });
});

test('a text refused for what it says is fixed in the text, with its line, also when the SVG beside it carries positions', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> C');
    const refused = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md, not the check:\n- line 10: the arrow names "C", which no thing declares/);
  });
});

// The arrow elements of the `.excalidraw` drawn beside the text, as the points they pass, in absolute pixels.
const pathsDrawn = (directory) => JSON.parse(readFileSync(join(directory, 'store.excalidraw'), 'utf8')).elements.filter(({ type }) => type === 'arrow')
  .map(({ x, y, points }) => points.map(([dx, dy]) => [x + dx, y + dy]));
const arrowLines = (directory) => readFileSync(join(directory, 'store.svg'), 'utf8').split('\n').filter((line) => line.startsWith('{"kind":"arrow"'));

test('an arrow bent by --bend keeps its bends when the text is drawn again, and --bend with no points takes its bends away', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png', '--excalidraw').status, 0);
    const withNoBends = readFileSync(join(directory, 'store.svg'), 'utf8');
    assert.equal(pathsDrawn(directory)[0].length, 3, 'its two ends and the point its light arc passes');
    const bent = run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', '500,20', '500,150', '--no-png', '--excalidraw');
    assert.equal(bent.status, 0, bent.output);
    assert.deepEqual(arrowLines(directory), ['{"kind":"arrow","from":"A","to":"B","bends":[[500,20],[500,150]]}']);
    assert.deepEqual(pathsDrawn(directory)[0].slice(1, 3), [[500, 20], [500, 150]]);
    const again = run(directory, drawPath, 'store.holo.md', '--no-png', '--excalidraw');
    assert.equal(again.status, 0, again.output);
    assert.deepEqual(arrowLines(directory).length, 1);
    assert.deepEqual(pathsDrawn(directory)[0].slice(1, 3), [[500, 20], [500, 150]]);
    assert.equal(run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', '--no-png').status, 0);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), withNoBends);
  });
});

test('when a thing an arrow with bends joins is moved, the arrow follows its end and keeps its bends', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    assert.equal(run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', '500,20', '500,150', '--no-png').status, 0);
    const moved = run(directory, drawPath, 'store.holo.md', '--move', 'B', '20', '400', '--no-png', '--excalidraw');
    assert.equal(moved.status, 0, moved.output);
    const [path] = pathsDrawn(directory);
    const { y, height } = placesIn(join(directory, 'store.svg')).boxes.get('B');
    assert.deepEqual(path.slice(1, 3), [[500, 20], [500, 150]]);
    assert.equal(path.length, 4);
    assert.ok(Math.abs(path[3][1] - (y + height / 2)) <= height / 2 + 1, `the end lands on B: ${path[3]}`);
  });
});

test('--bend and --move can be given together, in either order, and --bend names the arrow by its things and its label', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const both = run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', 'becomes', '500,20', '--move', 'B', '20', '400', '--no-png');
    assert.equal(both.status, 0, both.output);
    assert.deepEqual(arrowLines(directory), ['{"kind":"arrow","from":"A","to":"B","label":"becomes","bends":[[500,20]]}']);
    assert.equal(run(directory, drawPath, 'store.holo.md', '--move', 'B', '20', '420', '--bend', 'A', 'B', '600,30', '--no-png').status, 0);
    assert.deepEqual(arrowLines(directory).map((line) => JSON.parse(line).bends), [[[500, 20]], [[600, 30]]]);
  });
});

test('the only arrow between two things is bent by them alone, and keeps its bends when its label is changed in the text', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|reads| B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const bent = run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', '500,20', '--no-png');
    assert.equal(bent.status, 0, bent.output);
    assert.deepEqual(arrowLines(directory), ['{"kind":"arrow","from":"A","to":"B","label":"reads","bends":[[500,20]]}']);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|works on| B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png', '--excalidraw').status, 0);
    assert.deepEqual(pathsDrawn(directory)[0].slice(1, 2), [[500, 20]]);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png', '--excalidraw').status, 0);
    assert.deepEqual(pathsDrawn(directory)[0].slice(1, 2), [[500, 20]]);
  });
});

test('a bend that no arrow of the text takes is said as dropped, after what is new and before what is crossed, and the drawing is written', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|x| B', 'A -->|y| B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', 'x', '500,20', '--no-png').status, 0);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|z| B', 'A -->|y| B');
    const again = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^dropped bends: arrow A → B labelled "x"$/m);
    assert.deepEqual(arrowLines(directory), []);
  });
});

test('a bend of the only arrow between two things stays on it when another arrow with no label is added', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|reads| B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', '500,20', '--no-png').status, 0);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|reads| B', 'A --> B');
    const again = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.doesNotMatch(again.output, /dropped bends/);
    assert.deepEqual(arrowLines(directory).map((line) => JSON.parse(line).label), ['reads']);
  });
});

test('a thing moved onto an arrow is refused by the arrow and the thing, and fixed by the move; nothing is written', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A -->|becomes| B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const before = readFileSync(join(directory, 'store.svg'), 'utf8');
    const refused = run(directory, drawPath, 'store.holo.md', '--move', 'C', '70', '80', '82', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or --move C 70 80 82, not the check:\n- arrow from "A" to "B" labelled "becomes" passes over card "C"/);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), before);
  });
});

test('a bend that makes an arrow pass over a thing is refused by the arrow and the thing, and fixed by the bend', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const { x, y, width, height } = placesIn(join(directory, 'store.svg')).boxes.get('C');
    const through = `${x + width / 2},${y + height / 2}`;
    const refused = run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', through, '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or the bends of the arrow \(--bend A B <x>,<y> \.\.\.\), not the check:\n- arrow from "A" to "B" passes over card "C"\n$/);
  });
});

test('--move and --bend together, with two arrows that have bends, refuse each problem by the hand that caused it: the thing moved now, and only the arrow bent now', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'D["Queue"]', 'E["Index"]', 'F["Log"]', 'A --> B', 'C --> D');
    const draw = (...args) => run(directory, drawPath, 'store.holo.md', '--no-png', ...args);
    assert.equal(draw().status, 0);
    const { boxes } = placesIn(join(directory, 'store.svg'));
    const [a, b, c, d, e] = ['A', 'B', 'C', 'D', 'E'].map((name) => boxes.get(name));
    const beside = [Math.max(a.x + a.width, b.x + b.width) + 40, (a.y + a.height + b.y) / 2];
    const through = (box) => `${box.x + box.width / 2},${box.y + box.height / 2}`;
    assert.equal(draw('--bend', 'A', 'B', beside.join(',')).status, 0);
    assert.equal(draw('--bend', 'C', 'D', `${c.x + c.width / 2},${(c.y + c.height + d.y) / 2}`).status, 0);
    const [x, y] = [beside[0] - 30, beside[1] - 20];
    const refused = draw('--bend', 'C', 'D', through(e), '--move', 'F', `${x}`, `${y}`);
    assert.equal(refused.status, 1);
    assert.equal(refused.output, `holo did not save store.svg; fix the text store.holo.md or --move F ${x} ${y}, not the check:\n- arrow from "A" to "B" passes over card "F"\n`
      + 'fix the text store.holo.md or the bends of the arrow (--bend C D <x>,<y> ...), not the check:\n- arrow from "C" to "D" passes over card "E"\n');
  });
});

test('an arrow the text adds over a thing a hand moved in a drawing before is said, not refused: only the hand of this drawing is', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    assert.equal(run(directory, drawPath, 'store.holo.md', '--move', 'C', '44', '250', '--no-png').status, 0);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'A --> C');
    const again = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^crosses: arrow A → C over B$/m);
  });
});

test('a thing moved by a few pixels under an arrow the text added over it is said as before, not refused: the hand did not bring the arrow there', () => {
  inDirectory((directory, write) => {
    write('ring', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C');
    assert.equal(run(directory, drawPath, 'ring.holo.md', '--no-png').status, 0);
    write('ring', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C', 'C --> A');
    const { x, y } = placesIn(join(directory, 'ring.svg')).boxes.get('B');
    const moved = run(directory, drawPath, 'ring.holo.md', '--move', 'B', `${x + 2}`, `${y}`, '--no-png');
    assert.equal(moved.status, 0, moved.output);
    assert.match(moved.output, /^crosses: arrow C → A over B$/m);
  });
});

test('a card moved by hand onto the way of an arrow the text added is refused: the hand brings the arrow over it', () => {
  inDirectory((directory, write) => {
    const ring = ['A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C'];
    write('ring', ...ring);
    assert.equal(run(directory, drawPath, 'ring.holo.md', '--no-png').status, 0);
    const { x, y } = placesIn(join(directory, 'ring.svg')).boxes.get('B');
    assert.equal(run(directory, drawPath, 'ring.holo.md', '--move', 'B', `${x + 300}`, `${y}`, '--no-png').status, 0);
    write('ring', ...ring, 'C --> A');
    const back = run(directory, drawPath, 'ring.holo.md', '--move', 'B', `${x}`, `${y}`, '--no-png');
    assert.equal(back.status, 1);
    assert.match(back.output, new RegExp(`^holo did not save ring\\.svg; fix the text ring\\.holo\\.md or --move B ${x} ${y}, not the check:\\n- arrow from "C" to "A" passes over card "B"`));
  });
});

test('two --move in one launch are applied in order and judged once, on the drawing with both: a first that overlaps two cards and a second that separates them passes', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('A');
    const both = run(directory, drawPath, 'store.holo.md', '--move', 'B', `${x}`, `${y}`, '--move', 'A', `${x + 600}`, `${y}`, '--no-png');
    assert.equal(both.status, 0, both.output);
    const { boxes } = placesIn(join(directory, 'store.svg'));
    assert.deepEqual([boxes.get('A').x, boxes.get('B').x], [x + 600, x]);
    const later = run(directory, drawPath, 'store.holo.md', '--move', 'A', '0', '0', '--move', 'A', `${x + 600}`, `${y + 300}`, '--no-png');
    assert.equal(later.status, 0, later.output);
    assert.deepEqual([placesIn(join(directory, 'store.svg')).boxes.get('A').x, placesIn(join(directory, 'store.svg')).boxes.get('A').y], [x + 600, y + 300]);
  });
});

test('a refusal names, for each thing, the --move that put it where it stands, not the first of the line', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'D["Queue"]', 'A -->|becomes| B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const before = readFileSync(join(directory, 'store.svg'), 'utf8');
    const refused = run(directory, drawPath, 'store.holo.md', '--move', 'D', '900', '900', '--move', 'C', '70', '80', '82', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or --move C 70 80 82, not the check:\n- arrow from "A" to "B" labelled "becomes" passes over card "C"/);
    assert.doesNotMatch(refused.output, /--move D/);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), before);
  });
});

test('two --bend in one launch are applied in order, and a refusal names the --bend of each arrow', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'D["Queue"]', 'E["Index"]', 'A --> B', 'C --> D');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const { boxes } = placesIn(join(directory, 'store.svg'));
    const [a, b, c, d, e] = ['A', 'B', 'C', 'D', 'E'].map((name) => boxes.get(name));
    const beside = (one, other) => `${Math.max(one.x + one.width, other.x + other.width) + 40},${(one.y + one.height + other.y) / 2}`;
    const both = run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', '1,1', '--bend', 'C', 'D', beside(c, d), '--bend', 'A', 'B', beside(a, b), '--no-png', '--excalidraw');
    assert.equal(both.status, 0, both.output);
    assert.deepEqual(arrowLines(directory).map((line) => JSON.parse(line).bends), [[beside(a, b).split(',').map(Number)], [beside(c, d).split(',').map(Number)]]);
    const through = (box) => `${box.x + box.width / 2},${box.y + box.height / 2}`;
    const refused = run(directory, drawPath, 'store.holo.md', '--bend', 'C', 'D', through(e), '--bend', 'A', 'B', beside(a, b), '--no-png');
    assert.equal(refused.status, 1);
    assert.equal(refused.output, 'holo did not save store.svg; fix the text store.holo.md or the bends of the arrow (--bend C D <x>,<y> ...), not the check:\n- arrow from "C" to "D" passes over card "E"\n');
  });
});

test('the command says nothing of any thing moved by hand in this launch, not only of one', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    write('store', 'A["MySQL row of every night shift"]', 'B["Mongo document of every night shift"]', 'A --> B');
    const moved = run(directory, drawPath, 'store.holo.md', '--move', 'A', '20', '20', '--move', 'B', '20', '400', '--no-png');
    assert.equal(moved.status, 0, moved.output);
    assert.doesNotMatch(moved.output, /^(wider|taller|moved|new):/m);
  });
});

test('a bend that does not clear a crossing the drawing has without it is said, not refused', () => {
  inDirectory((directory, write) => {
    const ring = ['A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C'];
    write('ring', ...ring);
    assert.equal(run(directory, drawPath, 'ring.holo.md', '--no-png').status, 0);
    write('ring', ...ring, 'C --> A');
    const { x, y, width, height } = placesIn(join(directory, 'ring.svg')).boxes.get('B');
    const bent = run(directory, drawPath, 'ring.holo.md', '--bend', 'C', 'A', `${x + width / 2},${y + height / 2}`, '--no-png');
    assert.equal(bent.status, 0, bent.output);
    assert.match(bent.output, /^crosses: arrow C → A over B$/m);
  });
});

test('an arrow the text adds whose arc passes over a card its straight line misses is said to cross it', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    // A and C 1000 px apart on one row: the arrow between them bows 36 px above the line through their middles, and B
    // stands between them with its bottom 15 px above that line.
    for (const [name, x, y] of [['A', 0, 300], ['C', 1000, 300], ['B', 500, 258]]) {
      assert.equal(run(directory, drawPath, 'store.holo.md', '--move', name, `${x}`, `${y}`, '--no-png').status, 0);
    }
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> C');
    const again = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^crosses: arrow A → C over B$/m);
  });
});

test('a first drawing turns an arrow that goes back up the column around what it passes over, writes its bends as --bend does, and says no crossing; drawn again unchanged it is the same, and --bend changes the bends', () => {
  inDirectory((directory, write) => {
    write('ring', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C', 'C --> A');
    const first = run(directory, drawPath, 'ring.holo.md', '--no-png');
    assert.equal(first.status, 0, first.output);
    assert.doesNotMatch(first.output, /^crosses:/m);
    const [ring] = placesIn(join(directory, 'ring.svg')).arrows;
    assert.deepEqual([ring.from, ring.to], ['C', 'A']);
    assert.ok(ring.bends.length > 0);
    const drawnFirst = readFileSync(join(directory, 'ring.svg'), 'utf8');
    const again = run(directory, drawPath, 'ring.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.doesNotMatch(again.output, /^crosses:/m);
    assert.equal(readFileSync(join(directory, 'ring.svg'), 'utf8'), drawnFirst);
    const left = ring.bends.map(([, y]) => `-200,${y}`);
    assert.equal(run(directory, drawPath, 'ring.holo.md', '--bend', 'C', 'A', ...left, '--no-png').status, 0);
    assert.deepEqual(placesIn(join(directory, 'ring.svg')).arrows[0].bends, ring.bends.map(([, y]) => [-200, y]));
  });
});

test('a first drawing turns an arrow from a thing on the left of the column to one on its right around the thing of the column it passes over', () => {
  const { crossings, text } = drawn(textOf(
    'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'P["the cashier"]:::persona', 'R["Report"]',
    'A --> B', 'B --> C', 'P --> B', 'B --> R', 'P --> R',
  ));
  assert.deepEqual(crossings, []);
  assert.ok(text.arrows.find(({ from, to }) => from === 'P' && to === 'R').bends.length > 0);
});

test('a card added in a fence with an arrow to it is drawn again and said, with what the arrows pass over, never refused', () => {
  inDirectory((directory, write) => {
    const engine = (...added) => write('evolvo',
      'subgraph repo["the engine of evolvo"]', 'ingest["ingest<br>telegram, terminal, letters"]', 'engine["engine<br>index.ts, queue"]',
      'funnel["funnel<br>5 checks"]', 'executors["executors<br>chat.send, register.add"]', 'hands["hands<br>worker in the fence"]', ...added.slice(0, 1), 'end',
      'subgraph home["home: a data folder"]', 'keys["card, keys, core"]', 'character["character<br>notebook, sheet"]', 'journal["journal and register"]', 'end',
      'funnel -->|lets through| executors', 'executors -->|writes| journal', 'executors -->|sends| hands', 'engine -.->|reads| keys', ...added.slice(1));
    engine();
    assert.equal(run(directory, drawPath, 'evolvo.holo.md', '--no-png').status, 0);
    engine('watchman["watchman<br>looks at the queue"]', 'engine -->|warns| watchman');
    const again = run(directory, drawPath, 'evolvo.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^new: watchman, in a provisional place /m);
    const said = [...again.output.matchAll(/^crosses: arrow (\S+) → (\S+) over (\S+)$/gm)].map(([, from, to, name]) => ({ from, to, over: { kind: 'thing', name } }));
    assert.deepEqual(said, placesIn(join(directory, 'evolvo.svg')).crossings);
  });
});

// The block of the holo of evolvo, where two labels stood one on the other and an arrow passed over a label.
const EVOLVO = [
  'padrone["padrone di casa"]:::persona',
  'subgraph repo["repo evolvo: il motore"]', 'ingest["ingest<br>telegram, terminale, carteggio"]', 'porta["porta d\'ingresso<br>ingresso-dell-evento"]',
  'motore["engine<br>index.ts, coda"]', 'runner["runner<br>sveglia il job"]', 'imbuto["imbuto<br>5 controlli"]',
  'exec["executors<br>chat.send, registro.add"]', 'mani["mani<br>operaio nel recinto"]', 'end',
  'subgraph casa["casa: cartella di dati"]', 'carte["carta, chiavi, nucleo"]', 'personaggio["personaggio<br>quaderno, scheda"]', 'journal["journal e registro"]', 'end',
  'pompiere["pompiere<br>fuori dal motore"]',
  'padrone -->|scrive| ingest', 'ingest -->|consegna l\'evento| porta', 'porta -->|accoda| motore', 'motore -->|sveglia| runner',
  'runner -->|legge| personaggio', 'runner -->|propone azioni| imbuto', 'imbuto -->|chiede il sì| padrone', 'imbuto -->|lascia passare| exec',
  'exec -->|scrive| journal', 'exec -->|manda| mani', 'motore -.->|legge| carte', 'pompiere -.->|rianima| motore', 'classDef persona fill:#fde7c8',
];

test('the first drawing of evolvo has no label over another and no arrow over a label', () => {
  const { crossings, elements } = drawn(textOf(...EVOLVO));
  assert.deepEqual(crossings.filter((crossing) => !isOverThing(crossing)), []);
  const labels = elements.filter(({ type, fontSize }) => type === 'text' && fontSize === 14);
  const overlapping = labels.flatMap((label, index) => labels.slice(index + 1).filter((other) => !apart(label, other)).map((other) => `${label.text} on ${other.text}`));
  assert.deepEqual(overlapping, []);
});

test('the command says a label over the border of a fence or over a thing by its words and its arrow', () => {
  assert.equal(crossingSaid({ from: 'runner', to: 'personaggio', label: 'legge', over: { kind: 'border', fence: 'repo' } }), 'crosses: label "legge" of runner → personaggio over the border of repo');
  assert.equal(crossingSaid({ from: 'A', to: 'B', label: 'becomes', over: { kind: 'thing', name: 'C' } }), 'crosses: label "becomes" of A → B over C');
});

test('the command says a line or a label over the name of a fence by the name of its fence', () => {
  const over = { kind: 'fence name', fence: 'reg', box: { x: 14, y: 10, width: 40, height: 20 } };
  assert.equal(crossingSaid({ from: 'sistema', to: 'sist', over }), 'crosses: arrow sistema → sist over the name of reg');
  assert.equal(crossingSaid({ from: 'A', to: 'B', label: 'becomes', over }), 'crosses: label "becomes" of A → B over the name of reg');
});

test('a crossing over each kind of what it can pass over is said by its line, and is the same as itself wherever a label or a name stands, as no other', () => {
  const box = { x: 14, y: 10, width: 40, height: 20 };
  const overs = [
    [{ kind: 'thing', name: 'C' }, 'C'],
    [{ kind: 'border', fence: 'F' }, 'the border of F'],
    [{ kind: 'label', from: 'C', to: 'D', label: 'reads', box }, 'label "reads" of C → D'],
    [{ kind: 'fence name', fence: 'F', box }, 'the name of F'],
  ];
  const crossings = overs.map(([over]) => ({ from: 'A', to: 'B', label: 'becomes', over }));
  assert.deepEqual(crossings.map((crossing) => crossingSaid(crossing)), overs.map(([, said]) => `crosses: label "becomes" of A → B over ${said}`));
  const elsewhere = crossings.map((crossing) => ({ ...crossing, over: { ...crossing.over, ...(crossing.over.box && { box: { ...box, x: 200 } }) } }));
  assert.deepEqual(crossings.map((crossing) => elsewhere.findIndex(sameCrossing(crossing))), [0, 1, 2, 3]);
});

test('the first drawing of evolvo has no label across the border of a fence', () => {
  const { text, places: { boxes }, elements } = drawn(textOf(...EVOLVO));
  const labels = elements.filter(({ type, fontSize }) => type === 'text' && fontSize === 14);
  const across = text.things.filter(({ kind }) => kind === 'fence').flatMap(({ name }) => labels
    .filter((label) => !apart(label, boxes.get(name)) && !holds(boxes.get(name), label)).map((label) => `${label.text} on ${name}`));
  assert.deepEqual(across, []);
});

test('an arrow the text adds over the label of another arrow is drawn and said, by the words of that label and its arrow', () => {
  inDirectory((directory, write) => {
    const cards = ['A["one row"]', 'B["one document"]', 'C["cache"]', 'D["log"]'];
    write('store', ...cards);
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const { boxes } = placesIn(join(directory, 'store.svg'));
    // A and B on one row, C above the middle between them and D below it: the arrow from C to D passes over the label
    // of the arrow from A to B, which stands below the middle of it: the arrows are close enough that the places further
    // along its stretch are covered too.
    const middle = (boxes.get('A').width + 330) / 2;
    const moves = [['A', 0, 300], ['B', 330, 300], ['C', middle - boxes.get('C').width / 2, 0], ['D', middle - boxes.get('D').width / 2, 600]];
    assert.equal(run(directory, drawPath, 'store.holo.md', ...moves.flatMap(([name, x, y]) => ['--move', name, `${x}`, `${y}`]), '--no-png').status, 0);
    write('store', ...cards, 'A -->|is read every night by| B', 'C --> D');
    const again = run(directory, drawPath, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^crosses: arrow C → D over label "is read every night by" of A → B$/m);
    assert.deepEqual(placesIn(join(directory, 'store.svg')).crossings, []);
  });
});

test('an arrow the text adds between things that were there, passing over cards, is drawn again and said, never refused', () => {
  inDirectory((directory, write) => {
    const evolvo = (...added) => write('evolvo', ...EVOLVO, ...added);
    evolvo();
    assert.equal(run(directory, drawPath, 'evolvo.holo.md', '--no-png').status, 0);
    evolvo('padrone -->|legge| journal');
    const again = run(directory, drawPath, 'evolvo.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    const said = [...again.output.matchAll(/^crosses: arrow padrone → journal over (\S+)$/gm)].map(([, over]) => over);
    assert.deepEqual(said.sort(), ['personaggio', 'porta']);
  });
});

test('--bend with an arrow the text does not have is refused by its things, and nothing is written', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(run(directory, drawPath, 'store.holo.md', '--no-png').status, 0);
    const before = readFileSync(join(directory, 'store.svg'), 'utf8');
    const refused = run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'Z', '500,20', '--no-png');
    assert.deepEqual([refused.status, refused.output], [1, 'draw.mjs did not bend anything: the text has no arrow from "A" to "Z"\n']);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), before);
    const unlabelled = run(directory, drawPath, 'store.holo.md', '--bend', 'A', 'B', 'reads', '500,20', '--no-png');
    assert.equal(unlabelled.output, 'draw.mjs did not bend anything: the text has no arrow from "A" to "B" labelled "reads", only the one with no label\n');
    const incomplete = run(directory, drawPath, 'store.holo.md', '--bend', 'A', '--no-png');
    assert.match(incomplete.output, /^draw\.mjs: usage: node draw\.mjs.*--move .*\.\.\. .*--bend .*\.\.\. \(--move and --bend can be repeated\)/);
  });
});

test('the label of an arrow with bends stands above its longest stretch, or beside it when that stretch goes down the column', () => {
  const { says, sources, blocks: [{ diagram }] } = readHoloText(textOf('A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B'));
  const text = { says, sources, ...diagram };
  const places = placeThings(text);
  const [a, b] = ['A', 'B'].map((name) => places.boxes.get(name));
  const [aMiddle, bMiddle] = [a, b].map(({ y, height }) => y + height / 2);
  const drawnWith = (bends) => drawText({ ...text, arrows: [{ ...text.arrows[0], bends }] }, places, 'the text topic.holo.md').drawingFor('topic.excalidraw').elements;
  const farRight = Math.max(a.x + a.width, b.x + b.width) + 400;
  const across = drawnWith([[farRight, aMiddle], [farRight, bMiddle]]);
  const { points: first } = across.find(({ type }) => type === 'arrow');
  assert.equal(first.length, 4);
  const [acrossLabel] = across.filter(({ text: content }) => content === 'becomes');
  const stretchAcross = Math.abs(first[1][0] - first[0][0]);
  assert.ok(stretchAcross > Math.abs(first[2][1] - first[1][1]), 'the first stretch is the longest');
  assert.ok(acrossLabel.y + acrossLabel.height <= aMiddle && Math.abs(acrossLabel.x + acrossLabel.width / 2 - (a.x + a.width + stretchAcross / 2)) <= 1, 'above the middle of the first stretch');
  const nearRight = Math.max(a.x + a.width, b.x + b.width) + 40;
  const down = drawnWith([[nearRight, aMiddle], [nearRight, bMiddle]]);
  const downLabel = textNamed(down, 'becomes');
  assert.ok(downLabel.x > nearRight && downLabel.y > aMiddle && downLabel.y + downLabel.height < bMiddle, 'beside the stretch down the column, between its ends');
});

test('a first drawing with a --move turns no arrow around the place a thing was moved away from', () => {
  const read = readHoloText(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A -->|becomes| B', 'B -->|is copied to| C', 'C -->|invalidates the row| A'));
  const { text, places, crossings } = drawingOf(read, undefined, { moves: [{ name: 'B', x: 600, y: 140, size: [] }] }, 'ring.svg', 'the text ring.holo.md');
  const closing = text.arrows.find(({ from, to }) => from === 'C' && to === 'A');
  assert.equal(places.boxes.get('B').x, 600);
  assert.deepEqual(closing.bends, [], 'C to A goes straight up the column B left');
  assert.deepEqual(crossings, []);
});

test('a first drawing with a --move turns around the thing moved onto the way of an arrow, since a detour frees it', () => {
  const read = readHoloText(textOf('A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A -->|becomes| B'));
  const { text, crossings } = drawingOf(read, undefined, { moves: [{ name: 'C', x: 64, y: 82, size: [] }] }, 'ring.svg', 'the text ring.holo.md');
  assert.equal(text.arrows[0].bends.length, 1, 'A to B bends around C');
  assert.deepEqual(crossings, []);
});

test('what an arrow passes over, of a kind strokes.mjs gives and refusals.mjs does not name, stops the program naming the kind instead of becoming a thing', () => {
  const arrow = { from: 'A', to: 'B' };
  assert.deepEqual(crossingNamed({ arrow, part: 'line', over: { kind: 'card', name: 'C' } }), { from: 'A', to: 'B', over: { kind: 'thing', name: 'C' } });
  assert.deepEqual(crossingNamed({ arrow, part: 'line', over: { kind: 'fence', name: 'F' } }).over, { kind: 'border', fence: 'F' });
  assert.throws(() => crossingNamed({ arrow, part: 'line', over: { kind: 'banner', name: 'C' } }), /"banner"/);
});
