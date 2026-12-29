// What a page (holo.mjs) writes of its own, which is no thing of the text: the legend and the title of a block.
import { CARD_COLOR, DASHED_GRAY } from './colors.mjs';
import {
  BLOCK_TITLE_SIZE, LEGEND_LABEL_INSET, LEGEND_LABEL_SIZE, LEGEND_ROW_GAP, LEGEND_ROW_HEIGHT, LEGEND_SAMPLE_WIDTH,
  blockTitleRoom, boxOf, measure,
} from './sizes.mjs';

/** What a page writes of its own, drawn with its `add` (an element), its `unmarkedText` (words) and its `keep` (a mark). */
export function pageWords({ add, unmarkedText, keep }) {
  function legend(x, y, items) {
    let cursor = y;
    for (const { color = CARD_COLOR, text: label } of items) {
      add('rectangle', x, cursor, LEGEND_SAMPLE_WIDTH, LEGEND_ROW_HEIGHT, { strokeColor: color, backgroundColor: color, roundness: { type: 3 } });
      unmarkedText(x + LEGEND_LABEL_INSET, cursor + (LEGEND_ROW_HEIGHT - measure(label, LEGEND_LABEL_SIZE).height) / 2, label, { size: LEGEND_LABEL_SIZE });
      cursor += LEGEND_ROW_HEIGHT + LEGEND_ROW_GAP;
    }
    return cursor - y - LEGEND_ROW_GAP;
  }

  /**
   * The title of a block of a page of more blocks, written above the block, whose top left corner is (x, y): it
   * takes `blockTitleRoom(title)` there. Marked as `title`, so the measure sees what of another block stands over it;
   * `placed` is where its place is fixed when that is not the text's (the --move of the block, or of its things: a place, or a list of them), as for a thing.
   */
  function blockTitle(x, y, title, { placed } = {}) {
    const written = unmarkedText(x, y - blockTitleRoom(title), title, { size: BLOCK_TITLE_SIZE, color: DASHED_GRAY });
    keep({ kind: 'title', name: title, boxes: [boxOf(written)], placed });
    return written;
  }

  return { legend, blockTitle };
}
