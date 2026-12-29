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
