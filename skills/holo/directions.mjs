// The direction a first drawing lays its column out along (layout.mjs), each one a value with the same four functions.
// A layout works in a frame: `along` the column, from its first thing to its last, and `across` it, from one side to the
// other; a box of the frame is `{ along, across, length, breadth }`, a box of the page `{ x, y, width, height }`.
// A direction turns the one into the other. What is written on the page is not turned: a fence keeps its name at its
// top left in every direction, and the steps of the layout ask the direction where that falls in the frame.

/** Top to bottom, as `flowchart TB` draws: the column goes down the page, and across it is left to right. */
export const DOWN = {
  /** The length and breadth, in the frame, of a size `{ width, height }` of the page. */
  frameSize: ({ width, height }) => ({ length: height, breadth: width }),
  /** The box of the page a box of the frame is. */
  pageBox: ({ along, across, length, breadth }) => ({ x: across, y: along, width: breadth, height: length }),
  /** The sides of the frame, `{ alongStart, alongEnd, acrossStart, acrossEnd }`, that the sides of the page are. */
  frameSides: ({ top, right, bottom, left }) => ({ alongStart: top, alongEnd: bottom, acrossStart: left, acrossEnd: right }),
  /** Whether the column passes over the name of a fence it goes through: going down, when it comes into it from above. */
  crossesName: ({ comesIn }) => comesIn,
};
