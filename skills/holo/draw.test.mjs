import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drawCommand } from './draw.mjs';
import { blockTitleRoom } from './holo.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { positionLines, positionsOf, readPositionLines } from './flowchart-positions.mjs';
import { crossingNamed, crossingSaid, sameCrossing } from './refusals.mjs';
import { EVOLVO, textOf } from './texts-for-tests.mjs';
import { readZone, withZone } from './zone.mjs';

const drawPath = new URL('./draw.mjs', import.meta.url).pathname;
const renderPath = new URL('./render.mjs', import.meta.url).pathname;

// Launches draw.mjs, or another script beside it, as a command in `directory` with no browser on the PATH: what it printed, and how it ended.
// Only what the command is as a command is tried this way; the drawing is tried by `drawIn`, which is much faster.
function run(directory, script, ...args) {
  try {
    return { output: execFileSync(process.execPath, [script, ...args], { cwd: directory, encoding: 'utf8', env: { PATH: '' }, stdio: 'pipe' }), status: 0 };
  } catch (error) {
    return { output: error.stderr, status: error.status };
  }
}

// Runs the command of draw.mjs in `directory` in this process, with no browser on the PATH: what it printed (what it said on stderr when it
// ended with a code other than 0), and how it ended.
function drawIn(directory, ...args) {
  const [stdout, stderr] = [[], []];
  const status = drawCommand(args, { directory, environment: { PATH: '' }, stdout: (text) => stdout.push(text), stderr: (text) => stderr.push(text) });
  return { output: (status === 0 ? stdout : stderr).join(''), status };
}

// Writes the text `name` with the lines `block`, keeping its zone of holo as Claude does when it changes a block.
function writeKeepingZone(directory, name, ...block) {
  const textPath = join(directory, `${name}.holo.md`);
  const written = existsSync(textPath) ? readFileSync(textPath, 'utf8') : '';
  writeFileSync(textPath, `${textOf(...block)}${written.slice(readZone(written, textPath).text.length)}`);
}

function inDirectory(use) {
  const directory = mkdtempSync(join(tmpdir(), 'holo-draw-'));
  try {
    return use(directory, (name, ...block) => writeKeepingZone(directory, name, ...block));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const textBeside = (svgPath) => svgPath.replace(/\.svg$/, '.holo.md');
// The positions the zone of the text beside the SVG at `svgPath` carries, as the flowchart reads them.
function placesIn(svgPath) {
  const { positions, problems } = readPositionLines(readZone(readFileSync(textBeside(svgPath), 'utf8'), textBeside(svgPath)).zone.lines.map(({ line }) => line));
  assert.deepEqual(problems, []);
  return positions;
}
// An SVG as draw.mjs wrote it before the zone, carrying the positions `positions` in its metadata.
const svgBeforeTheZone = (positions) => `<svg><metadata><holo-places version="1">\n${positionLines(positions).map((line) => `${JSON.stringify(line)}\n`).join('')}</holo-places></metadata></svg>`;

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

test('draw.mjs launched as a command with a wrong command line, or a text that is not there, says why on stderr and ends with 1', () => {
  inDirectory((directory) => {
    const wrong = run(directory, drawPath, 'store.holo.md', '--nope');
    assert.equal(wrong.status, 1);
    assert.match(wrong.output, /^draw\.mjs: usage: node draw\.mjs /);
    assert.deepEqual(run(directory, drawPath, 'store.holo.md'), { output: 'draw.mjs: file not found: store.holo.md\n', status: 1 });
  });
});

test('drawn again, a text keeps what was moved by hand, loses what it lost, and says where the new card went', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["shop init"]', 'A --> B', 'B --> C');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const moved = drawIn(directory, 'store.holo.md', '--move', 'B', '400', '-20', '340', '--no-png');
    assert.equal(moved.status, 0, moved.output);
    const first = placesIn(join(directory, 'store.svg'));
    write('store', 'A["MySQL key"]', 'B["Mongo document"]', 'N["two prices"]', 'A --> B', 'B -.-> N');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\nnew: N, in a provisional place beside B\nsays: /);
    const { boxes } = placesIn(join(directory, 'store.svg'));
    assert.deepEqual([boxes.get('A'), boxes.get('B'), boxes.has('C'), boxes.has('N')], [first.boxes.get('A'), { ...first.boxes.get('B'), x: 400, y: -20, width: 340 }, false, true]);
    const unknown = drawIn(directory, 'store.holo.md', '--move', 'Z', '0', '0');
    assert.deepEqual([unknown.status, unknown.output], [1, 'draw.mjs did not move anything: the text has no thing named "Z"\n']);
  });
});

test('segments given their width and height in the command stand in a row, touching, and drawn again from the zone keep their size', () => {
  inDirectory((directory, write) => {
    const block = ['name["scrivere"]:::text', 'done[" "]:::full', 'todo[" "]', 'you["tu"]:::persona', 'name --> you', 'classDef full fill:#d8d8d8'];
    write('bar', ...block);
    const moved = drawIn(directory, 'bar.holo.md', '--no-png', '--move', 'name', '32', '20', '--move', 'done', '32.1', '50', '46.7', '14', '--move', 'todo', '78.8', '50', '31.2', '14', '--move', 'you', '60', '140');
    assert.equal(moved.status, 0, moved.output);
    write('bar', ...block.map((line) => line.replace('scrivere', 'scritto')));
    const again = drawIn(directory, 'bar.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.doesNotMatch(again.output, /^(moved|new|wider|taller):/m);
    const { boxes } = placesIn(join(directory, 'bar.svg'));
    assert.deepEqual([boxes.get('done'), boxes.get('todo')], [{ kind: 'segment', x: 32.1, y: 50, width: 46.7, height: 14 }, { kind: 'segment', x: 78.8, y: 50, width: 31.2, height: 14 }]);
  });
});

test('a move that puts a thing over another is refused by naming the move to fix, not the text', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('A');
    const refused = drawIn(directory, 'store.holo.md', '--move', 'B', `${x}`, `${y}`, '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, new RegExp(`^holo did not save store\\.svg; fix --move B ${x} ${y}, not the check:\\n- cards "MySQL row" and "Mongo document" overlap`));
  });
});

test('a move that puts a person over a card is refused as it is for two cards: by naming the move to fix', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'you["the cashier"]:::persona', 'you --> A');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('A');
    const refused = drawIn(directory, 'store.holo.md', '--move', 'you', `${x}`, `${y}`, '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, new RegExp(`^holo did not save store\\.svg; fix --move you ${x} ${y}, not the check:\\n- (person "the cashier" and card "MySQL row"|card "MySQL row" and person "the cashier") overlap`));
  });
});

test('a text with no sentence, drawn with a move, is refused by naming the text to fix, not the move', () => {
  inDirectory((directory) => {
    writeFileSync(join(directory, 'store.holo.md'), textOf('runner["runner"]', 'B["Mongo document"]', 'runner --> B').replace(/^Says: .*\n\n/, ''));
    const refused = drawIn(directory, 'store.holo.md', '--move', 'runner', '413', '492', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md, not the check:\n- no sentence/);
  });
});

test('drawn again, a card that takes lines more with no room where it stood is said taller and moved by name; moved by hand, it stands where the move puts it and only its size is said', () => {
  inDirectory((directory, write) => {
    const lines = (words) => [`X["${words}"]`, 'Y["MySQL row"]', 'Z["Mongo document"]', 'Y --> Z'];
    write('store', ...lines('shop init'));
    const old = readHoloText(textOf(...lines('shop init'))).blocks[0].diagram;
    const first = placeThings(old);
    const at = (name, x, y) => [name, { ...first.boxes.get(name), x, y }];
    const before = { boxes: new Map([at('X', 200, 20), at('Y', 20, 100), at('Z', 380, 100)]), legends: [] };
    writeFileSync(join(directory, 'store.svg'), svgBeforeTheZone(positionsOf(before, old.things)));
    write('store', ...lines('shop init<br>for<br>every<br>till'));
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^store\.svg\ntaller: X, 122 px so its words fit\nmoved: X, in a provisional place at the bottom\nsays: /);
    const textPath = join(directory, 'store.holo.md');
    const { text } = readZone(readFileSync(textPath, 'utf8'), textPath);
    writeFileSync(textPath, withZone(text, readFileSync(join(directory, 'store.svg'), 'utf8'), positionLines(positionsOf(before, old.things))));
    const moved = drawIn(directory, 'store.holo.md', '--move', 'X', '600', '160', '--no-png');
    assert.equal(moved.status, 0, moved.output);
    assert.match(moved.output, /^store\.svg\ntaller: X, 122 px so its words fit\nsays: /);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('X');
    assert.deepEqual([x, y], [600, 160]);
  });
});

test('drawn again, a card whose words no longer fit is drawn wider, and the command says it by name', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    write('store', 'A["MySQL row of every night shift"]', 'B["Mongo document"]', 'A --> B');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\nwider: A, 329 px so its words fit\nsays: /);
  });
});

test('drawn again, a fence whose name no longer fits is drawn wider, said by name as a card is; one a --move makes too narrow for its name is drawn from that place as wide as the name needs, said the same way', () => {
  inDirectory((directory, write) => {
    write('store', 'subgraph F["shop"]', 'A["row"]', 'end');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    write('store', 'subgraph F["the store keeps every night"]', 'A["row"]', 'end');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\nwider: F, [\d.]+ px so its words fit\nsays: /);
    const { width } = placesIn(join(directory, 'store.svg')).boxes.get('F');
    const narrow = drawIn(directory, 'store.holo.md', '--move', 'F', '0', '0', '200', '200', '--no-png');
    assert.equal(narrow.status, 0, narrow.output);
    assert.match(narrow.output, new RegExp(`^store\\.svg\nwider: F, ${width} px so its words fit\nsays: `));
    assert.deepEqual(placesIn(join(directory, 'store.svg')).boxes.get('F'), { kind: 'fence', x: 0, y: 0, width, height: 200 });
  });
});

test('drawn again from a drawing whose fence has a card under its name, the card comes down below the name, said moved with the fence taller, also when the command gives the card its place under the name', () => {
  const block = ['subgraph F["the store keeps<br>every night"]', 'A["row"]', 'end', 'B["Mongo document"]', 'F --> B'];
  const saved = [
    { name: 'F', kind: 'fence', x: 20, y: 20, width: 260, height: 122 }, { name: 'A', kind: 'card', x: 44, y: 64, width: 100, height: 54.5 }, { name: 'B', kind: 'card', x: 20, y: 400, width: 200, height: 54.5 },
  ];
  const againWith = (...move) => inDirectory((directory, write) => {
    write('store', ...block);
    const textPath = join(directory, 'store.holo.md');
    writeFileSync(textPath, withZone(readFileSync(textPath, 'utf8'), '<svg/>', saved));
    const again = drawIn(directory, 'store.holo.md', '--move', ...move, '--no-png');
    assert.equal(again.status, 0, again.output);
    return again.output.slice(0, again.output.indexOf('says: '));
  });
  const roomSaid = /taller: F, [\d.]+ px so what it holds fits\nmoved: A, in a provisional place so the name of F has room\n$/;
  assert.match(againWith('B', '20', '420'), roomSaid);
  assert.match(againWith('A', '44', '60'), roomSaid);
});

test('a text the zone was written for is drawn again, written and said when holo now draws it otherwise: a card under the name of its fence, a fence narrower than its name, a participant narrower than its words; the launch after is unchanged', () => {
  const fence = (width) => ({ name: 'F', kind: 'fence', x: 20, y: 20, width, height: 122 });
  const card = (y) => ({ name: 'A', kind: 'card', x: 44, y, width: 100, height: 54.5 });
  const scenes = [
    [textOf('subgraph F["the store keeps<br>every night"]', 'A["row"]', 'end'), [fence(260), card(64)], /^store\.svg\ntaller: F, [\d.]+ px so what it holds fits\nmoved: A, in a provisional place so the name of F has room\nsays: /],
    [textOf('subgraph F["the store keeps every night"]', 'A["row"]', 'end'), [fence(160), card(69)], /^store\.svg\nwider: F, [\d.]+ px so its words fit\nsays: /],
    [textOf('X').replace(/flowchart TB\nX/, 'sequenceDiagram\nparticipant A as the cashier of the night'), [{ name: 'A', kind: 'card', x: 20, y: 20, width: 60, height: 54.5 }], /^store\.svg\nwider: A, [\d.]+ px so its words fit\nsays: /],
    [textOf('subgraph F["the store keeps<br>every night"]', 'A["row"]', 'end', 'X["row"]', 'Y["row"]', 'X --> Y'), [
      fence(260), card(64), ...[['X', 320], ['Y', -200]].map(([name, x]) => ({ ...card(64), name, x })),
    ], /\nmoved: A, .*\ncrosses: arrow X → Y over A\nsays: /, /^unchanged: store\.svg\ncrosses: arrow X → Y over A\nsays: /],
  ];
  for (const [text, saved, said, next = /^unchanged: store\.svg\nsays: /] of scenes) {
    inDirectory((directory) => {
      const [textPath, svgPath] = ['store.holo.md', 'store.svg'].map((file) => join(directory, file));
      writeFileSync(svgPath, '<svg/>');
      writeFileSync(textPath, withZone(text, '<svg/>', saved));
      assert.match(drawIn(directory, 'store.holo.md', '--no-png').output, said);
      const written = [textPath, svgPath].map((file) => readFileSync(file, 'utf8'));
      assert.notEqual(written[1], '<svg/>');
      assert.match(drawIn(directory, 'store.holo.md', '--no-png').output, next);
      assert.deepEqual([textPath, svgPath].map((file) => readFileSync(file, 'utf8')), written);
    });
  }
});

test('drawn again, a card that takes lines more and stays where it stood is drawn taller, and the command says it by name, and the card below that made room for it', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    write('store', 'A["MySQL row<br>one<br>two"]', 'B["Mongo document"]', 'A --> B');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\ntaller: A, [\d.]+ px so its words fit\nmoved: B, in a provisional place so what is new or grew has room\nsays: /);
  });
});

test('with --excalidraw the drawing is also written for Excalidraw, with the same boxes: render.mjs draws the same SVG from it', () => {
  inDirectory((directory, write) => {
    write('store', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'you["the cashier"]:::persona', 'you -->|reads| A');
    const drawn = drawIn(directory, 'store.holo.md', '--excalidraw', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    assert.match(drawn.output, /^store\.svg\nstore\.excalidraw\nsays: /);
    writeFileSync(join(directory, 'copy.excalidraw'), readFileSync(join(directory, 'store.excalidraw')));
    assert.equal(run(directory, renderPath, 'copy.excalidraw', '--no-png').status, 0);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), readFileSync(join(directory, 'copy.svg'), 'utf8'));
  });
});

test('a text with the shapes is drawn, its --excalidraw file holds each shape as closed lines Excalidraw has, render.mjs draws the same SVG from it, and a card that changes shape stays and says it grew', () => {
  inDirectory((directory, write) => {
    write('store', 'ask{"go on?"}', 'base[("the store")]', 'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'ask --> base', 'base --> paper', 'paper --> sky');
    const drawn = drawIn(directory, 'store.holo.md', '--excalidraw', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    const elements = JSON.parse(readFileSync(join(directory, 'store.excalidraw'), 'utf8')).elements;
    assert.deepEqual(elements.filter(({ type, polygon }) => type === 'line' && polygon).map(({ backgroundColor }) => backgroundColor), Array(4).fill('#2b3340'));
    writeFileSync(join(directory, 'copy.excalidraw'), readFileSync(join(directory, 'store.excalidraw')));
    assert.equal(run(directory, renderPath, 'copy.excalidraw', '--no-png').status, 0);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), readFileSync(join(directory, 'copy.svg'), 'utf8'));
    write('store', 'ask["go on?"]', 'base[("the store")]', 'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'ask --> base', 'base --> paper', 'paper --> sky');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\n/);
    write('store', 'ask{"go on?"}', 'base[("the store")]', 'paper@{ shape: doc, label: "the report" }', 'sky@{ shape: cloud, label: "the net" }', 'ask --> base', 'base --> paper', 'paper --> sky');
    const back = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(back.status, 0, back.output);
    assert.match(back.output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\n(?:wider: ask, \d+ px so its words fit\n)?taller: ask, [\d.]+ px so its words fit\n/);
  });
});

test('a diamond drawn again unchanged leaves the SVG and the zone byte for byte as they were, also after a --move gave it a width, which its height follows', () => {
  inDirectory((directory, write) => {
    const written = () => ['store.svg', 'store.holo.md'].map((name) => readFileSync(join(directory, name), 'utf8'));
    const draw = (...moves) => {
      const { output, status } = drawIn(directory, 'store.holo.md', ...moves, '--no-png');
      assert.equal(status, 0, output);
      return { output, files: written(), ask: placesIn(join(directory, 'store.svg')).boxes.get('ask') };
    };
    write('store', 'ask{"is the row in the store?"}', 'base["the store"]', 'ask --> base');
    const first = draw();
    assert.deepEqual(draw().files, first.files);
    write('store', 'ask{"stored?"}', 'base["the store"]', 'ask --> base');
    const shorter = draw();
    assert.deepEqual([shorter.ask.width, shorter.ask.height], [first.ask.width, first.ask.height]);
    const moved = draw('--move', 'ask', '600', '20', '400');
    assert.deepEqual([moved.ask.width, moved.ask.height], [400, 200]);
    assert.doesNotMatch(moved.output, /^(?:wider|taller):/m);
    assert.deepEqual(draw().files, moved.files);
  });
});

const OPENING = '<!-- holo: written by draw.mjs, do not edit';
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

test('a drawing writes the zone at the bottom of the text, with the imprint of the SVG and the positions, and leaves every other byte of the text as it was; the SVG is only the drawing', () => {
  inDirectory((directory) => {
    const textPath = join(directory, 'store.holo.md');
    const markdown = `${textOf('A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B')}\nProse for Claude, with no line break at the end.`;
    writeFileSync(textPath, markdown);
    const drawn = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    const written = readFileSync(textPath, 'utf8');
    const svg = readFileSync(join(directory, 'store.svg'), 'utf8');
    assert.ok(written.startsWith(`${markdown}\n${OPENING}\n`));
    assert.ok(written.endsWith('\n-->\n'));
    assert.equal(JSON.parse(written.slice(markdown.length).split('\n')[2]).svg, sha256(svg));
    assert.deepEqual([...placesIn(join(directory, 'store.svg')).boxes.keys()], ['A', 'B']);
    assert.doesNotMatch(svg, /<metadata|holo-places/);
    assert.equal(drawIn(directory, 'store.holo.md', '--move', 'B', '400', '300', '--no-png').status, 0);
    assert.equal(readZone(readFileSync(textPath, 'utf8'), textPath).text, markdown);
  });
});

test('a holo drawn before the zone is read once from its SVG: the zone takes its positions line for line, and the SVG is written again without them', () => {
  inDirectory((directory, write) => {
    const textPath = join(directory, 'store.holo.md');
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'k["plum: the store"]:::legend', 'A -->|becomes| B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png', '--move', 'B', '400', '300', '--bend', 'A', 'B', '500,20').status, 0);
    const svg = readFileSync(join(directory, 'store.svg'), 'utf8');
    const zoneLines = readFileSync(textPath, 'utf8').split('\n').filter((line) => line.startsWith('{"name"') || line.startsWith('{"kind"'));
    const places = `<holo-places version="1">\n${zoneLines.map((line) => `${line}\n`).join('')}</holo-places>`;
    writeFileSync(join(directory, 'store.svg'), svg.replace('<rect', `<metadata>${places}</metadata><rect`));
    writeFileSync(textPath, readZone(readFileSync(textPath, 'utf8'), textPath).text);
    const migrated = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(migrated.status, 0, migrated.output);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), svg);
    assert.deepEqual(readFileSync(textPath, 'utf8').split('\n').filter((line) => line.startsWith('{"name"') || line.startsWith('{"kind"')), zoneLines);
  });
});

test('an SVG deleted beside a text with its zone is drawn again from the zone: nothing placed by hand is lost', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png', '--move', 'B', '400', '300').status, 0);
    const svg = readFileSync(join(directory, 'store.svg'), 'utf8');
    rmSync(join(directory, 'store.svg'));
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), svg);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('B');
    assert.deepEqual([x, y], [400, 300]);
  });
});

test('a refused drawing writes nothing, neither the SVG nor the text', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const [svg, text] = ['store.svg', 'store.holo.md'].map((name) => readFileSync(join(directory, name), 'utf8'));
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('A');
    assert.equal(drawIn(directory, 'store.holo.md', '--move', 'B', `${x}`, `${y}`, '--no-png').status, 1);
    assert.deepEqual(['store.svg', 'store.holo.md'].map((name) => readFileSync(join(directory, name), 'utf8')), [svg, text]);
  });
});

test('an SVG beside the text that carries no positions is not drawn over, and the command says why', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]');
    writeFileSync(join(directory, 'store.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');
    const refused = drawIn(directory, 'store.holo.md');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not draw over store\.svg, so nothing placed by hand is lost:\n- it carries no positions/);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');
    assert.equal(readFileSync(join(directory, 'store.holo.md'), 'utf8'), textOf('A["MySQL row"]'));
  });
});

test('an SVG changed by a byte after the drawing is refused with the message, and neither the text nor the SVG is written; the text changed too does not change that', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    const textPath = join(directory, 'store.holo.md');
    const svgPath = join(directory, 'store.svg');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    writeFileSync(svgPath, `${readFileSync(svgPath, 'utf8')} `);
    const message = /^holo did not draw over store\.svg: it was changed outside holo, so nothing done by hand is lost\. Move the file away \(or delete it\) and draw again\n$/;
    const [svg, text] = [svgPath, textPath].map((path) => readFileSync(path, 'utf8'));
    const refused = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, message);
    writeFileSync(textPath, text.replace('MySQL row', 'MySQL key'));
    const refusedWithText = drawIn(directory, 'store.holo.md', '--move', 'B', '400', '300', '--no-png');
    assert.equal(refusedWithText.status, 1);
    assert.match(refusedWithText.output, message);
    assert.deepEqual([svgPath, textPath].map((path) => readFileSync(path, 'utf8')), [svg, text.replace('MySQL row', 'MySQL key')]);
    rmSync(svgPath);
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
  });
});

test('an SVG beside a text whose zone was taken away says so: the text has no zone to take the positions from, not only that the SVG carries none', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]');
    const textPath = join(directory, 'store.holo.md');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    writeFileSync(textPath, readZone(readFileSync(textPath, 'utf8'), textPath).text);
    const refused = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not draw over store\.svg, so nothing placed by hand is lost:\n- it carries no positions, and the text has no zone to take them from: the zone was taken away from the text, or draw\.mjs did not draw it/);
  });
});

test('the lines of the positions that do not read, as JSON or for the flowchart, are refused at once by naming where the command read them, the zone or the SVG before the zone; nothing is written', () => {
  inDirectory((directory, write) => {
    const textPath = join(directory, 'store.holo.md');
    const svgPath = join(directory, 'store.svg');
    write('store', 'A["MySQL row"]');
    const withoutHeight = { name: 'A', kind: 'card', x: 20, y: 20, width: 185 };
    const notJson = '{"name":"B","kind":"card","x":1';
    const unread = /\n- line 2 of the positions: it is not JSON [^\n]*\n- line 1 of the positions: it needs "x", "y", "width" and "height" as numbers\n/;
    writeFileSync(textPath, withZone(textOf('A["MySQL row"]'), '<svg/>', [withoutHeight]).replace(/-->\n$/, `${notJson}\n-->\n`));
    const fromZone = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(fromZone.status, 1);
    assert.match(fromZone.output, /^holo did not draw .*store\.holo\.md again, so nothing placed by hand is lost: its zone does not read:\n/);
    assert.match(fromZone.output, new RegExp(`:${unread.source}fix the zone`));
    assert.equal(existsSync(svgPath), false);
    writeFileSync(textPath, textOf('A["MySQL row"]'));
    writeFileSync(svgPath, `<svg><metadata><holo-places version="1">\n${JSON.stringify(withoutHeight)}\n${notJson}\n</holo-places></metadata></svg>`);
    const fromSvg = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(fromSvg.status, 1);
    assert.match(fromSvg.output, new RegExp(`^holo did not draw over .*store\\.svg, so nothing placed by hand is lost:${unread.source}move it away`));
    assert.equal(readFileSync(textPath, 'utf8'), textOf('A["MySQL row"]'));
  });
});


// An SVG beside the text, as a drawing before the zone would have left it, with `edit` moving things in it by hand.
function drawnBeforeWith(directory, markdown, edit) {
  const old = readHoloText(markdown).blocks[0].diagram;
  const { boxes, legends } = placeThings(old);
  const moved = new Map([...boxes].map(([name, box]) => [name, edit[name] === undefined ? box : { ...box, ...edit[name] }]));
  writeFileSync(join(directory, 'store.svg'), svgBeforeTheZone(positionsOf({ boxes: moved, legends }, old.things)));
}

test('a refusal that comes from positions read from the SVG says to fix those positions by name, with the --move to give, not the text', () => {
  inDirectory((directory, write) => {
    const block = ['A["MySQL row"]', 'B["Mongo document"]', 'A --> B'];
    const markdown = textOf(...block);
    const { boxes } = placeThings(readHoloText(markdown).blocks[0].diagram);
    write('store', ...block);
    drawnBeforeWith(directory, markdown, { B: { x: boxes.get('A').x, y: boxes.get('A').y } });
    const refused = drawIn(directory, 'store.holo.md', '--no-png');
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
    const refused = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or the position of A \(--move A <x> <y>\), not the check:\n- "A" is in fence "F" in the text, and stands outside it\n$/);
  });
});

test('a thing that the SVG keeps inside a fence the text no longer puts it in is refused by naming the text and the position, both', () => {
  inDirectory((directory, write) => {
    write('store', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'C["shop init"]', 'end', 'A --> C');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    write('store', 'subgraph F["the store keeps"]', 'A["MySQL row"]', 'end', 'C["shop init"]', 'A --> C');
    const refused = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or the position of C \(--move C <x> <y>\), not the check:\n- "C" stands inside fence "F", where the text does not put it\n$/);
  });
});

test('a text refused for what it says is fixed in the text, with its line, also when the SVG beside it carries positions', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> C');
    const refused = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md, not the check:\n- line 10: the arrow names "C", which no thing declares/);
  });
});

// The arrow elements of the `.excalidraw` drawn beside the text, as the points they pass, in absolute pixels.
const pathsDrawn = (directory) => JSON.parse(readFileSync(join(directory, 'store.excalidraw'), 'utf8')).elements.filter(({ type }) => type === 'arrow')
  .map(({ x, y, points }) => points.map(([dx, dy]) => [x + dx, y + dy]));
const arrowLines = (directory) => readFileSync(join(directory, 'store.holo.md'), 'utf8').split('\n').filter((line) => line.startsWith('{"kind":"arrow"'));

test('an arrow bent by --bend keeps its bends when the text is drawn again, and --bend with no points takes its bends away', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png', '--excalidraw').status, 0);
    const withNoBends = readFileSync(join(directory, 'store.svg'), 'utf8');
    assert.equal(pathsDrawn(directory)[0].length, 3, 'its two ends and the point its light arc passes');
    const bent = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', '500,20', '500,150', '--no-png', '--excalidraw');
    assert.equal(bent.status, 0, bent.output);
    assert.deepEqual(arrowLines(directory), ['{"kind":"arrow","from":"A","to":"B","bends":[[500,20],[500,150]]}']);
    assert.deepEqual(pathsDrawn(directory)[0].slice(1, 3), [[500, 20], [500, 150]]);
    const again = drawIn(directory, 'store.holo.md', '--no-png', '--excalidraw');
    assert.equal(again.status, 0, again.output);
    assert.deepEqual(arrowLines(directory).length, 1);
    assert.deepEqual(pathsDrawn(directory)[0].slice(1, 3), [[500, 20], [500, 150]]);
    assert.equal(drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', '--no-png').status, 0);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), withNoBends);
  });
});

test('when a thing an arrow with bends joins is moved, the arrow follows its end and keeps its bends', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    assert.equal(drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', '500,20', '500,150', '--no-png').status, 0);
    const moved = drawIn(directory, 'store.holo.md', '--move', 'B', '20', '400', '--no-png', '--excalidraw');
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
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const both = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', 'becomes', '500,20', '--move', 'B', '20', '400', '--no-png');
    assert.equal(both.status, 0, both.output);
    assert.deepEqual(arrowLines(directory), ['{"kind":"arrow","from":"A","to":"B","label":"becomes","bends":[[500,20]]}']);
    assert.equal(drawIn(directory, 'store.holo.md', '--move', 'B', '20', '420', '--bend', 'A', 'B', '600,30', '--no-png').status, 0);
    assert.deepEqual(arrowLines(directory).map((line) => JSON.parse(line).bends), [[[500, 20]], [[600, 30]]]);
  });
});

test('the only arrow between two things is bent by them alone, and keeps its bends when its label is changed in the text', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|reads| B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const bent = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', '500,20', '--no-png');
    assert.equal(bent.status, 0, bent.output);
    assert.deepEqual(arrowLines(directory), ['{"kind":"arrow","from":"A","to":"B","label":"reads","bends":[[500,20]]}']);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|works on| B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png', '--excalidraw').status, 0);
    assert.deepEqual(pathsDrawn(directory)[0].slice(1, 2), [[500, 20]]);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png', '--excalidraw').status, 0);
    assert.deepEqual(pathsDrawn(directory)[0].slice(1, 2), [[500, 20]]);
  });
});

test('a bend that no arrow of the text takes is said as dropped, after what is new and before what is crossed, and the drawing is written', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|x| B', 'A -->|y| B');
    assert.equal(drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', 'x', '500,20', '--no-png').status, 0);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|z| B', 'A -->|y| B');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^dropped bends: arrow A → B labelled "x"$/m);
    assert.deepEqual(arrowLines(directory), []);
  });
});

test('a bend of the only arrow between two things stays on it when another arrow with no label is added', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|reads| B');
    assert.equal(drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', '500,20', '--no-png').status, 0);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A -->|reads| B', 'A --> B');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.doesNotMatch(again.output, /dropped bends/);
    assert.deepEqual(arrowLines(directory).map((line) => JSON.parse(line).label), ['reads']);
  });
});

test('a thing moved onto an arrow is refused by the arrow and the thing, and fixed by the move; nothing is written', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A -->|becomes| B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const before = readFileSync(join(directory, 'store.svg'), 'utf8');
    const refused = drawIn(directory, 'store.holo.md', '--move', 'C', '70', '80', '82', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or --move C 70 80 82, not the check:\n- arrow from "A" to "B" labelled "becomes" passes over card "C"/);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), before);
  });
});

test('a bend that makes an arrow pass over a thing is refused by the arrow and the thing, and fixed by the bend', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const { x, y, width, height } = placesIn(join(directory, 'store.svg')).boxes.get('C');
    const through = `${x + width / 2},${y + height / 2}`;
    const refused = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', through, '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or the bends of the arrow \(--bend A B <x>,<y> \.\.\.\), not the check:\n- arrow from "A" to "B" passes over card "C"\n$/);
  });
});

test('--move and --bend together, with two arrows that have bends, refuse each problem by the hand that caused it: the thing moved now, and only the arrow bent now', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'D["Queue"]', 'E["Index"]', 'F["Log"]', 'A --> B', 'C --> D');
    const draw = (...args) => drawIn(directory, 'store.holo.md', '--no-png', ...args);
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
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    assert.equal(drawIn(directory, 'store.holo.md', '--move', 'C', '44', '250', '--no-png').status, 0);
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'A --> C');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^crosses: arrow A → C over B$/m);
  });
});

test('a thing moved by a few pixels under an arrow the text added over it is said as before, not refused: the hand did not bring the arrow there', () => {
  inDirectory((directory, write) => {
    write('ring', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C');
    assert.equal(drawIn(directory, 'ring.holo.md', '--no-png').status, 0);
    write('ring', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C', 'C --> A');
    const { x, y } = placesIn(join(directory, 'ring.svg')).boxes.get('B');
    const moved = drawIn(directory, 'ring.holo.md', '--move', 'B', `${x + 2}`, `${y}`, '--no-png');
    assert.equal(moved.status, 0, moved.output);
    assert.match(moved.output, /^crosses: arrow C → A over B$/m);
  });
});

test('a card moved by hand onto the way of an arrow the text added is refused: the hand brings the arrow over it', () => {
  inDirectory((directory, write) => {
    const ring = ['A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C'];
    write('ring', ...ring);
    assert.equal(drawIn(directory, 'ring.holo.md', '--no-png').status, 0);
    const { x, y } = placesIn(join(directory, 'ring.svg')).boxes.get('B');
    assert.equal(drawIn(directory, 'ring.holo.md', '--move', 'B', `${x + 300}`, `${y}`, '--no-png').status, 0);
    write('ring', ...ring, 'C --> A');
    const back = drawIn(directory, 'ring.holo.md', '--move', 'B', `${x}`, `${y}`, '--no-png');
    assert.equal(back.status, 1);
    assert.match(back.output, new RegExp(`^holo did not save ring\\.svg; fix the text ring\\.holo\\.md or --move B ${x} ${y}, not the check:\\n- arrow from "C" to "A" passes over card "B"`));
  });
});

test('two --move in one launch are applied in order and judged once, on the drawing with both: a first that overlaps two cards and a second that separates them passes', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('A');
    const both = drawIn(directory, 'store.holo.md', '--move', 'B', `${x}`, `${y}`, '--move', 'A', `${x + 600}`, `${y}`, '--no-png');
    assert.equal(both.status, 0, both.output);
    const { boxes } = placesIn(join(directory, 'store.svg'));
    assert.deepEqual([boxes.get('A').x, boxes.get('B').x], [x + 600, x]);
    const later = drawIn(directory, 'store.holo.md', '--move', 'A', '0', '0', '--move', 'A', `${x + 600}`, `${y + 300}`, '--no-png');
    assert.equal(later.status, 0, later.output);
    assert.deepEqual([placesIn(join(directory, 'store.svg')).boxes.get('A').x, placesIn(join(directory, 'store.svg')).boxes.get('A').y], [x + 600, y + 300]);
  });
});

test('a refusal names, for each thing, the --move that put it where it stands, not the first of the line', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'D["Queue"]', 'A -->|becomes| B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const before = readFileSync(join(directory, 'store.svg'), 'utf8');
    const refused = drawIn(directory, 'store.holo.md', '--move', 'D', '900', '900', '--move', 'C', '70', '80', '82', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not save store\.svg; fix the text store\.holo\.md or --move C 70 80 82, not the check:\n- arrow from "A" to "B" labelled "becomes" passes over card "C"/);
    assert.doesNotMatch(refused.output, /--move D/);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), before);
  });
});

test('two --bend in one launch are applied in order, and a refusal names the --bend of each arrow', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'D["Queue"]', 'E["Index"]', 'A --> B', 'C --> D');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const { boxes } = placesIn(join(directory, 'store.svg'));
    const [a, b, c, d, e] = ['A', 'B', 'C', 'D', 'E'].map((name) => boxes.get(name));
    const beside = (one, other) => `${Math.max(one.x + one.width, other.x + other.width) + 40},${(one.y + one.height + other.y) / 2}`;
    const both = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', '1,1', '--bend', 'C', 'D', beside(c, d), '--bend', 'A', 'B', beside(a, b), '--no-png', '--excalidraw');
    assert.equal(both.status, 0, both.output);
    assert.deepEqual(arrowLines(directory).map((line) => JSON.parse(line).bends), [[beside(a, b).split(',').map(Number)], [beside(c, d).split(',').map(Number)]]);
    const through = (box) => `${box.x + box.width / 2},${box.y + box.height / 2}`;
    const refused = drawIn(directory, 'store.holo.md', '--bend', 'C', 'D', through(e), '--bend', 'A', 'B', beside(a, b), '--no-png');
    assert.equal(refused.status, 1);
    assert.equal(refused.output, 'holo did not save store.svg; fix the text store.holo.md or the bends of the arrow (--bend C D <x>,<y> ...), not the check:\n- arrow from "C" to "D" passes over card "E"\n');
  });
});

test('of the things moved by hand in this launch, not only of one, the command says no place, only the size their words gave them', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    write('store', 'A["MySQL row of every night shift"]', 'B["Mongo document of every night shift"]', 'A --> B');
    const moved = drawIn(directory, 'store.holo.md', '--move', 'A', '20', '20', '--move', 'B', '20', '400', '--no-png');
    assert.equal(moved.status, 0, moved.output);
    assert.match(moved.output, /\nstore\.svg\nwider: A, [\d.]+ px so its words fit\nwider: B, [\d.]+ px so its words fit\nsays: /);
  });
});

test('a bend that does not clear a crossing the drawing has without it is said, not refused', () => {
  inDirectory((directory, write) => {
    const ring = ['A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C'];
    write('ring', ...ring);
    assert.equal(drawIn(directory, 'ring.holo.md', '--no-png').status, 0);
    write('ring', ...ring, 'C --> A');
    const { x, y, width, height } = placesIn(join(directory, 'ring.svg')).boxes.get('B');
    const bent = drawIn(directory, 'ring.holo.md', '--bend', 'C', 'A', `${x + width / 2},${y + height / 2}`, '--no-png');
    assert.equal(bent.status, 0, bent.output);
    assert.match(bent.output, /^crosses: arrow C → A over B$/m);
  });
});

test('an arrow the text adds whose arc passes over a card its straight line misses is said to cross it', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    // A and C 1000 px apart on one row: the arrow between them bows 36 px above the line through their middles, and B
    // stands between them with its bottom 15 px above that line.
    for (const [name, x, y] of [['A', 0, 300], ['C', 1000, 300], ['B', 500, 258]]) {
      assert.equal(drawIn(directory, 'store.holo.md', '--move', name, `${x}`, `${y}`, '--no-png').status, 0);
    }
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> C');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^crosses: arrow A → C over B$/m);
  });
});

test('a first drawing turns an arrow that goes back up the column around what it passes over, writes its bends as --bend does, and says no crossing; drawn again unchanged it is the same, and --bend changes the bends', () => {
  inDirectory((directory, write) => {
    write('ring', 'A["MySQL row"]', 'B["Mongo document"]', 'C["Cache"]', 'A --> B', 'B --> C', 'C --> A');
    const first = drawIn(directory, 'ring.holo.md', '--no-png');
    assert.equal(first.status, 0, first.output);
    assert.doesNotMatch(first.output, /^crosses:/m);
    const [ring] = placesIn(join(directory, 'ring.svg')).arrows;
    assert.deepEqual([ring.from, ring.to], ['C', 'A']);
    assert.ok(ring.bends.length > 0);
    const drawnFirst = readFileSync(join(directory, 'ring.svg'), 'utf8');
    const again = drawIn(directory, 'ring.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.doesNotMatch(again.output, /^crosses:/m);
    assert.equal(readFileSync(join(directory, 'ring.svg'), 'utf8'), drawnFirst);
    const left = ring.bends.map(([, y]) => `-200,${y}`);
    assert.equal(drawIn(directory, 'ring.holo.md', '--bend', 'C', 'A', ...left, '--no-png').status, 0);
    assert.deepEqual(placesIn(join(directory, 'ring.svg')).arrows[0].bends, ring.bends.map(([, y]) => [-200, y]));
  });
});


test('a card added in a fence with an arrow to it is drawn again and said, with what the arrows pass over, never refused', () => {
  inDirectory((directory, write) => {
    const engine = (...added) => write('evolvo',
      'subgraph repo["the engine of evolvo"]', 'ingest["ingest<br>telegram, terminal, letters"]', 'engine["engine<br>index.ts, queue"]',
      'funnel["funnel<br>5 checks"]', 'executors["executors<br>chat.send, register.add"]', 'hands["hands<br>worker in the fence"]', ...added.slice(0, 1), 'end',
      'subgraph home["home: a data folder"]', 'keys["card, keys, core"]', 'character["character<br>notebook, sheet"]', 'journal["journal and register"]', 'end',
      'funnel -->|lets through| executors', 'executors -->|writes| journal', 'executors -->|sends| hands', 'engine -.->|reads| keys', ...added.slice(1));
    engine();
    assert.equal(drawIn(directory, 'evolvo.holo.md', '--no-png').status, 0);
    engine('watchman["watchman<br>looks at the queue"]', 'engine -->|warns| watchman');
    const again = drawIn(directory, 'evolvo.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^new: watchman, in a provisional place /m);
    const said = [...again.output.matchAll(/^crosses: arrow (\S+) → (\S+) over (\S+)$/gm)].map(([, from, to, name]) => ({ from, to, over: { kind: 'thing', name } }));
    assert.deepEqual(said, placesIn(join(directory, 'evolvo.svg')).crossings);
  });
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


test('an arrow the text adds over the label of another arrow is drawn and said, by the words of that label and its arrow', () => {
  inDirectory((directory, write) => {
    const cards = ['A["one row"]', 'B["one document"]', 'C["cache"]', 'D["log"]'];
    write('store', ...cards);
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const { boxes } = placesIn(join(directory, 'store.svg'));
    // A and B on one row, C above the middle between them and D below it: the arrow from C to D passes over the label
    // of the arrow from A to B, which stands below the middle of it: the arrows are close enough that the places further
    // along its stretch are covered too.
    const middle = (boxes.get('A').width + 330) / 2;
    const moves = [['A', 0, 300], ['B', 330, 300], ['C', middle - boxes.get('C').width / 2, 0], ['D', middle - boxes.get('D').width / 2, 600]];
    assert.equal(drawIn(directory, 'store.holo.md', ...moves.flatMap(([name, x, y]) => ['--move', name, `${x}`, `${y}`]), '--no-png').status, 0);
    write('store', ...cards, 'A -->|is read every night by| B', 'C --> D');
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^crosses: arrow C → D over label "is read every night by" of A → B$/m);
    assert.deepEqual(placesIn(join(directory, 'store.svg')).crossings, []);
  });
});

test('an arrow the text adds between things that were there, passing over cards, is drawn again and said, never refused', () => {
  inDirectory((directory, write) => {
    const evolvo = (...added) => write('evolvo', ...EVOLVO, ...added);
    evolvo();
    assert.equal(drawIn(directory, 'evolvo.holo.md', '--no-png').status, 0);
    evolvo('padrone -->|legge| journal');
    const again = drawIn(directory, 'evolvo.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    const said = [...again.output.matchAll(/^crosses: arrow padrone → journal over (\S+)$/gm)].map(([, over]) => over);
    assert.deepEqual(said.sort(), ['motore', 'personaggio', 'porta']);
  });
});

test('--bend with an arrow the text does not have is refused by its things, and nothing is written', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const before = readFileSync(join(directory, 'store.svg'), 'utf8');
    const refused = drawIn(directory, 'store.holo.md', '--bend', 'A', 'Z', '500,20', '--no-png');
    assert.deepEqual([refused.status, refused.output], [1, 'draw.mjs did not bend anything: the text has no arrow from "A" to "Z"\n']);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), before);
    const unlabelled = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', 'reads', '500,20', '--no-png');
    assert.equal(unlabelled.output, 'draw.mjs did not bend anything: the text has no arrow from "A" to "B" labelled "reads", only the one with no label\n');
    const incomplete = drawIn(directory, 'store.holo.md', '--bend', 'A', '--no-png');
    assert.match(incomplete.output, /^draw\.mjs: usage: node draw\.mjs.*--move .*\.\.\. .*--bend .*\.\.\. \(--move and --bend can be repeated\)/);
  });
});


test('what an arrow passes over, of a kind strokes.mjs gives and refusals.mjs does not name, stops the program naming the kind instead of becoming a thing', () => {
  const arrow = { from: 'A', to: 'B' };
  assert.deepEqual(crossingNamed({ arrow, part: 'line', over: { kind: 'card', name: 'C' } }), { from: 'A', to: 'B', over: { kind: 'thing', name: 'C' } });
  assert.deepEqual(crossingNamed({ arrow, part: 'line', over: { kind: 'fence', name: 'F' } }).over, { kind: 'border', fence: 'F' });
  assert.throws(() => crossingNamed({ arrow, part: 'line', over: { kind: 'banner', name: 'C' } }), /"banner"/);
});

// Sets the time of change of the files `names` of `directory` far in the past and gives a function that says which of them were written since.
function watched(directory, ...names) {
  const longAgo = new Date('2020-01-01T00:00:00Z');
  names.forEach((name) => utimesSync(join(directory, name), longAgo, longAgo));
  return () => names.filter((name) => statSync(join(directory, name)).mtime.getTime() !== longAgo.getTime());
}

test('a text the zone was written for, with its SVG beside it and no hand, is said unchanged and nothing is written: neither the text nor the SVG', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const writtenSince = watched(directory, 'store.holo.md', 'store.svg');
    const unchanged = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(unchanged.status, 0, unchanged.output);
    assert.match(unchanged.output, /^unchanged: store\.svg\nsays: the Patatine are one row in MySQL\nsource: db\/schema\.sql:42\n$/);
    assert.deepEqual(writtenSince(), []);
  });
});

test('unchanged still writes the outputs asked for with it: the PNG is tried from the drawing, and --excalidraw writes its file', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const writtenSince = watched(directory, 'store.holo.md', 'store.svg');
    const unchanged = drawIn(directory, 'store.holo.md', '--excalidraw');
    assert.equal(unchanged.status, 0, unchanged.output);
    assert.match(unchanged.output, /^unchanged: store\.svg\nPNG not written: no Chrome .*\nstore\.excalidraw\nsays: /);
    assert.equal(existsSync(join(directory, 'store.excalidraw')), true);
    assert.deepEqual(writtenSince(), []);
  });
});

test('the prose of the text is not the drawing: changed outside the head and the blocks it leaves the text unchanged, changed inside a block it does not', () => {
  inDirectory((directory, write) => {
    const textPath = join(directory, 'store.holo.md');
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    writeFileSync(textPath, `${readFileSync(textPath, 'utf8')}\nProse for Claude.`);
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    writeFileSync(textPath, readFileSync(textPath, 'utf8').replace('Prose for Claude.', 'Other prose for Claude.'));
    assert.match(drawIn(directory, 'store.holo.md', '--no-png').output, /^unchanged: store\.svg\n/);
    writeFileSync(textPath, readFileSync(textPath, 'utf8').replace('MySQL row', 'MySQL key'));
    assert.match(drawIn(directory, 'store.holo.md', '--no-png').output, /^the text had changed since store\.svg was drawn: drawn again\nstore\.svg\n/);
  });
});

test('a launch with a hand on a text the zone was written for draws again and says neither unchanged nor that the text had changed; a first drawing says neither too', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    const first = drawIn(directory, 'store.holo.md', '--no-png');
    const moved = drawIn(directory, 'store.holo.md', '--move', 'B', '400', '300', '--no-png');
    const bent = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', '--no-png');
    [first, moved, bent].forEach(({ status, output }) => {
      assert.equal(status, 0, output);
      assert.match(output, /^store\.svg\nsays: /);
    });
    assert.deepEqual(placesIn(join(directory, 'store.svg')).boxes.get('B').x, 400);
  });
});

test('an SVG deleted beside a text the zone was written for is drawn again from the zone and says neither unchanged nor that the text had changed', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    rmSync(join(directory, 'store.svg'));
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(again.status, 0, again.output);
    assert.match(again.output, /^store\.svg\nsays: /);
    assert.equal(existsSync(join(directory, 'store.svg')), true);
  });
});

// A holo text of two titled flowchart blocks, «la strada» of the lines `strada` and «quanto aspetti» of the lines `wait`, with prose between.
const twoBlocksOf = (strada, wait) => ['Says: a ticket goes down the strada', '', 'Sources:', '- SKILL.md:9', '',
  '```mermaid', '---', 'title: la strada', '---', 'flowchart TB', ...strada, '```', '', 'How long it waits is below.', '',
  '```mermaid', '---', 'title: quanto aspetti', '---', 'flowchart TB', ...wait, '```', ''].join('\n');
// The lines of the zone of the text at `textPath`, as written.
const zoneLinesOf = (textPath) => readZone(readFileSync(textPath, 'utf8'), textPath).zone.lines.map(({ line }) => line);

test('a text of two blocks is drawn in one SVG, each block with its title, the zone with whole names; --move takes a whole name or a name one block alone has, and a block grown over the one below brings it down', () => {
  inDirectory((directory) => {
    const textPath = join(directory, 'strada.holo.md');
    const strada = ['A["ticket"]', 'B["piece"]', 'A --> B'];
    writeFileSync(textPath, twoBlocksOf(strada, ['W["one week"]']));
    const first = drawIn(directory, 'strada.holo.md', '--no-png');
    assert.equal(first.status, 0, first.output);
    const svg = readFileSync(join(directory, 'strada.svg'), 'utf8');
    assert.ok(['la strada', 'quanto aspetti', 'ticket', 'one week'].every((words) => svg.includes(`>${words}</text>`)), svg);
    assert.deepEqual(zoneLinesOf(textPath).map(({ block, name }) => `${block}: ${name ?? 'its place'}`), [
      'la strada: its place', 'la strada: la strada.A', 'la strada: la strada.B', 'quanto aspetti: its place', 'quanto aspetti: quanto aspetti.W',
    ]);
    const moved = drawIn(directory, 'strada.holo.md', '--no-png', '--move', 'la strada.A', '300', '60', '--move', 'W', '20', '400');
    assert.equal(moved.status, 0, moved.output);
    const box = (name) => zoneLinesOf(textPath).find((line) => line.name === name);
    assert.deepEqual([box('la strada.A').x, box('quanto aspetti.W').y], [300, 400]);
    const writtenText = readFileSync(textPath, 'utf8');
    writeFileSync(textPath, writtenText.replace('A --> B', ['C["review"]', 'D["merge"]', 'E["release"]', 'F["done"]', 'A --> B', 'B --> C', 'C --> D', 'D --> E', 'E --> F'].join('\n')));
    const grown = drawIn(directory, 'strada.holo.md', '--no-png');
    assert.equal(grown.status, 0, grown.output);
    const lowest = Math.max(...zoneLinesOf(textPath).filter(({ block }) => block === 'la strada').map(({ y, height }) => y + height));
    assert.ok(box('quanto aspetti.W').y > lowest, JSON.stringify(zoneLinesOf(textPath)));
    assert.match(grown.output, /^the text had changed since .*strada\.svg was drawn: drawn again\n.*strada\.svg\nnew: la strada\.C, /);
  });
});

test('--move with the title of a block, as one word, puts the block where said, and two blocks put side by side stay so when one grows; a block moved over the other is refused by that --move and nothing is written', () => {
  inDirectory((directory) => {
    const textPath = join(directory, 'strada.holo.md');
    const svgPath = join(directory, 'strada.svg');
    writeFileSync(textPath, twoBlocksOf(['A["ticket"]'], ['W["one week"]']));
    assert.equal(drawIn(directory, 'strada.holo.md', '--no-png').status, 0);
    const placeOf = (title) => zoneLinesOf(textPath).find(({ block, kind }) => block === title && kind === undefined);
    const strada = placeOf('la strada');
    const top = strada.y - blockTitleRoom('la strada');
    const moved = drawIn(directory, 'strada.holo.md', '--no-png', '--move', 'quanto aspetti', `${strada.x + strada.width + 100}`, `${top}`);
    assert.equal(moved.status, 0, moved.output);
    assert.deepEqual([placeOf('quanto aspetti').x, placeOf('quanto aspetti').y], [strada.x + strada.width + 100, strada.y]);
    writeFileSync(textPath, readFileSync(textPath, 'utf8').replace('A["ticket"]', ['A["ticket"]', 'B["piece"]', 'C["review"]', 'A --> B', 'A --> C'].join('\n')));
    const grown = drawIn(directory, 'strada.holo.md', '--no-png');
    assert.equal(grown.status, 0, grown.output);
    assert.deepEqual([placeOf('quanto aspetti').x, placeOf('quanto aspetti').y], [placeOf('la strada').x + placeOf('la strada').width + 40, strada.y]);
    const [textBefore, svgBefore] = [readFileSync(textPath), readFileSync(svgPath)];
    const over = drawIn(directory, 'strada.holo.md', '--no-png', '--move', 'quanto aspetti', `${strada.x}`, `${top}`);
    assert.equal(over.status, 1);
    assert.match(over.output, new RegExp(`^holo did not save strada\\.svg; fix --move "quanto aspetti" ${strada.x} ${top}, not the check:\\n- `));
    assert.deepEqual([readFileSync(textPath), readFileSync(svgPath)], [textBefore, svgBefore]);
  });
});
