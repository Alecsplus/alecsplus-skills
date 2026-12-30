// The zone of holo the command of draw.mjs writes at the bottom of the text, and the SVG beside it: what is read from each, what is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { positionsOf } from './flowchart-positions.mjs';
import { ROAD, CHART, stradaPageText, textOf, titled } from './texts-for-tests.mjs';
import { readZone, withZone } from './zone.mjs';
import { drawIn, inDirectory, placesIn, svgBeforeTheZone } from './command-for-tests.mjs';
import { OPENING, sha256 } from './zone-for-tests.mjs';

test('a drawing writes the zone at the bottom of the text, with the imprint of the SVG and the positions, and leaves every other byte of the text as it was; the SVG is only the drawing', () => {
  inDirectory((directory) => {
    const textPath = join(directory, 'store.holo.md');
    const markdown = `${textOf('A["MySQL row"]', 'B["Mongo document"]', 'A -->|becomes| B')}\nProse for Claude, with no line break at the end.`;
    writeFileSync(textPath, markdown);
    const drawn = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(drawn.status, 0, drawn.output);
    const written = readFileSync(textPath, 'utf8');
    const svg = readFileSync(join(directory, 'store.svg'), 'utf8');
    const zone = written.slice(markdown.length).split('\n');
    assert.ok(written.startsWith(markdown));
    assert.match(zone[1], /^stamp [0-9a-f]{4}$/);
    assert.equal(zone[2], OPENING);
    assert.ok(written.endsWith('\n-->\n'));
    assert.equal(JSON.parse(zone[3]).svg, sha256(svg));
    assert.deepEqual([...placesIn(join(directory, 'store.svg')).boxes.keys()], ['A', 'B']);
    assert.doesNotMatch(svg, /holo-places/);
    assert.equal(drawIn(directory, 'store.holo.md', '--move', 'B', '400', '300', '--no-png').status, 0);
    assert.equal(readZone(readFileSync(textPath, 'utf8')).text, markdown);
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
    writeFileSync(textPath, readZone(readFileSync(textPath, 'utf8')).text);
    const migrated = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(migrated.status, 0, migrated.output);
    assert.equal(readFileSync(join(directory, 'store.svg'), 'utf8'), svg);
    assert.deepEqual(readFileSync(textPath, 'utf8').split('\n').filter((line) => line.startsWith('{"name"') || line.startsWith('{"kind"')), zoneLines);
  });
});

test('an SVG deleted beside a text with its zone is drawn again from the zone: no place given in the command is lost', () => {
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

test('a text saved with Windows line breaks, or with a blank after the opening line of its zone, keeps its zone: --check finds it, and it is drawn again from the places given, its bytes as they were', () => {
  const asSaved = {
    'Windows line breaks': (text) => text.replaceAll('\n', '\r\n'),
    'a blank after the opening line': (text) => text.replace(OPENING, `${OPENING} `),
  };
  Object.entries(asSaved).forEach(([name, saved]) => inDirectory((directory, write) => {
    const textPath = join(directory, 'store.holo.md');
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    assert.equal(drawIn(directory, 'store.holo.md', '--no-png', '--move', 'B', '400', '300').status, 0);
    const written = saved(readFileSync(textPath, 'utf8'));
    writeFileSync(textPath, written);
    const checked = drawIn(directory, 'store.holo.md', '--check');
    assert.equal(checked.status, 0, `${name}: ${checked.output}`);
    const again = drawIn(directory, 'store.holo.md', '--no-png');
    assert.match(again.output, /^unchanged: store\.svg$/m, name);
    assert.equal(readFileSync(textPath, 'utf8'), written, name);
    writeFileSync(textPath, written.replace('MySQL row', 'MySQL key'));
    const changed = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(changed.status, 0, `${name}: ${changed.output}`);
    const { x, y } = placesIn(join(directory, 'store.svg')).boxes.get('B');
    assert.deepEqual([x, y], [400, 300], name);
    assert.equal(readZone(readFileSync(textPath, 'utf8')).text, readZone(written).text.replace('MySQL row', 'MySQL key'), name);
  }));
});

test('the SVG written has no line break, so git on Windows, which may change the line breaks of a file it gives out, has nothing to change in it and its stamp stays valid', () => {
  const till = ['```figure till', 'shape 22,4 78,4 78,34 22,34', 'line 28,52 74,52', '```', ''].join('\n');
  const text = stradaPageText(
    titled('the till', 'flowchart TB', 'a["the till<br>at night"]:::till', 'b["the cashier"]', 'b -->|rings<br>up| a'),
    titled('the strada', ...ROAD),
    titled('the commits', ...CHART),
  ).replace('```mermaid', `${till}\n\`\`\`mermaid`);
  const asSaved = { 'Unix line breaks': text, 'Windows line breaks': text.replaceAll('\n', '\r\n') };
  Object.entries(asSaved).forEach(([name, saved]) => inDirectory((directory) => {
    writeFileSync(join(directory, 'store.holo.md'), saved);
    const drawn = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(drawn.status, 0, `${name}: ${drawn.output}`);
    const svg = readFileSync(join(directory, 'store.svg'), 'utf8');
    assert.ok(svg.includes('>at night</text>'), `${name}: the words on two lines are not drawn`);
    assert.doesNotMatch(svg, /[\r\n]/, name);
  }));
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
    assert.match(refused.output, /^holo did not draw over store\.svg, so no place given in the command is lost:\n- it carries no positions/);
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
    const message = /^holo did not draw over store\.svg: it was changed outside holo, so nothing done there is lost\. Move the file away \(or delete it\) and draw again\n$/;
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
    writeFileSync(textPath, readZone(readFileSync(textPath, 'utf8')).text);
    const refused = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(refused.status, 1);
    assert.match(refused.output, /^holo did not draw over store\.svg, so no place given in the command is lost:\n- it carries no positions, and the text has no zone to take them from: the zone was taken away from the text, or another program than draw\.mjs drew it/);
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
    assert.match(fromZone.output, /^holo did not draw .*store\.holo\.md again, so no place given in the command is lost: its zone does not read:\n/);
    assert.match(fromZone.output, new RegExp(`:\\n- its positions are not the ones draw\\.mjs wrote${unread.source}fix the zone`));
    assert.equal(existsSync(svgPath), false);
    writeFileSync(textPath, textOf('A["MySQL row"]'));
    writeFileSync(svgPath, `<svg><metadata><holo-places version="1">\n${JSON.stringify(withoutHeight)}\n${notJson}\n</holo-places></metadata></svg>`);
    const fromSvg = drawIn(directory, 'store.holo.md', '--no-png');
    assert.equal(fromSvg.status, 1);
    assert.match(fromSvg.output, new RegExp(`^holo did not draw over .*store\\.svg, so no place given in the command is lost:${unread.source}move it away`));
    assert.equal(readFileSync(textPath, 'utf8'), textOf('A["MySQL row"]'));
  });
});

// An SVG beside the text, as a drawing before the zone would have left it, with `edit` moving things in it outside holo.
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
