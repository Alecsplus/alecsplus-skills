// The drawing again of 1000 texts generated from a seed each, from the positions their SVG carries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { placeAgain } from './place-again.mjs';
import { positionsOf } from './flowchart-positions.mjs';
import { assertFencesHoldTheirs, generatedText } from './generated-for-tests.mjs';
import { savedAndReadBack } from './drawings-for-tests.mjs';
import { fenceLabelBox } from './holo.mjs';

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

test('a text drawn again from positions saved when the names of its fences took less room has every name inside its fence, each fence holding its own things and no other', () => {
  for (const direction of ['TB', 'LR']) {
    for (let seed = 1; seed <= 1000; seed += 1) {
      const markdown = generatedText(seed, { direction });
      const [narrow, text] = [markdown.replace(/^(subgraph \w+)\[".*"\]$/gm, '$1["x"]'), markdown].map((written) => readHoloText(written).blocks[0].diagram);
      const { places: { boxes }, news, moved } = placeAgain(text, savedAndReadBack(positionsOf(placeThings(narrow), narrow.things)));
      const pastBorder = text.things.filter(({ name, kind, text: words }) => kind === 'fence' && fenceLabelBox(words).x + fenceLabelBox(words).width > boxes.get(name).width);
      assert.deepEqual([pastBorder.map(({ name }) => name), news, moved], [[], [], []], `seed ${seed}, ${direction}`);
      assertFencesHoldTheirs(text, boxes, `seed ${seed}, ${direction}`);
    }
  }
});
