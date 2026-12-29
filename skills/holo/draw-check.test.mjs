// The stamp of a holo and `draw.mjs <name>.holo.md --check`: whether a drawing is still its text, said without drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { drawIn, inDirectory, launchIn, printedBy } from './command-for-tests.mjs';
import { drawnPartOf } from './drawn-part.mjs';
import { titledFlowchart } from './blocks-for-tests.mjs';
import { stradaPageText } from './texts-for-tests.mjs';
import { readZone, withZone } from './zone.mjs';
import { sha256 } from './zone-for-tests.mjs';

const drawPath = new URL('./draw.mjs', import.meta.url).pathname;

const read = (directory, name) => readFileSync(join(directory, name), 'utf8');
const imprintOfText = (directory, name) => sha256(drawnPartOf(readZone(read(directory, name)).text));
const change = (directory, name, from, to) => {
  const written = read(directory, name);
  assert.ok(written.includes(from), `${name} has no "${from}"`);
  writeFileSync(join(directory, name), written.replace(from, to));
};
const checked = (directory, name = 'store') => drawIn(directory, `${name}.holo.md`, '--check');
const broken = (output) => ({ output: `broken stamp: ${output}\n`, status: 1 });
const notTheirs = 'its positions are not the ones draw\\.mjs wrote';
/** Asserts that `--check` calls the zone of the holo `store` a broken stamp for `reasons`, RegExp sources, and that drawing it again is refused for the same ones first. */
const assertZoneRefused = (directory, reasons) => {
  const { output, status } = checked(directory);
  assert.match(output, new RegExp(`^broken stamp: the zone of store\\.holo\\.md does not read: fix it, or take it and store\\.svg away, and draw again, the same command without --check \\(${reasons.join('; ')}\\)\\n$`));
  assert.equal(status, 1);
  const refused = drawIn(directory, 'store.holo.md', '--no-png');
  assert.match(refused.output, new RegExp(`its zone does not read:\\n${reasons.map((reason) => `- ${reason}\\n`).join('')}(?:- line [^\\n]*\\n)*fix the zone`));
  assert.equal(refused.status, 1);
};

/** Gives `use` a directory with the holo `store` drawn in it. */
const inDrawn = (use) => inDirectory((directory, write) => {
  write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
  printedBy(directory, 'store.holo.md', '--no-png');
  return use(directory, write);
});

test('a drawing says the code of its text three ways: in a round stamp beside the signature, in its metadata, its first element, and in a line of the text', () => {
  inDrawn((directory) => {
    const drawn = imprintOfText(directory, 'store.holo.md');
    const code = drawn.slice(0, 4);
    const svg = read(directory, 'store.svg');
    assert.match(svg, new RegExp(`^<svg [^>]*><metadata>\\{"text":"store\\.holo\\.md","drawn":"${drawn}"\\}</metadata><style>`));
    assert.match(svg, new RegExp(`>${code}</text><text [^>]*>holo · store\\.holo\\.md</text></g></svg>$`));
    assert.ok(read(directory, 'store.holo.md').includes(`\nstamp ${code}\n<!-- holo: `));
    assert.equal(drawnPartOf(read(directory, 'store.holo.md')), drawnPartOf(readZone(read(directory, 'store.holo.md')).text));
  });
});

test('--check says the drawing is the text, whatever the prose says, and writes nothing', () => {
  inDrawn((directory) => {
    const code = imprintOfText(directory, 'store.holo.md').slice(0, 4);
    change(directory, 'store.holo.md', '```mermaid', 'Prose for Claude.\n\n```mermaid');
    const times = () => readdirSync(directory).map((name) => [name, statSync(join(directory, name)).mtimeMs]);
    const before = times();
    assert.deepEqual(checked(directory), { output: `stamp ${code}: the drawing is the text\n`, status: 0 });
    assert.deepEqual(times(), before);
  });
});

test('--check says who changed: the text, the drawing or both, each with what to do, and ends with 1', () => {
  inDrawn((directory) => {
    const svg = read(directory, 'store.svg');
    const text = read(directory, 'store.holo.md');
    change(directory, 'store.holo.md', 'MySQL row', 'MySQL key');
    assert.deepEqual(checked(directory), broken('the text has changed since store.svg was drawn: draw it again, the same command without --check'));
    writeFileSync(join(directory, 'store.svg'), `${svg} `);
    assert.deepEqual(checked(directory), broken('the text and the drawing store.svg have both changed: move store.svg away and draw again, the same command without --check'));
    writeFileSync(join(directory, 'store.holo.md'), text);
    assert.deepEqual(checked(directory), broken('the drawing store.svg has changed outside holo: move it away and draw again, the same command without --check'));
  });
});

test('--check says a drawing that is missing, and a holo with no stamp yet: with no zone, saved before the stamp, or renamed', () => {
  inDrawn((directory) => {
    const noStamp = broken('there is no stamp of this text yet: draw it, the same command without --check');
    ['holo.md', 'svg'].forEach((extension) => writeFileSync(join(directory, `shop.${extension}`), read(directory, `store.${extension}`)));
    assert.deepEqual(checked(directory, 'shop'), noStamp);
    const { text, zone } = readZone(read(directory, 'store.holo.md'));
    const unstamped = read(directory, 'store.svg').replace(/<metadata>.*?<\/metadata>/, '');
    writeFileSync(join(directory, 'store.svg'), unstamped);
    writeFileSync(join(directory, 'store.holo.md'), withZone(text, unstamped, zone.lines.map(({ line }) => line)));
    assert.deepEqual(checked(directory), noStamp);
    rmSync(join(directory, 'store.svg'));
    assert.deepEqual(checked(directory), broken('the drawing store.svg is missing: draw it again, the same command without --check'));
    writeFileSync(join(directory, 'store.holo.md'), text);
    assert.deepEqual(checked(directory), noStamp);
  });
});

test('--check compares the whole imprints, not the four characters of the stamp', () => {
  inDrawn((directory) => {
    const drawn = imprintOfText(directory, 'store.holo.md');
    change(directory, 'store.holo.md', `"drawn":"${drawn}"`, `"drawn":"${drawn.slice(0, 4)}${'0'.repeat(60)}"`);
    assert.deepEqual(checked(directory), broken('the text has changed since store.svg was drawn: draw it again, the same command without --check'));
  });
});

test('a line of the stamp that is false or missing in the text is a broken stamp, and drawing again writes it right, once, with the text and the SVG as they were', () => {
  inDrawn((directory) => {
    const [text, svg] = ['store.holo.md', 'store.svg'].map((name) => read(directory, name));
    const line = `stamp ${imprintOfText(directory, 'store.holo.md').slice(0, 4)}\n`;
    // `Stamp` as an editor that capitalises the first word of a line writes it.
    ['stamp 0000\n', 'Stamp 0000\n', 'stamp not-a-code\n', 'stamp 0000 \n\n', ''].forEach((written) => {
      writeFileSync(join(directory, 'store.holo.md'), text.replace(line, written));
      assert.deepEqual(checked(directory), broken('the line of the stamp in store.holo.md is not the one draw.mjs wrote: draw it again, the same command without --check'));
      assert.match(printedBy(directory, 'store.holo.md', '--no-png'), /^store\.svg\nsays: /);
      assert.deepEqual(['store.holo.md', 'store.svg'].map((name) => read(directory, name)), [text, svg]);
      assert.equal(checked(directory).status, 0);
    });
  });
});

test('a zone that does not read is a broken stamp, said in one line with the reason at its end, and drawing again refuses it for the same reason', () => {
  inDrawn((directory) => {
    const text = read(directory, 'store.holo.md');
    const imprints = text.split('\n').find((line) => line.startsWith('{"drawn"'));
    const position = text.split('\n').find((line) => line.startsWith('{"name":"A"'));
    const notImprints = 'its first line is not the imprints draw\\.mjs writes';
    const notJson = 'line 1 of the positions: it is not JSON [^\\n]*';
    [
      { damaged: [[imprints, 'damaged']], reasons: [notImprints] },
      { damaged: [[imprints, '{"drawn":1}']], reasons: [notImprints] },
      { damaged: [[position, position.slice(0, -1)]], reasons: [notTheirs, notJson] },
      { damaged: [[imprints, ''], [position, position.slice(0, -1)]], reasons: [notImprints, notJson] },
    ].forEach(({ damaged, reasons }) => {
      writeFileSync(join(directory, 'store.holo.md'), damaged.reduce((written, [from, to]) => written.replace(from, to), text));
      assertZoneRefused(directory, reasons);
    });
  });
});

test('positions changed by hand in the zone are a broken stamp, and drawing again refuses them for the same reason and writes nothing: a number, a key, a line taken away', () => {
  inDrawn((directory) => {
    const [text, svg] = ['store.holo.md', 'store.svg'].map((name) => read(directory, name));
    const position = text.split('\n').find((line) => line.startsWith('{"name":"A"'));
    [position.replace(/"x":[^,]*/, '"x":21'), position.replace('"x"', '"across"'), ''].forEach((changed) => {
      const written = text.replace(`${position}\n`, changed && `${changed}\n`);
      writeFileSync(join(directory, 'store.holo.md'), written);
      assertZoneRefused(directory, [notTheirs]);
      assert.deepEqual(['store.holo.md', 'store.svg'].map((name) => read(directory, name)), [written, svg]);
    });
  });
});

test('on a page of more blocks, positions that lost their block by hand are refused as changed, as --check says', () => {
  inDirectory((directory) => {
    writeFileSync(join(directory, 'store.holo.md'), stradaPageText(titledFlowchart('the road', 'A["ticket"]'), titledFlowchart('the wait', 'W["one week"]')));
    printedBy(directory, 'store.holo.md', '--no-png');
    change(directory, 'store.holo.md', '{"block":"the road",', '{');
    assertZoneRefused(directory, [notTheirs]);
  });
});

test('a zone saved before its positions had an imprint is read as it is, takes the imprint at the next drawing with everything where it stood, and until then is not said to be valid', () => {
  inDrawn((directory) => {
    printedBy(directory, 'store.holo.md', '--no-png', '--move', 'B', '400', '300');
    const [text, svg] = ['store.holo.md', 'store.svg'].map((name) => read(directory, name));
    change(directory, 'store.holo.md', `,"positions":"${readZone(text).zone.positions}"`, '');
    assert.deepEqual(checked(directory), broken('there is no stamp of this text yet: draw it, the same command without --check'));
    assert.match(printedBy(directory, 'store.holo.md', '--no-png'), /^store\.svg\nsays: /);
    assert.deepEqual(['store.holo.md', 'store.svg'].map((name) => read(directory, name)), [text, svg]);
    assert.equal(checked(directory).status, 0);
  });
});

test('of a text with no zone and an SVG beside it, --check says what drawing again does: it moves away one it cannot take the positions from, and draws one that holo drew before the zone', () => {
  inDrawn((directory) => {
    const [text, svg] = ['store.holo.md', 'store.svg'].map((name) => read(directory, name));
    const { text: withoutZone, zone } = readZone(text);
    const beforeZone = (...lines) => `<svg><metadata><holo-places version="1">\n${lines.join('\n')}\n</holo-places></metadata></svg>`;
    const positions = zone.lines.map(({ line }) => JSON.stringify(line));
    const lost = 'it carries no positions, and the text has no zone to take them from: the zone was taken away from the text, or another program than draw\\.mjs drew it';
    [
      { written: withoutZone, beside: svg, reason: lost },
      { written: text.replace('<!-- holo: written', '<!-- written'), beside: svg, reason: lost },
      { written: withoutZone, beside: beforeZone(positions[0], positions[1].slice(1)), reason: 'line 2 of the positions: it is not JSON [^\\n]*' },
    ].forEach(({ written, beside, reason }) => {
      writeFileSync(join(directory, 'store.holo.md'), written);
      writeFileSync(join(directory, 'store.svg'), beside);
      const { output, status } = checked(directory);
      assert.match(output, new RegExp(`^broken stamp: holo does not draw over store\\.svg: move it away and draw again, the same command without --check \\(${reason}\\)\\n$`));
      assert.equal(status, 1);
      const refused = drawIn(directory, 'store.holo.md', '--no-png');
      assert.match(refused.output, new RegExp(`^holo did not draw over store\\.svg, [^\\n]*\\n- ${reason}\\nmove it away`));
      assert.equal(refused.status, 1);
      rmSync(join(directory, 'store.svg'));
      printedBy(directory, 'store.holo.md', '--no-png');
      // Nothing of the zone that was there stays above the new one: the file is the one of the first drawing.
      assert.equal(read(directory, 'store.holo.md'), text);
      assert.equal(checked(directory).status, 0);
    });
    writeFileSync(join(directory, 'store.holo.md'), withoutZone);
    writeFileSync(join(directory, 'store.svg'), beforeZone(...positions));
    assert.deepEqual(checked(directory), broken('there is no stamp of this text yet: draw it, the same command without --check'));
    printedBy(directory, 'store.holo.md', '--no-png');
    assert.equal(checked(directory).status, 0);
  });
});

test('--check goes with the text alone', () => {
  inDrawn((directory) => {
    assert.equal(checked(directory).status, 0);
    [['--move', 'B', '400', '300'], ['--excalidraw'], ['--no-png']].forEach((more) => {
      const refused = drawIn(directory, 'store.holo.md', '--check', ...more);
      assert.match(refused.output, /^draw\.mjs: usage: /);
      assert.equal(refused.status, 1);
    });
  });
});


test('--check launched loads what reads a holo and nothing that draws: no drawer, no measure, no font, no rough.js', () => {
  inDrawn((directory) => {
    const log = join(directory, 'loaded.txt');
    const hook = `import { appendFileSync } from 'node:fs'; export function load(url, context, nextLoad) { if (url.startsWith('file:')) appendFileSync(${JSON.stringify(log)}, url + '\\n'); return nextLoad(url, context); }`;
    const launched = launchIn(directory, `--experimental-loader=data:text/javascript,${encodeURIComponent(hook)}`, drawPath, 'store.holo.md', '--check');
    assert.equal(launched.status, 0, launched.output);
    const own = pathToFileURL(join(drawPath, '..')).href;
    const loaded = readFileSync(log, 'utf8').trim().split('\n').map((url) => url.slice(own.length + 1)).sort();
    assert.deepEqual(loaded, ['check.mjs', 'command.mjs', 'draw.mjs', 'drawn-part.mjs', 'holo-files.mjs', 'positions.mjs', 'refusal.mjs', 'stamp.mjs', 'who-changed.mjs', 'xml.mjs', 'zone.mjs']);
  });
});
