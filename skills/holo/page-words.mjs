// What a page (holo.mjs) writes of its own, which is no thing of the text: the legend, the title of a block and the lines that part two blocks.
import { CARD_COLOR, DASHED_GRAY } from './colors.mjs';
import {
  BLOCK_SUBTITLE_SIZE, BLOCK_TITLE_SIZE, LEGEND_LABEL_INSET, LEGEND_LABEL_SIZE, LEGEND_ROW_GAP, LEGEND_ROW_HEIGHT, LEGEND_SAMPLE_WIDTH,
  blockTitleRoom, boxOf, legendSize, measure,
} from './sizes.mjs';
import { passingOver } from './strokes.mjs';

/** What a page writes of its own, drawn with its `add` (an element), its `unmarkedText` (words), its `unmarkedLine` and its `keep` (a mark). */
export function pageWords({ add, unmarkedText, unmarkedLine, keep }) {
  /**
   * A legend, a row for each of `items`, each `{ color, text }`, from its top left corner (x, y): it takes `legendSize(items)`
   * there. Marked as one `legend`, so the measure sees what stands over it; `entry` is the name in the text of its first row, by
   * which a --move names it, and `placed` where its place is fixed when that is not the text's, as for a thing. Says how tall it is.
   */
  function legend(x, y, items, { entry, placed } = {}) {
    let cursor = y;
    for (const { color = CARD_COLOR, text: label } of items) {
      add('rectangle', x, cursor, LEGEND_SAMPLE_WIDTH, LEGEND_ROW_HEIGHT, { strokeColor: color, backgroundColor: color, roundness: { type: 3 } });
      unmarkedText(x + LEGEND_LABEL_INSET, cursor + (LEGEND_ROW_HEIGHT - measure(label, LEGEND_LABEL_SIZE).height) / 2, label, { size: LEGEND_LABEL_SIZE });
      cursor += LEGEND_ROW_HEIGHT + LEGEND_ROW_GAP;
    }
    const size = legendSize(items);
    keep({ kind: 'legend', name: items.map(({ text: label }) => label).join(', '), entry, boxes: [{ x, y, ...size }], placed });
    return size.height;
  }

  /**
   * The title of a block of a page of more blocks, and under it its `subtitle`, if any, written above the block, whose top
   * left corner is (x, y): they take `blockTitleRoom(title, subtitle)` there. Marked as one `title`, so the measure sees
   * what of another block stands over either; `placed` is where its place is fixed when that is not the text's (the --move
   * of the block, or of its things: a place, or a list of them), as for a thing.
   */
  function blockTitle(x, y, title, { subtitle, placed } = {}) {
    const name = unmarkedText(x, y - blockTitleRoom(title, subtitle), title, { size: BLOCK_TITLE_SIZE });
    const under = subtitle === undefined ? [] : [unmarkedText(x, name.y + name.height, subtitle, { size: BLOCK_SUBTITLE_SIZE, color: DASHED_GRAY })];
    keep({ kind: 'title', name: title, boxes: [name, ...under].map(boxOf), placed });
    return name;
  }

  /**
   * The lines that part the blocks of a page, whose `rooms` are the boxes they take, each with its title: one drawn by hand,
   * as wide as them all, in the middle of each height that no block takes, between those above it and those below; so none
   * between blocks side by side, nor where it would pass over one of the boxes `legends`, a legend a --move put between two.
   */
  function blockRules(rooms, legends) {
    const left = Math.min(...rooms.map(({ x }) => x));
    const right = Math.max(...rooms.map(({ x, width }) => x + width));
    const downThePage = [...rooms].sort((one, other) => one.y - other.y);
    downThePage.slice(1).forEach(({ y }, index) => {
      const above = Math.max(...downThePage.slice(0, index + 1).map((room) => room.y + room.height));
      const line = [[left, (above + y) / 2], [right, (above + y) / 2]];
      if (y > above && !legends.some(passingOver(line))) unmarkedLine(...line, { color: DASHED_GRAY, width: 2, roughness: 1 });
    });
  }

  return { legend, blockTitle, blockRules };
}
