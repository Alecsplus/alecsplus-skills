// What the same question asked again costs once: a first drawing asks the page about the same lines at every detour it tries (detours.mjs), and
// most of them have not moved.

/**
 * `make`, asked once for each key: `(asked) => made`, what it made kept by `keyOf(asked)`, or by what is asked itself when there is no `keyOf`. `make` must
 * depend on that key alone. What it keeps lives as long as whoever holds the function: one is made for each page or drawing, never for the program.
 */
export function remembered(make, keyOf = (asked) => asked) {
  const madeByKey = new Map();
  return (asked) => {
    const key = keyOf(asked);
    if (!madeByKey.has(key)) madeByKey.set(key, make(asked));
    return madeByKey.get(key);
  };
}

/** The items of the iterator `items` as many times as they are gone through, each asked of it once, and only when someone gets that far. */
export function replayed(items) {
  const given = [];
  const hasAt = (index) => {
    const next = index < given.length ? { done: true } : items.next();
    if (!next.done) given.push(next.value);
    return index < given.length;
  };
  return { * [Symbol.iterator]() { for (let index = 0; hasAt(index); index += 1) yield given[index]; } };
}
