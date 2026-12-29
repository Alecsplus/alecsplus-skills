// Where a drawer stands a block on the page, by the contract at the top of drawers.mjs, when nothing inside it says where.

/**
 * The top left corner of a block: where the page saw it (`stood`, the box the page saved), else `at`, where it is put a first
 * time, as far `shift`, `{ x, y }`, as the page asks.
 */
export const blockCorner = (stood, shift, at) => {
  const base = stood ?? at;
  return { x: base.x + shift.x, y: base.y + shift.y };
};
