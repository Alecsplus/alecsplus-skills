// The command of draw.mjs on a text drawn before and changed since, or with things moved by --move: what stays, what is said, what is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { positionLines, positionsOf } from './flowchart-positions.mjs';
import { textOf } from './texts-for-tests.mjs';
import { readZone, withZone } from './zone.mjs';
import { drawIn, inDirectory, placesIn, svgBeforeTheZone } from './command-for-tests.mjs';

test('drawn again, a text keeps what was moved with --move, loses what it lost, and says where the new card went', () => {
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

test('drawn again, a card that takes lines more with no room where it stood is said taller and moved by name; moved with --move, it stands where the move puts it and only its size is said', () => {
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

test('of the things moved with --move in this launch, not only of one, the command says no place, only the size their words gave them', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    write('store', 'A["MySQL row of every night shift"]', 'B["Mongo document of every night shift"]', 'A --> B');
    const moved = drawIn(directory, 'store.holo.md', '--move', 'A', '20', '20', '--move', 'B', '20', '400', '--no-png');
    assert.equal(moved.status, 0, moved.output);
    assert.match(moved.output, /\nstore\.svg\nwider: A, [\d.]+ px so its words fit\nwider: B, [\d.]+ px so its words fit\nsays: /);
  });
});
