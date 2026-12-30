// The --bend of the command of draw.mjs: the arrows that keep their bends, and what a bend or a move with it is refused or said for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawIn, inDirectory, placesIn } from './command-for-tests.mjs';
import { stradaPageText, titled } from './texts-for-tests.mjs';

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

test('--move and --bend together, with two arrows that have bends, refuse each problem by the --move or --bend that caused it: the thing moved now, and only the arrow bent now', () => {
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
      // E stands under D: on its way to E the arrow goes across D, the card it reaches.
      + 'fix the text store.holo.md or the bends of the arrow (--bend C D <x>,<y> ...), not the check:\n- arrow from "C" to "D" passes over card "D"\n- arrow from "C" to "D" passes over card "E"\n');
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
    assert.equal(refused.output, 'holo did not save store.svg; fix the text store.holo.md or the bends of the arrow (--bend C D <x>,<y> ...), not the check:\n- arrow from "C" to "D" passes over card "D"\n- arrow from "C" to "D" passes over card "E"\n');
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

const TWINS = ['A["Forno"]', 'B["Banco"]', 'A --> B', 'A --> B'];
const bendsSaved = (directory) => arrowLines(directory).map((line) => JSON.parse(line)).map(({ nth, bends }) => [nth, bends]);

test('--bend says by nth=<n> which of two arrows alike it bends or straightens, and drawn again each bend stays with its arrow', () => {
  inDirectory((directory, write) => {
    write('store', ...TWINS);
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const second = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', 'nth=2', '500,20', '--no-png');
    assert.equal(second.status, 0, second.output);
    assert.deepEqual(bendsSaved(directory), [[2, [[500, 20]]]]);
    assert.equal(drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', 'nth=1', '600,30', '--no-png').status, 0);
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    assert.deepEqual(bendsSaved(directory), [[undefined, [[600, 30]]], [2, [[500, 20]]]]);
    assert.equal(drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', 'nth=2', '--no-png').status, 0);
    assert.deepEqual(bendsSaved(directory), [[undefined, [[600, 30]]]]);
  });
});

test('--bend of two arrows alike with no nth, or with one that is not a count from 1, is refused and nothing is written', () => {
  inDirectory((directory, write) => {
    write('store', ...TWINS);
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const before = readFileSync(join(directory, 'store.holo.md'), 'utf8');
    const unsaid = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', '500,20', '--no-png');
    assert.deepEqual([unsaid.status, unsaid.output], [1, 'draw.mjs did not bend anything: the text has 2 arrows from "A" to "B" with no label: say which, in the order of the text: nth=1, nth=2\n']);
    for (const words of [['nth=0', '500,20'], ['nth=due', '500,20'], ['nth=2', 'reads', '500,20']]) {
      const badly = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', ...words, '--no-png');
      assert.match(badly.output, /^draw\.mjs: usage: .*--bend <from> <to> \[<label>\] \[nth=<n>\]/, words.join(' '));
    }
    assert.equal(readFileSync(join(directory, 'store.holo.md'), 'utf8'), before);
  });
});

test('nth names the arrow also on a page of more blocks and in a state diagram', () => {
  inDirectory((directory) => {
    const textPath = join(directory, 'store.holo.md');
    writeFileSync(textPath, stradaPageText(titled('uno', 'flowchart TB', 'A["Forno"]', 'B["Banco"]', 'A --> B', 'A --> B'),
      titled('due', 'stateDiagram-v2', 'new --> waiting: domande', 'new --> waiting: domande')));
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const bent = drawIn(directory, 'store.holo.md', '--bend', 'uno.A', 'B', 'nth=2', '500,20', '--bend', 'new', 'waiting', 'domande', 'nth=2', '500,400', '--no-png');
    assert.equal(bent.status, 0, bent.output);
    // On a page of more blocks each line of the zone starts with its block.
    const saved = readFileSync(textPath, 'utf8').split('\n').filter((line) => line.includes('"kind":"arrow"')).map((line) => JSON.parse(line));
    assert.deepEqual(saved.map(({ block, nth, bends }) => [block, nth, bends]), [['uno', 2, [[500, 20]]], ['due', 2, [[500, 400]]]]);
  });
});

test('a refusal of what --bend brought one of two arrows alike over writes its --bend with nth', () => {
  inDirectory((directory, write) => {
    write('store', ...TWINS, 'C["Cassa"]', 'B --> C');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png').status, 0);
    const { x, y, width, height } = placesIn(join(directory, 'store.svg')).boxes.get('C');
    const refused = drawIn(directory, 'store.holo.md', '--bend', 'A', 'B', 'nth=2', `${x + width / 2},${y + height / 2}`, '--no-png');
    assert.equal(refused.status, 1, refused.output);
    assert.match(refused.output, /the bends of the arrow \(--bend A B nth=2 <x>,<y> \.\.\.\)/);
  });
});
