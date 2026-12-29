// What the arrows pass over, as the command of draw.mjs says it or refuses it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { EVOLVO } from './texts-for-tests.mjs';
import { drawIn, inDirectory, placesIn } from './command-for-tests.mjs';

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

test('an arrow the text adds over a thing a --move moved in a drawing before is said, not refused: only what the command gives this drawing is', () => {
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

test('a thing moved by a few pixels under an arrow the text added over it is said as before, not refused: the --move did not bring the arrow there', () => {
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

test('a card moved with --move onto the way of an arrow the text added is refused: the --move brings the arrow over it', () => {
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

