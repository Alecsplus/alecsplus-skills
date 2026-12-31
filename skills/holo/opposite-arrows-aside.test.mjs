// Two opposite arrows one of which stands far aside, for its label or for a third arrow, from a narrow thing or a figure with a long name.
import { test } from 'node:test';
import { FIGURES } from './figures.mjs';
import { NAMES, assertOppositeOpenApart } from './opposite-arrows-for-tests.mjs';
import { arrow, card } from './things-for-tests.mjs';

test('two opposite arrows open away from each other also when one of them, as far aside as its label asks, passes beside a thing too narrow for it, or between a figure and its name', () => {
  const diamond = { ...card('A'), shape: 'diamond', text: 'ok?' };
  const database = { ...card('A'), kind: 'figure', figure: FIGURES.database.strokes, text: NAMES[2] };
  for (const thing of [diamond, database]) {
    for (const other of [card('B'), { ...card('B'), kind: 'person' }, { ...diamond, name: 'B' }]) {
      assertOppositeOpenApart([thing, other], [arrow('A', 'B', 'yes'), arrow('A', 'B', 'no'), arrow('B', 'A', 'again')]);
      assertOppositeOpenApart([thing, other], [arrow('A', 'B', 'one<br>two<br>three'), arrow('B', 'A')]);
      assertOppositeOpenApart([thing, other], [arrow('A', 'B'), arrow('A', 'B'), arrow('B', 'A')]);
    }
  }
});
