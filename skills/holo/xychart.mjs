// The drawer of an xychart block of a holo text: it places the block `xychart-text.mjs` reads and draws it, by the contract
// at the top of drawers.mjs. It is drawn by hand with the signs of holo: the axes, a bar filled with the colour of the
// cards for each category, the line through the values, the value above each bar, the category below the axis, the titles.
//
// A chart has no thing to name and no position to save: a bar stands where its category and its value put it, so a --move
// can name nothing in it and the lines of the positions it gives are none. Where the block stands on the page the page
// saves (blocks.mjs) and gives back as `stood`; the block as a whole moves with a --move of its title.
//
// Each category is as wide as the widest of its bar and its words, and the categories stand a gap apart, so no word stands
// over a bar or over the words beside it; the value of a category stands above whatever is highest in its width, its bar or
// the line, so the line passes under no word. The page measures it all (refusals.mjs): words in their column, bars apart.

import { DASHED_GRAY, INK } from './colors.mjs';
import { CARD_COLOR, measure } from './holo.mjs';
import { blockCorner } from './block-corner.mjs';
import { ORIGIN, bounds } from './thing-room.mjs';
import { unseenInChartSaid } from './unseen-names.mjs';
import { XYCHART_READS, readXychart } from './xychart-text.mjs';

export const PLOT_HEIGHT = 240;
const BAR_WIDTH = 70;
const COLUMN_GAP = 60;
const AXIS_OVERSHOOT = 10;
const TICK_GAP = 12;
const TITLE_GAP = 16;
const TOP_ROOM = 36;
const VALUE_GAP = 6;
const CATEGORY_GAP = 10;
const AXIS_TITLE_GAP = 4;
const SIZES = { title: 18, axis: 13, value: 18, category: 16 };

const LINE_COLOR = '#f2f2f2';
const ALONE = { x: ORIGIN, y: ORIGIN };
const NOT_SHIFTED = { x: 0, y: 0 };

const moved = (box, dx, dy) => ({ ...box, x: box.x + dx, y: box.y + dy });
const numberSaid = (value) => String(Math.round(value * 100) / 100);

/** A part of the chart: its `box` in the coordinates of the layout and `drawAt(page, dx, dy)`, which draws it as far from there. */
const wordsPart = (x, y, content, { size, color, align = 'left', room }) => {
  const { width, height } = measure(content, size);
  const left = { left: x, center: x - width / 2, right: x - width }[align];
  return { box: { x: left, y, width, height }, drawAt: (page, dx, dy) => page.text(x + dx, y + dy, content, { size, color, align, room: room && moved(room, dx, dy) }) };
};
const axisPart = (from, to) => ({
  box: { x: from[0], y: from[1], width: to[0] - from[0], height: to[1] - from[1] },
  drawAt: (page, dx, dy) => page.line([from[0] + dx, from[1] + dy], [to[0] + dx, to[1] + dy], { color: INK, width: 2, roughness: 1 }),
});
const barPart = (x, y, height, name, room) => ({
  box: { x, y, width: BAR_WIDTH, height },
  drawAt: (page, dx, dy) => page.bar(x + dx, y + dy, BAR_WIDTH, height, { color: CARD_COLOR, name, room: moved(room, dx, dy) }),
});
const tracePart = (points) => ({
  box: bounds(points.map(([x, y]) => ({ x, y, width: 0, height: 0 }))),
  drawAt: (page, dx, dy) => page.trace(points.map(([x, y]) => [x + dx, y + dy]), { color: LINE_COLOR, name: 'line' }),
});

/** Where the line through `points` (by increasing x) stands at `x`; undefined where it is not. */
function lineAt(points, x) {
  const stretch = points.slice(1).findIndex(([right], index) => x >= points[index][0] && x <= right);
  const [[fromX, fromY], [toX, toY]] = stretch < 0 ? [[0, undefined], [0, undefined]] : [points[stretch], points[stretch + 1]];
  return fromY === undefined ? undefined : fromY + ((toY - fromY) * (x - fromX)) / (toX - fromX);
}

/** The parts of the chart `read` says (`wordsPart`, `axisPart`, `barPart`, `tracePart`), in the coordinates of a layout of their own. */
function layOut({ title, xTitle, yTitle, categories, range, bar, line }) {
  const shown = bar ?? line;
  const heightOf = (value) => ((value - range.min) / (range.max - range.min)) * PLOT_HEIGHT;
  const ticks = [range.min, (range.min + range.max) / 2, range.max].map((value) => ({ value, words: numberSaid(value) }));
  const widest = (contents, size) => Math.max(0, ...contents.map((content) => measure(content, size).width));
  const axisX = Math.max(widest(ticks.map(({ words }) => words), SIZES.axis) + TICK_GAP, widest(yTitle === undefined ? [] : [yTitle], SIZES.axis));
  const plotTop = (title === undefined ? 0 : measure(title, SIZES.title).height + TITLE_GAP) + TOP_ROOM;
  const baseline = plotTop + PLOT_HEIGHT;
  const categoryHeight = measure('x', SIZES.category).height;
  let cursor = axisX + COLUMN_GAP / 2;
  const columns = categories.map((category, index) => {
    const width = Math.ceil(Math.max(BAR_WIDTH, widest([category], SIZES.category), widest([numberSaid(shown[index])], SIZES.value)));
    const column = { x: cursor, width, center: cursor + width / 2 };
    cursor += width + COLUMN_GAP;
    return column;
  });
  const plotEnd = cursor - COLUMN_GAP / 2;
  const points = line === undefined ? undefined : columns.map(({ center }, index) => [center, baseline - heightOf(line[index])]);
  const roomOf = ({ x, width }) => ({ x, y: plotTop - TOP_ROOM, width, height: TOP_ROOM + PLOT_HEIGHT + CATEGORY_GAP + categoryHeight });
  const tops = columns.map((column, index) => {
    const words = measure(numberSaid(shown[index]), SIZES.value).width;
    const along = [column.center - words / 2, column.center, column.center + words / 2];
    const aboveBar = bar === undefined ? [] : [baseline - heightOf(bar[index])];
    const aboveLine = points === undefined ? [] : along.map((x) => lineAt(points, x)).filter((y) => y !== undefined);
    return Math.min(...aboveBar, ...aboveLine);
  });
  const parts = [
    axisPart([axisX, plotTop - AXIS_OVERSHOOT], [axisX, baseline]),
    axisPart([axisX, baseline], [plotEnd, baseline]),
    ...ticks.map(({ value, words }) => wordsPart(axisX - TICK_GAP, baseline - heightOf(value) - measure(words, SIZES.axis).height / 2, words, { size: SIZES.axis, color: DASHED_GRAY, align: 'right' })),
    ...(title === undefined ? [] : [wordsPart(0, 0, title, { size: SIZES.title })]),
    ...(yTitle === undefined ? [] : [wordsPart(axisX, plotTop - AXIS_OVERSHOOT - AXIS_TITLE_GAP - measure(yTitle, SIZES.axis).height, yTitle, { size: SIZES.axis, color: DASHED_GRAY, align: 'right' })]),
    ...(xTitle === undefined ? [] : [wordsPart((axisX + plotEnd) / 2, baseline + CATEGORY_GAP + categoryHeight + AXIS_TITLE_GAP, xTitle, { size: SIZES.axis, color: DASHED_GRAY, align: 'center' })]),
    ...(bar === undefined ? [] : columns.map((column, index) => barPart(column.center - BAR_WIDTH / 2, baseline - heightOf(bar[index]), heightOf(bar[index]), categories[index], roomOf(column)))),
    ...(points === undefined ? [] : [tracePart(points)]),
    ...columns.flatMap((column, index) => [
      wordsPart(column.center, tops[index] - VALUE_GAP - measure('0', SIZES.value).height, numberSaid(shown[index]), { size: SIZES.value, align: 'center', room: roomOf(column) }),
      wordsPart(column.center, baseline + CATEGORY_GAP, categories[index], { size: SIZES.category, align: 'center', room: roomOf(column) }),
    ]),
  ];
  return parts;
}

/**
 * The chart `read` (as `readXychart` gives it) placed on the page, by the contract at the top of drawers.mjs: where the
 * drawing before stood it (`stood`, the box the page saved) as far `shift` as the page asks, else with its top left corner
 * `at`; `{ parts, offset, box, beneathTitle }`, what `layOut` gives, how far from its layout it is drawn, the box it takes on
 * the page and what the title of the block stands on: the corner of that box, with no label.
 */
function placeXychart(read, { stood, shift = NOT_SHIFTED, at = ALONE }) {
  const parts = layOut(read);
  const around = bounds(parts.map(({ box }) => box));
  const corner = blockCorner(stood, shift, at);
  return { parts, offset: { x: corner.x - around.x, y: corner.y - around.y }, box: { ...corner, width: around.width, height: around.height }, beneathTitle: { ...corner, labels: [] } };
}

/** The chart placed by `placeXychart` drawn on `page`: it gives no position, says nothing and passes over nothing. */
function drawXychart({ parts, offset }, page) {
  parts.forEach(({ drawAt }) => drawAt(page, offset.x, offset.y));
  return { positions: [], saying: [], seen: [] };
}

/** The drawer of an xychart block, by the contract at the top of drawers.mjs. */
export const xychartDrawer = {
  reads: XYCHART_READS,
  read: readXychart,
  unseenNameSaid: unseenInChartSaid,
  names: () => [],
  readPositions: (lines) => ({ positions: undefined, problems: lines.map((_, index) => ({ index, problem: 'an xychart saves no positions, only where it stands' })) }),
  place: placeXychart,
  draw: drawXychart,
};
