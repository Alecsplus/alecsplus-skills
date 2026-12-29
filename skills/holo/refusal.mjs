// The error holo refuses with, in a file that imports nothing: whoever only reads a holo (`--check`, check.mjs) can refuse
// without loading the measures (refusals.mjs).

/** What holo refuses to save: its message lists every problem. Anything else thrown is a fault of holo itself. */
export class Refusal extends Error {}
