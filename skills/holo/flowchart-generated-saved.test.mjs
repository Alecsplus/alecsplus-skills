// The drawing again of 1000 texts generated from a seed each, from the positions their SVG carries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changesOf } from './changes.mjs';
import { readHoloText } from './holo-text.mjs';
import { placeThings } from './layout.mjs';
import { roomForNames } from './fence-names.mjs';
import { placeAgain } from './place-again.mjs';
import { positionsOf } from './flowchart-positions.mjs';
import { assertFencesHoldTheirs, generatedText } from './generated-for-tests.mjs';
import { apart, savedAndReadBack } from './drawings-for-tests.mjs';
import { fenceLabelBox } from './holo.mjs';

/** The texts generated from the seeds up to `last`, along `direction`, that have a fence, `{ seed, markdown }`: the others have no name of a fence to prove anything on. */
function* textsWithFences(last, direction) {
  for (let seed = 1; seed <= last; seed += 1) {
    const markdown = generatedText(seed, { direction });
    if (markdown.includes('\nsubgraph ')) yield { seed, markdown };
  }
}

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
    for (const { seed, markdown } of textsWithFences(1000, direction)) {
      const [narrow, text] = [markdown.replace(/^(subgraph \w+)\[".*"\]$/gm, '$1["x"]'), markdown].map((written) => readHoloText(written).blocks[0].diagram);
      const { places: { boxes }, news, moved } = placeAgain(text, savedAndReadBack(positionsOf(placeThings(narrow), narrow.things)));
      const pastBorder = text.things.filter(({ name, kind, text: words }) => kind === 'fence' && fenceLabelBox(words).x + fenceLabelBox(words).width > boxes.get(name).width);
      assert.deepEqual([pastBorder.map(({ name }) => name), news, moved], [[], [], []], `seed ${seed}, ${direction}`);
      assertFencesHoldTheirs(text, boxes, `seed ${seed}, ${direction}`);
    }
  }
});

test('a text drawn again from positions saved when the names of its fences took one line has nothing under the two they take now, each fence holding its own things and no other, and says each thing that moved', () => {
  for (const { seed, markdown } of textsWithFences(500, 'TB')) {
    const [oneLine, text] = [markdown, markdown.replace(/^(subgraph \w+\[".*)"\]$/gm, '$1<br>every night"]')].map((written) => readHoloText(written).blocks[0].diagram);
    const { places, steps, widened, ...why } = placeAgain(text, savedAndReadBack(positionsOf(placeThings(oneLine), oneLine.things)));
    const { places: drawn, ...room } = roomForNames(places, text.things, []);
    const { boxes } = drawn;
    const { moved } = changesOf(text.things, drawn, { ...why, placed: places, moves: [], steps: { before: steps, after: room.steps }, widened: [...widened, ...room.widened] });
    const under = text.things.filter(({ name, parent }) => {
      const fence = boxes.get(parent);
      const label = fence && fenceLabelBox(text.things.find((thing) => thing.name === parent).text);
      return fence !== undefined && !apart({ ...label, x: fence.x + label.x, y: fence.y + label.y }, boxes.get(name));
    });
    const cameDown = (name) => (boxes.has(name) ? boxes.get(name).y - places.boxes.get(name).y : 0);
    const alone = text.things.filter(({ name, parent }) => Math.abs(cameDown(name) - cameDown(parent)) > 1e-6).map(({ name }) => name);
    assert.deepEqual([under.map(({ name }) => name), alone.filter((name) => !moved.some((one) => one.name === name))], [[], []], `seed ${seed}`);
    assertFencesHoldTheirs(text, boxes, `seed ${seed}`);
  }
});
