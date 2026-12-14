import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holo } from './holo.mjs';
import { renderSvg } from './render.mjs';

test('a checked drawing becomes an SVG in the same process, sized to what it holds', () => {
  const page = holo({ says: 'the Patatine are one row in MySQL', sources: ['db/schema.sql:42'] });
  page.card(0, 0, 300, 'MySQL row');
  const { svg, width, height } = renderSvg(page.drawingFor('topic.svg'));
  assert.ok(svg.startsWith('<svg '), svg.slice(0, 40));
  assert.ok(svg.includes('>MySQL row</text>'));
  assert.deepEqual([width, height], [340, 95]);
});
