// The drawing again of 1000 texts generated from a seed each, from the positions their SVG carries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { placeAgain } from './place-again.mjs';
import { positionsOf } from './flowchart-positions.mjs';
import { generatedText } from './generated-for-tests.mjs';
import { savedAndReadBack } from './drawings-for-tests.mjs';

test('a text drawn again from the positions its SVG carries gives back the first drawing: no thing loses its place', () => {
  for (const shapes of [false, true]) {
    for (let seed = 1; seed <= 1000; seed += 1) {
      const text = readHoloText(generatedText(seed, { shapes })).blocks[0].diagram;
      const first = placeThings(text);
      const carried = savedAndReadBack(positionsOf(first, text.things));
      const again = placeAgain(text, carried);
      assert.deepEqual(again.news, [], `seed ${seed}, shapes ${shapes}`);
      assert.deepEqual(again.places, first, `seed ${seed}, shapes ${shapes}`);
    }
  }
});
