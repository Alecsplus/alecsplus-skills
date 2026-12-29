import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stampMetadata } from './stamp.mjs';
import { textOf } from './texts-for-tests.mjs';
import { whoChanged } from './who-changed.mjs';
import { drawnImprintOf, readZone, withZone } from './zone.mjs';

const textName = 'store.holo.md';
const text = textOf('A["MySQL row"]');
const otherText = textOf('A["MySQL key"]');
const svgOf = (metadata) => Buffer.from(`<svg>${metadata}</svg>`);
const stamped = svgOf(stampMetadata({ textName, drawn: drawnImprintOf(text) }));
const unstamped = svgOf('');
const otherSvg = Buffer.from('<svg><rect/></svg>');
const zoneFor = (svg) => readZone(withZone(text, svg, [])).zone;

test('who changed has one name for each thing that can be beside a text', () => {
  const zone = zoneFor(stamped);
  const scenes = {
    neverDrawn: { text },
    drawnBeforeZone: { text, svg: otherSvg, svgPositions: { lines: [], problems: [] } },
    unreadDrawing: { text, svg: stamped, svgPositions: { lines: [], problems: ['it carries no positions'] } },
    unreadZone: { text, zone: { ...zone, problems: ['line 1 of the positions: it is not JSON'] }, svg: otherSvg },
    drawingGone: { text, zone },
    textAndDrawingGone: { text: otherText, zone },
    drawing: { text, zone, svg: otherSvg },
    textAndDrawing: { text: otherText, zone, svg: otherSvg },
    text: { text: otherText, zone, svg: stamped },
    unstamped: { text, zone: zoneFor(unstamped), svg: unstamped },
    stampLine: { text, zone: { ...zone, stamp: 'stamp 0000' }, svg: stamped },
    nobody: { text, zone, svg: stamped },
  };
  Object.entries(scenes).forEach(([who, files]) => assert.equal(whoChanged({ textName, ...files }), who));
  assert.equal(whoChanged({ textName: 'shop.holo.md', text, zone, svg: stamped }), 'unstamped');
  assert.equal(whoChanged({ textName, text, zone: { ...zone, stamp: undefined }, svg: stamped }), 'stampLine');
  assert.equal(whoChanged({ textName, text, zone: { ...zone, positions: undefined }, svg: stamped }), 'unstamped');
});
