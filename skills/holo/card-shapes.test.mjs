import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_SHAPES, PADDING } from './card-shapes.mjs';

const WORDS = [{ width: 18, height: 22.5 }, { width: 99, height: 22.5 }, { width: 264, height: 67.5 }, { width: 40, height: 112.5 }, { width: 400, height: 22.5 }];
const NEW_SHAPES = ['diamond', 'cylinder', 'document', 'cloud'];

/** Whether `point` is inside the closed polygon `outline` (even-odd). */
function inside(outline, [x, y]) {
  let crossings = 0;
  outline.slice(1).forEach(([toX, toY], index) => {
    const [fromX, fromY] = outline[index];
    if ((fromY > y) !== (toY > y) && x < fromX + ((y - fromY) / (toY - fromY)) * (toX - fromX)) crossings += 1;
  });
  return crossings % 2 === 1;
}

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
      const room = CARD_SHAPES[name].inner(width, height);
      assert.ok(room.width >= words.width && room.height >= words.height, `${name} ${JSON.stringify(words)}: room ${JSON.stringify(room)}`);
      const middle = [room.x + room.width / 2, room.y + room.height / 2];
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([side, row]) => [middle[0] + (side * words.width) / 2, middle[1] + (row * words.height) / 2]);
      const outline = CARD_SHAPES[name].outline(width, height);
      corners.forEach((corner) => assert.ok(inside(outline, corner), `${name} ${JSON.stringify(words)}: the words reach out of the outline at ${corner}`));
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

test('a card wider than its words need keeps the room in the middle, so the words are still inside the diamond', () => {
  const room = CARD_SHAPES.diamond.inner(400, 100);
  assert.deepEqual(room, { x: 108, y: 33, width: 184, height: 34 });
});
