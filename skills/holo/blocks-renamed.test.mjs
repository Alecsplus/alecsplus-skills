// Drawn again, a block where nothing of the drawing before stays, as when its only thing changes its name, stands where it stood.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placedBlocks } from './block-places.mjs';

import { bottom, titledFlowchart } from './blocks-for-tests.mjs';
import { NOTHING_GIVEN, drawn, moving, placeOf, wordNamed } from './pages-for-tests.mjs';
import { stradaPageText as textOf } from './texts-for-tests.mjs';

const ENTRY = ['k["plum: the store"]:::legend', 'style k fill:#5e2a4b'];
// A page of three blocks, the middle one of the lines `middle`, the first of one card and the lines `more`.
const pageOf = (middle, more = []) => textOf(titledFlowchart('la strada', 'A["ticket"]', ...more), titledFlowchart('quanto aspetti', ...middle), titledFlowchart('e poi', 'C["done"]'));

test('a block whose only thing changes its name is drawn again with the new one where the old one stood, and the other blocks stay, also when it keeps only an entry, now in the legend above', () => {
  for (const entry of [[], ENTRY]) {
    const before = drawn(pageOf(['W["one week"]', ...entry]));
    const again = drawn(pageOf(['N["one week"]', ...entry]), before.positions);
    assert.deepEqual(again.positions, before.positions.map((line) => (line.name === 'quanto aspetti.W' ? { ...line, name: 'quanto aspetti.N' } : line)));
    assert.deepEqual(again.saying, ['new: quanto aspetti.N, in a provisional place at the bottom']);
  }
});

test('a block put by a --move keeps that place when its only thing changes its name, and takes the one a --move of the same launch gives it', () => {
  const alone = (name) => textOf(titledFlowchart('la strada', `${name}["ticket"]`));
  const put = drawn(alone('A'), drawn(alone('A')).positions, moving(['la strada', 300, 400]));
  const cornerOfN = (given) => { const { x, y } = placeOf(drawn(alone('N'), put.positions, given), 'N'); return [x, y]; };
  assert.deepEqual(cornerOfN(NOTHING_GIVEN), [300, 400]);
  assert.deepEqual(cornerOfN(moving(['la strada', 500, 600])), [500, 600]);
});

test('a block left with no thing, its entry in the legend above, keeps its title where it was, and comes down when the block above grows', () => {
  const before = drawn(pageOf(['W["one week"]', ...ENTRY]));
  const titleOf = (drawing) => wordNamed(drawing.drawing, 'quanto aspetti').y;
  assert.equal(titleOf(drawn(pageOf(ENTRY), before.positions)), titleOf(before));
  const grown = drawn(pageOf(ENTRY, ['D["a day"]', 'E["a night"]', 'A --> D', 'D --> E']), before.positions);
  assert.ok(titleOf(grown) > bottom(placeOf(grown, 'la strada.E')), JSON.stringify(grown.positions));
});

test('a drawer that leaves its block where it is when asked to go down stops the drawing, instead of being asked for ever', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const page = ['uno', 'due'].map((title) => ({ title, titleRoom: 0, drawer: { place: () => ({ box }) } }));
  const clashesAmong = () => [{ problem: 'two overlap', taken: new Map(page.map(({ title }) => [title, [box]])) }];
  const given = page.map(() => NOTHING_GIVEN);
  assert.throws(() => placedBlocks(page, undefined, given, { newPage: undefined, clashesAmong }), /the block "uno" was asked to go down and did not/);
});
