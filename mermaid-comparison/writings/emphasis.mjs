// The words where Markdown may find an emphasis, or a piece of code: a state named with each. They are drawn at random, always
// the same ones.

/** The numbers under a `ceiling`, at random, that a `seed` always gives the same (mulberry32). */
function randomFrom(seed) {
  let state = seed;
  return (ceiling) => {
    state = (state + 0x6D2B79F5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) % ceiling;
  };
}

function wordsOf(signs) {
  const random = randomFrom(7);
  return Array.from({ length: 200000 }, () => Array.from({ length: 2 + random(9) }, () => signs[random(signs.length)]).join('').trim());
}

const WORDS = ['*a .b(\\`', '_a .b(\\`'].flatMap(wordsOf).filter((words) => words !== '');
export const EMPHASES = WORDS.map((words) => ['stateDiagram-v2', `state "${words}" as s`]);
