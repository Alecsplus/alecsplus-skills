// The direction a first drawing lays its column out along (layout.mjs), each one a value with the same six functions
// and the one word `goesSideways`.
// A layout works in a frame: `along` the column, from its first thing to its last, and `across` it, from one side to the
// other; a box of the frame is `{ along, across, length, breadth }`, a box of the page `{ x, y, width, height }`.
// A direction turns the one into the other. What is written on the page is not turned: a fence keeps its name at its
// top left in every direction, and the steps of the layout ask the direction where that falls in the frame. Across the
// column, its start is where persons stand: the left of a column that goes up or down, the top of one that goes sideways.

/** Top to bottom, as `flowchart TB` draws: the column goes down the page, and across it is left to right. */
export const DOWN = {
  /** Whether the column goes along the width of the page: the sheet asks it when a thing grows, to know where it grows from (place-again.mjs). */
  goesSideways: false,
  /** The length and breadth, in the frame, of a size `{ width, height }` of the page. */
  frameSize: ({ width, height }) => ({ length: height, breadth: width }),
  /** The box of the page a box of the frame is. */
  pageBox: ({ along, across, length, breadth }) => ({ x: across, y: along, width: breadth, height: length }),
  /** The sides of the frame, `{ alongStart, alongEnd, acrossStart, acrossEnd }`, that the sides of the page are. */
  frameSides: ({ top, right, bottom, left }) => ({ alongStart: top, alongEnd: bottom, acrossStart: left, acrossEnd: right }),
  /**
   * Whether the column passes over the name of a fence it goes through, when it `comesIn` from a thing before the fence
   * and `goesOut` to one after it: going down, when it comes into it from above.
   */
  crossesName: ({ comesIn }) => comesIn,
  /**
   * Where across the column the label of an arrow along it starts, for a label of `breadth`: the drawing puts it on the
   * right of an arrow going down the page (drawn-line.mjs). The room of two or more between the same two things is
   * `labelRooms` (layout-column.mjs).
   */
  labelAcross: () => 0,
  /**
   * Where along the column the label of an arrow that goes across it stands, from where the arrow crosses, for a label
   * that reaches `reach` from it: the stretches `[from, to]` it takes. None for a column going down or up: the arrow goes
   * across the page and its label lies along it, in the gap beside the column (sideGap in layout.mjs).
   */
  labelAlong: () => [],
};

/** Bottom to top, as `flowchart BT` draws: the column goes up the page, across it is left to right, and it leaves a fence through its name. */
export const UP = {
  ...DOWN,
  pageBox: ({ along, across, length, breadth }) => ({ x: across, y: -(along + length), width: breadth, height: length }),
  frameSides: ({ top, right, bottom, left }) => ({ alongStart: bottom, alongEnd: top, acrossStart: left, acrossEnd: right }),
  crossesName: ({ goesOut }) => goesOut,
};

/** Left to right, as `flowchart LR` draws: the column goes along the page, across it is top to bottom, and labels stand below it. */
export const RIGHT = {
  goesSideways: true,
  frameSize: ({ width, height }) => ({ length: width, breadth: height }),
  pageBox: ({ along, across, length, breadth }) => ({ x: along, y: across, width: length, height: breadth }),
  frameSides: ({ top, right, bottom, left }) => ({ alongStart: left, alongEnd: right, acrossStart: top, acrossEnd: bottom }),
  // A fence keeps its name above what it holds, so a column that goes sideways never passes over it.
  crossesName: () => false,
  labelAcross: () => 0,
  // The arrow goes down or up the page, and the drawing puts its label on its right (drawn-line.mjs): along the column.
  labelAlong: (reach) => [[0, reach]],
};

/** Right to left, as `flowchart RL` draws: the column goes back along the page, across it is top to bottom, and labels stand above it. */
export const LEFT = {
  ...RIGHT,
  pageBox: ({ along, across, length, breadth }) => ({ x: -(along + length), y: across, width: length, height: breadth }),
  frameSides: ({ top, right, bottom, left }) => ({ alongStart: right, alongEnd: left, acrossStart: top, acrossEnd: bottom }),
  labelAcross: (breadth) => -breadth,
  labelAlong: (reach) => [[-reach, 0]],
};

/** The direction of each word Mermaid writes after `flowchart`, or after `direction` in a subgraph. */
export const DIRECTIONS = { TB: DOWN, TD: DOWN, BT: UP, LR: RIGHT, RL: LEFT };
