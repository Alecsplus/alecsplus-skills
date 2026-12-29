// The line draw.mjs writes under every drawing, which says it is a holo and from which text: whoever has only the SVG opens that text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawIn, inDirectory, placesIn, printedBy } from './command-for-tests.mjs';
import { CHART, ROAD, stradaPageText, titled } from './texts-for-tests.mjs';
import { readZone, withZone } from './zone.mjs';

// The words of every signature of the SVG `svg`, but the code each ends with.
const signaturesIn = (svg) => [...svg.matchAll(/>(holo · [^<]*) · [0-9a-f]{4}<\/text>/g)].map(([, words]) => words);

test('a page of blocks of more types is signed once, with the name of its text and no folder; the signature is no thing of the zone', () => {
  inDirectory((directory) => {
    mkdirSync(join(directory, 'notes'));
    const text = stradaPageText(titled('the row', 'flowchart TB', 'A["MySQL row"]'), titled('the strada', ...ROAD), titled('the commits', ...CHART));
    writeFileSync(join(directory, 'notes', 'store.holo.md'), text);
    printedBy(directory, 'notes/store.holo.md', '--no-png');
    assert.deepEqual(signaturesIn(readFileSync(join(directory, 'notes', 'store.svg'), 'utf8')), ['holo · store.holo.md']);
    assert.doesNotMatch(readFileSync(join(directory, 'notes', 'store.holo.md'), 'utf8'), /holo ·/);
  });
});

test('a drawing saved before holo signed and stamped it takes signature and stamp the first time it is opened, everything where it was, and from then on it is unchanged', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]', 'B["Mongo document"]', 'A --> B');
    printedBy(directory, 'store.holo.md', '--no-png', '--move', 'B', '400', '300');
    const [textPath, svgPath] = ['store.holo.md', 'store.svg'].map((name) => join(directory, name));
    const signed = readFileSync(svgPath, 'utf8');
    const stamped = readFileSync(textPath, 'utf8');
    // The signature is the last element the drawing holds.
    const unsigned = signed.replace(/<metadata>.*?<\/metadata>/, '').replace(/<text (?:(?!<text).)*<\/text>(?=<\/svg>)/, '');
    assert.doesNotMatch(unsigned, /<metadata|holo ·/);
    const { text, zone } = readZone(stamped);
    writeFileSync(svgPath, unsigned);
    writeFileSync(textPath, withZone(text, unsigned, zone.lines.map(({ line }) => line)).replace(/\nstamp [0-9a-f]{4}(?=\n<!--)/, ''));
    const places = placesIn(svgPath);
    assert.match(printedBy(directory, 'store.holo.md', '--no-png'), /^store\.svg\nsays: /);
    assert.equal(readFileSync(svgPath, 'utf8'), signed);
    assert.equal(readFileSync(textPath, 'utf8'), stamped);
    assert.deepEqual(placesIn(svgPath), places);
    assert.match(printedBy(directory, 'store.holo.md', '--no-png'), /^unchanged: store\.svg\n/);
  });
});

test('a drawing renamed with its text is signed again with its new name', () => {
  inDirectory((directory, write) => {
    write('store', 'A["MySQL row"]');
    printedBy(directory, 'store.holo.md', '--no-png');
    ['holo.md', 'svg'].forEach((extension) => writeFileSync(join(directory, `shop.${extension}`), readFileSync(join(directory, `store.${extension}`))));
    assert.match(printedBy(directory, 'shop.holo.md', '--no-png'), /^shop\.svg\n/);
    assert.deepEqual(signaturesIn(readFileSync(join(directory, 'shop.svg'), 'utf8')), ['holo · shop.holo.md']);
  });
});
