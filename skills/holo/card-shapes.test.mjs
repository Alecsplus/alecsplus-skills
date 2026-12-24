import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_SHAPES, PADDING } from './card-shapes.mjs';
import { distanceToOutline, insideOutline } from './outlines-for-tests.mjs';

const WORDS = [{ width: 18, height: 22.5 }, { width: 99, height: 22.5 }, { width: 264, height: 67.5 }, { width: 40, height: 112.5 }, { width: 400, height: 22.5 }];
const NEW_SHAPES = ['diamond', 'cylinder', 'document', 'cloud'];

test('the plain card is the card of every drawing: its words and a padding of 16 px around them', () => {
  assert.equal(PADDING, 16);
  assert.deepEqual(CARD_SHAPES.plain.around({ width: 98.5, height: 22.5 }), { width: 131, height: 54.5 });
  assert.deepEqual(CARD_SHAPES.plain.inner(131, 54.5), { x: 16, y: 16, width: 99, height: 22.5 });
  assert.equal(CARD_SHAPES.plain.outline, undefined);
});

for (const name of NEW_SHAPES) {
  test(`a ${name} is as big as its words need: they stand in the room it leaves them, inside its outline, whatever they are`, () => {
    for (const words of WORDS) {
      const { width, height } = CARD_SHAPES[name].around(words);
      const room = CARD_SHAPES[name].inner(width, height, words);
      assert.ok(room.width >= words.width && room.height >= words.height, `${name} ${JSON.stringify(words)}: room ${JSON.stringify(room)}`);
      const middle = [room.x + room.width / 2, room.y + room.height / 2];
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([side, row]) => [middle[0] + (side * words.width) / 2, middle[1] + (row * words.height) / 2]);
      const outline = CARD_SHAPES[name].outline(width, height);
      corners.forEach((corner) => assert.ok(insideOutline(outline, corner), `${name} ${JSON.stringify(words)}: the words reach out of the outline at ${corner}`));
    }
  });

  test(`the outline of a ${name} is closed and fills its box: it touches its four sides and goes out of none`, () => {
    const [width, height] = [220, 90];
    const outline = CARD_SHAPES[name].outline(width, height);
    assert.deepEqual(outline[0], outline.at(-1));
    const [xs, ys] = [0, 1].map((axis) => outline.map((point) => point[axis]));
    assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(Math.round), [0, width, 0, height]);
  });
}

const cornersOf = ({ x, y, width, height }) => [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];

test('a diamond is twice as wide as tall whatever its words, and at most half as wide again as the card of the same words', () => {
  for (const words of [{ width: 99, height: 22.5 }, { width: 198, height: 45 }, { width: 264, height: 67.5 }]) {
    const { width, height } = CARD_SHAPES.diamond.around(words);
    assert.ok(Math.abs(width - 2 * height) <= 2, `${JSON.stringify(words)}: ${width} by ${height}`);
    assert.ok(width <= 1.5 * CARD_SHAPES.plain.around(words).width, `${JSON.stringify(words)}: ${width} against ${CARD_SHAPES.plain.around(words).width}`);
  }
});

test('the height of a diamond follows its width, half of it, and at the width its words need asks no more than they do', () => {
  assert.deepEqual([400, 333].map(CARD_SHAPES.diamond.heightFor), [200, 166]);
  for (let across = 1; across <= 400; across += 1) {
    for (const down of [22.5, 45, 67.5, 112.5]) {
      const { width, height } = CARD_SHAPES.diamond.around({ width: across, height: down });
      assert.ok(CARD_SHAPES.diamond.heightFor(width) <= height, `words ${across} by ${down}: ${width} by ${height}`);
    }
  }
});

test('the words of a diamond stand 8 px or more inside its slanting sides, in the narrowest diamond of its height and in one wider than they need', () => {
  for (const words of WORDS) {
    const { width, height } = CARD_SHAPES.diamond.around(words);
    for (const wide of [width, width + 150]) {
      const room = CARD_SHAPES.diamond.inner(wide, height, words);
      const outline = CARD_SHAPES.diamond.outline(wide, height);
      assert.deepEqual([room.x + room.width / 2, room.y + room.height / 2].map(Math.round), [wide / 2, height / 2].map(Math.round));
      for (const corner of cornersOf(room)) {
        assert.ok(insideOutline(outline, corner) && distanceToOutline(outline, corner) >= 8, `${JSON.stringify(words)}, ${wide} wide: ${distanceToOutline(outline, corner)} px from the side`);
      }
    }
    assert.ok(CARD_SHAPES.diamond.inner(width - 1, height, words).width < Math.ceil(words.width), `${JSON.stringify(words)}: a narrower one still has room`);
  }
});

test('the corners of a diamond are rounded: its outline turns little by little, never at once', () => {
  const outline = CARD_SHAPES.diamond.outline(300, 150);
  const ways = outline.slice(1).map(([x, y], index) => Math.atan2(y - outline[index][1], x - outline[index][0]));
  const turns = ways.map((way, index) => Math.abs(Math.atan2(Math.sin(way - ways.at(index - 1)), Math.cos(way - ways.at(index - 1)))));
  assert.ok(Math.max(...turns) < Math.PI / 4, `it turns by ${Math.max(...turns)} at once`);
});
