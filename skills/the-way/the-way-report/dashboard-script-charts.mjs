// The part of the page script that draws the tiles, the chart and the small lines. It is text, pasted into the function of
// dashboard-script.mjs: it reads that function's `texts`, `state`, helpers and counts, and does not run on its own.
export const CHARTS_SCRIPT = String.raw`function titleOf(label, found) { return '<title>' + escapeHtml(label + ': ' + fill(texts.partOfWhole, found)) + '</title>'; }
function xPercent(index, count) { return count > 1 ? 100 * index / (count - 1) : 50; }
// A line through one point only is drawn to that same point, or it would not show.
function withTwoEnds(points) { return points.length === 1 ? [points[0], points[0]] : points; }
// One band for each bucket, side by side across the 100 units of a small drawing, each with its title to hover.
function hoverBands(titles, height) {
  const slot = 100 / titles.length;
  return titles.map(function (title, index) { return '<rect class="band" x="' + round(slot * index) + '" y="0" width="' + round(slot) + '" height="' + height + '">' + title + '</rect>'; }).join('');
}
// The small line of one count for each bucket, in a row of the table or in a tile of the plugin.
function sparkline(list, values, lineClass, width) {
  const maximum = Math.max.apply(null, values.concat([1]));
  const points = values.map(function (value, index) { return round(xPercent(index, values.length)) + ',' + round(18 - 16 * value / maximum); });
  const titles = list.map(function (bucket, index) { return '<title>' + escapeHtml(bucketLabel(bucket) + ': ' + values[index]) + '</title>'; });
  return '<svg viewBox="0 0 100 20" preserveAspectRatio="none" width="' + width + '" height="20" aria-hidden="true"><polyline class="' + lineClass + '" points="' + withTwoEnds(points).join(' ') + '"/>' + hoverBands(titles, 20) + '</svg>';
}
// The polyline joins the buckets that have something to count, in order, skipping the empty ones.
function joinedPoints(points, count, yOf) {
  const joined = points.filter(function (point) { return point.share !== null; }).map(function (point) { return round(xPercent(points.indexOf(point), count)) + ',' + round(yOf(point)); });
  return withTwoEnds(joined);
}
function trendSvg(points, cls) {
  const count = Math.max(points.length, 1);
  const slot = 100 / count;
  const bands = hoverBands(points.map(function (point) { return titleOf(point.label, point); }), 30);
  const maximum = Math.max.apply(null, points.map(function (point) { return point.part; }).concat([1]));
  const body = state.mode === 'shares'
    ? '<polyline class="trend ' + cls + '" points="' + joinedPoints(points, count, function (point) { return 28 - 26 * Math.min(point.share, 100) / 100; }).join(' ') + '"/>'
    : points.map(function (point, index) { const height = 26 * point.part / maximum; return '<rect class="bar ' + cls + '" x="' + round(slot * index + slot * 0.1) + '" y="' + round(28 - height) + '" width="' + round(slot * 0.8) + '" height="' + round(height) + '"/>'; }).join('');
  const values = points.map(function (point) { return state.mode === 'shares' ? (point.share === null ? '—' : point.share + '%') : point.part; }).join(', ');
  return { maximum: maximum, html: '<svg viewBox="0 0 100 30" preserveAspectRatio="none" width="100%" height="36" role="img" aria-label="' + escapeHtml(fill(texts.tileTrendAria, { unit: unitWord(), values: values })) + '"><line class="base" x1="0" y1="28" x2="100" y2="28"/>' + body + bands + '</svg>' };
}
function renderTiles(total, list) {
  const numbers = quantities(total);
  const isShares = state.mode === 'shares';
  element('tiles').innerHTML = TILES.map(function (tile, index) {
    const found = numbers[index];
    const share = shareText(found.part, found.whole);
    const small = isShares ? fill(texts[tile.shares], found) : fill(texts[tile.numbers], { other: total.other, whole: found.whole, share: share });
    const trend = trendSvg(pointsOf(total, list, index), tile.cls);
    const scale = isShares ? perUnit(texts.tileScaleShares) : fill(texts.tileScaleNumbers, { unit: unitWord(), maximum: trend.maximum });
    const since = ['closed', 'taken', 'open'][index];
    const note = since && total.missing[since] ? '<div class="note">' + escapeHtml(fill(texts.countedSince, { date: total.since[since] ? dayLabel(total.since[since]) : '—' })) + '</div>' : '';
    return '<article class="card tile"><div class="tileHead"><span>' + escapeHtml(texts[tile.title]) + '</span>' + infoMarkup(texts, tile.info, 'right', 'infoCounts') + '</div>'
      + '<div class="big ' + tile.cls + '"><b>' + escapeHtml(isShares ? share : found.part) + '</b><span>' + escapeHtml(small) + '</span></div>' + trend.html
      + '<div class="tileScale"><span>' + escapeHtml(list.length ? bucketLabel(list[0]) : '') + '</span><span>' + escapeHtml(scale) + '</span><span>' + escapeHtml(list.length ? bucketLabel(list[list.length - 1]) : '') + '</span></div>' + note + '</article>';
  }).join('');
}
function renderHabit(total, list) {
  const last = total.buckets[list[list.length - 1]] || emptyBucket();
  element('habit').innerHTML = '<span class="habitTitle">' + escapeHtml(texts.habitTitle) + '</span><span>'
    + fillHtml(texts.habitText, { share: '<b>' + escapeHtml(shareText(total.withLine, total.answers)) + '</b>', part: total.withLine, whole: total.answers, unit: escapeHtml(unitWord()), last: escapeHtml(shareText(last.withLine, last.answers)) })
    + '</span>' + infoMarkup(texts, 'infoHabit', 'left');
}
function niceMaximum(value) {
  const clamped = Math.max(value, 2);
  const power = Math.pow(10, Math.floor(Math.log10(clamped)));
  return [1, 2, 4, 6, 8, 10].map(function (step) { return step * power; }).filter(function (candidate) { return candidate >= clamped; })[0];
}
function tipHeading(label) { return state.unit === 'week' ? fill(texts.tipWeek, { label: label }) : label; }
function xLabels(list, positionOf) {
  const step = Math.ceil(list.length / 10);
  return list.map(function (bucket, index) { return index % step === 0 ? '<text class="xText" x="' + round(positionOf(index)) + '" y="226" text-anchor="middle">' + escapeHtml(bucketLabel(bucket)) + '</text>' : ''; }).join('');
}
function gridLines(labels) {
  return [0, 1, 2].map(function (step) {
    const y = TOP + (BASE - TOP) * step / 2;
    return '<line class="' + (step === 2 ? 'axisLine' : 'gridLine') + '" x1="' + LEFT + '" y1="' + y + '" x2="' + RIGHT + '" y2="' + y + '"/><text class="axisText" x="' + (LEFT - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + escapeHtml(labels[step]) + '</text>';
  }).join('');
}
function sharesChart(total, list) {
  const count = list.length;
  const series = TILES.map(function (tile, index) { return pointsOf(total, list, index); });
  const xOf = function (index) { return count > 1 ? LEFT + (RIGHT - LEFT) * index / (count - 1) : (LEFT + RIGHT) / 2; };
  const yOf = function (share) { return BASE - 180 * Math.min(share, 100) / 100; };
  const lines = TILES.map(function (tile, index) { return '<polyline class="line ' + tile.cls + '" points="' + joinedPoints(series[index], count, function (point) { return yOf(point.share); }).map(function (pair) { const parts = pair.split(','); return round(LEFT + (RIGHT - LEFT) * Number(parts[0]) / 100) + ',' + parts[1]; }).join(' ') + '"/>'; }).join('');
  const hits = list.map(function (bucket, index) {
    const slot = count > 1 ? (RIGHT - LEFT) / (count - 1) : 200;
    const dots = TILES.map(function (tile, tileIndex) { const point = series[tileIndex][index]; return point.share === null ? '<circle class="dotEmpty" cx="' + round(xOf(index)) + '" cy="' + BASE + '" r="4"><title>' + escapeHtml(fill(texts.noDataPoint, { label: point.label })) + '</title></circle>' : '<circle class="dot ' + tile.cls + '" cx="' + round(xOf(index)) + '" cy="' + round(yOf(point.share)) + '" r="3">' + titleOf(texts[tile.legend], point) + '</circle>'; }).join('');
    const lineTexts = TILES.map(function (tile, tileIndex) { const point = series[tileIndex][index]; return texts[tile.legend] + ' ' + (point.share === null ? '—' : point.share + '% · ' + fill(texts.partOfWhole, point)); });
    const tipX = xOf(index) > (LEFT + RIGHT) / 2 ? xOf(index) - 282 : xOf(index) + 14;
    const tip = '<g class="tip"><rect x="' + round(tipX) + '" y="30" width="270" height="72" rx="8"/><text class="tipHead" x="' + round(tipX + 12) + '" y="48">' + escapeHtml(tipHeading(bucketLabel(bucket))) + '</text>'
      + lineTexts.map(function (line, lineIndex) { return '<text x="' + round(tipX + 12) + '" y="' + (66 + 16 * lineIndex) + '">' + escapeHtml(line) + '</text>'; }).join('') + '</g>';
    return '<g class="hit"><rect class="band" x="' + round(xOf(index) - slot / 2) + '" y="' + (TOP - 10) + '" width="' + round(slot) + '" height="' + (BASE - TOP + 10) + '"/>' + dots + tip + '</g>';
  }).join('');
  return '<svg viewBox="0 0 1240 240" width="100%" height="240" role="img" aria-label="' + escapeHtml(perUnit(texts.chartAriaShares)) + '">' + gridLines(['100%', '50%', '0%']) + xLabels(list, xOf) + lines + hits + '</svg>';
}
function numbersChart(total, list) {
  const count = Math.max(list.length, 1);
  const series = TILES.map(function (tile, index) { return pointsOf(total, list, index); });
  const questions = list.map(function (bucket) { return (total.buckets[bucket] || emptyBucket()).questions; });
  const maximum = niceMaximum(Math.max.apply(null, questions.concat(series.map(function (points) { return Math.max.apply(null, points.map(function (point) { return point.part; })); }))));
  const slot = (RIGHT - LEFT) / count;
  const centerOf = function (index) { return LEFT + slot * (index + 0.5); };
  const groupWidth = Math.min(slot * 0.72, 120);
  const gap = groupWidth * 0.03;
  const outlineWidth = groupWidth * 0.4;
  const barWidth = (groupWidth - outlineWidth - 3 * gap) / 3;
  const groupStartOf = function (index) { return centerOf(index) - groupWidth / 2; };
  const yOf = function (value) { return BASE - 180 * value / maximum; };
  const startOf = function (index, tileIndex) { return groupStartOf(index) + outlineWidth + gap + tileIndex * (barWidth + gap); };
  const outlines = list.map(function (bucket, index) { return '<rect class="outline" x="' + round(groupStartOf(index)) + '" y="' + round(yOf(questions[index])) + '" width="' + round(outlineWidth) + '" height="' + round(BASE - yOf(questions[index])) + '"><title>' + escapeHtml(texts.legendAsked + ': ' + questions[index]) + '</title></rect>'; }).join('');
  const bars = TILES.map(function (tile, tileIndex) {
    return series[tileIndex].map(function (point, index) { return '<rect class="bar ' + tile.cls + '" x="' + round(startOf(index, tileIndex)) + '" y="' + round(yOf(point.part)) + '" width="' + round(barWidth) + '" height="' + round(BASE - yOf(point.part)) + '">' + titleOf(texts[tile.legend], point) + '</rect>'; }).join('');
  }).join('');
  const labelOf = function (values, x, y, cls) { const top = Math.max.apply(null, values); return top > 0 ? '<text class="' + cls + '" x="' + round(x(values.indexOf(top))) + '" y="' + round(y(top) - 6) + '" text-anchor="middle">' + top + '</text>' : ''; };
  const labels = labelOf(questions, function (index) { return groupStartOf(index) + outlineWidth / 2; }, yOf, 'outlineLabel')
    + TILES.map(function (tile, tileIndex) { return labelOf(series[tileIndex].map(function (point) { return point.part; }), function (index) { return startOf(index, tileIndex) + barWidth / 2; }, yOf, 'valueLabel ' + tile.cls); }).join('');
  return '<svg viewBox="0 0 1240 240" width="100%" height="240" role="img" aria-label="' + escapeHtml(perUnit(texts.chartAriaNumbers)) + '">' + gridLines([maximum, maximum / 2, 0]) + xLabels(list, centerOf) + outlines + bars + labels + '</svg>';
}
function renderChart(total, list) {
  const isShares = state.mode === 'shares';
  element('chartTitle').textContent = perUnit(isShares ? texts.chartSharesTitle : texts.chartNumbersTitle);
  element('legend').innerHTML = TILES.map(function (tile) { return '<span><i class="' + (isShares ? 'swatchLine' : 'swatch') + ' ' + tile.cls + '"></i>' + escapeHtml(texts[tile.legend]) + '</span>'; }).join('')
    + (isShares ? '' : '<span><i class="swatch swatchOutline"></i>' + escapeHtml(texts.legendAsked) + '</span>');
  element('chart').innerHTML = isShares ? sharesChart(total, list) : numbersChart(total, list);
  element('chartHint').textContent = isShares ? texts.chartHintShares : texts.chartHintNumbers;
}`;
