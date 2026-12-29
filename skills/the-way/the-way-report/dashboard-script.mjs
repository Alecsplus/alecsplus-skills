// The script of the dashboard page: start, filters, controls and tables, with the counts and the charts pasted in.
import { CHARTS_SCRIPT } from './dashboard-script-charts.mjs';
import { COUNTS_SCRIPT } from './dashboard-script-counts.mjs';

// The one markup of the "i" button and its box; the page and the script both use this function.
export function infoMarkup(texts, key, side, labelKey) {
  const escape = function (text) { return String(text).replace(/[&<>"]/g, function (character) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]; }); };
  return '<span class="infoWrap ' + side + '"><button type="button" class="info" aria-label="' + escape(texts[labelKey || 'infoLabel']) + '">i</button><span class="infoText" role="tooltip">' + escape(texts[key]) + '</span></span>';
}

export const CLIENT_SCRIPT = String.raw`
(function () {
const ledger = JSON.parse(document.getElementById('ledger').textContent);
const texts = ledger.texts;
const infoMarkup = ${infoMarkup};
const NOT_IN_A_FILE = 'not in a file';
const DAY = 86400000;
const LEFT = 60, RIGHT = 1180, TOP = 20, BASE = 200;
const VISIBLE_ROWS = 8, FEW_DECISIONS = 5, PAIR_LIMIT = 12;
const POCOCK_GRILLING = ['mattpocock-skills:grilling', 'grilling'];
const TILES = [
  { cls: 'c0', title: 'tileClosedTitle', info: 'infoTileClosed', shares: 'shareOfClosed', numbers: 'numbersClosed', legend: 'legendClosed' },
  { cls: 'c1', title: 'tileTakenTitle', info: 'infoTileTaken', shares: 'shareOfTaken', numbers: 'numbersTaken', legend: 'legendTaken' },
  { cls: 'c2', title: 'tileOpenTitle', info: 'infoTileOpen', shares: 'shareOfOpen', numbers: 'numbersOpen', legend: 'legendOpen' }
];
const WAY_TILES = [
  { label: 'wayGrilling', skills: ['alecsplus-skills:the-way-grilling'], dashed: false },
  { label: 'waySelfAnswer', skills: ['alecsplus-skills:the-way-self-answer'], dashed: false },
  { label: 'wayNew', skills: ['alecsplus-skills:the-way-new'], dashed: false },
  { label: 'wayGlobalNew', skills: ['alecsplus-skills:the-way-global-new'], dashed: false },
  { label: 'wayPocock', skills: POCOCK_GRILLING, dashed: true }
];
const state = { mode: 'shares', level: 'all', kind: 'all', unit: 'week', preset: '30', from: '', to: '', chosen: null, showAll: false, scheme: 'light' };
let current = null;
const element = function (id) { return document.getElementById(id); };
const isoDay = function (time) { return new Date(time).toISOString().slice(0, 10); };
const escapeHtml = function (text) { return String(text).replace(/[&<>"]/g, function (character) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]; }); };
const fill = function (template, values) { return template.replace(/\{(\w+)\}/g, function (placeholder, key) { return String(values[key]); }); };
const fillHtml = function (template, values) { return escapeHtml(template).replace(/\{(\w+)\}/g, function (placeholder, key) { return values[key]; }); };
const increase = function (counts, key, amount) { counts[key] = (counts[key] || 0) + amount; };
const round = function (number) { return Math.round(number * 10) / 10; };
const globalMark = function () {
  const title = escapeHtml(texts.globalMarkTitle);
  return '<span class="globeMark" role="img" aria-label="' + title + '" title="' + title + '"><svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5.5"/><ellipse cx="7" cy="7" rx="2.3" ry="5.5"/><line x1="1.5" y1="7" x2="12.5" y2="7"/></svg></span>';
};
const percent = function (part, whole) { return whole > 0 ? Math.round(100 * part / whole) : null; };
const shareText = function (part, whole) { return whole > 0 ? percent(part, whole) + '%' : '—'; };
function dayLabel(day) { return Number(day.slice(8, 10)) + ' ' + texts.monthNames.split(' ')[Number(day.slice(5, 7)) - 1] + ' ' + day.slice(0, 4); }
function bucketStart(day) {
  const date = new Date(day + 'T00:00:00Z');
  const weekDay = isoDay(date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY);
  return state.unit === 'day' ? day : (state.unit === 'month' ? day.slice(0, 7) + '-01' : weekDay);
}
function bucketLabel(key) {
  const monthName = texts.monthNames.split(' ')[Number(key.slice(5, 7)) - 1];
  return state.unit === 'month' ? monthName + ' ' + key.slice(0, 4) : Number(key.slice(8, 10)) + ' ' + monthName;
}
function unitWord() { return texts[{ day: 'unitDay', week: 'unitWeek', month: 'unitMonth' }[state.unit]].toLowerCase(); }
function perUnit(template) { return fill(template, { unit: unitWord() }); }
${COUNTS_SCRIPT}
${CHARTS_SCRIPT}
function subtitle() {
  const chosen = selectedFolders();
  const who = chosen.length === 1 ? fill(texts.subtitleProject, { name: ledger.projects[chosen[0]].name }) : fill(texts.subtitleProjects, { n: chosen.length });
  const when = state.preset === 'all' ? texts.subtitleAllDays : (state.preset ? fill(texts.subtitleDays, { n: state.preset }) : fill(texts.subtitleRange, { from: dayLabel(state.from), to: dayLabel(state.to) }));
  return who + ', ' + when + (state.mode === 'numbers' ? ' · ' + texts.subtitleNumbers : '');
}
function renderQuantities() {
  element('subtitle').textContent = subtitle();
  renderTiles(current.total, current.list);
  renderChart(current.total, current.list);
}
function nameHtml(name, level) { return (level === 'global' ? globalMark() : '') + '<b class="name" data-level="' + escapeHtml(level) + '">' + escapeHtml(name) + '</b>'; }
function rowSpark(row, list) {
  const values = list.map(function (bucket) { return row.perBucket[bucket] || 0; });
  const maximum = Math.max.apply(null, values.concat([1]));
  const count = Math.max(list.length, 1);
  const bands = list.map(function (bucket, index) { return '<rect class="band" x="' + round(100 / count * index) + '" y="0" width="' + round(100 / count) + '" height="20"><title>' + escapeHtml(bucketLabel(bucket) + ': ' + values[index]) + '</title></rect>'; }).join('');
  const points = values.map(function (value, index) { return round(xPercent(index, count)) + ',' + round(18 - 16 * value / maximum); });
  return '<svg viewBox="0 0 100 20" preserveAspectRatio="none" width="110" height="20" aria-hidden="true"><polyline class="rowSpark" points="' + (points.length === 1 ? points[0] + ' ' + points[0] : points.join(' ')) + '"/>' + bands + '</svg>';
}
function renderPrinciples(total, list) {
  const rows = Object.keys(total.rows).map(function (id) { return total.rows[id]; });
  const isUsed = function (row) { return row.decided + row.ties + row.against > 0; };
  const used = rows.filter(isUsed).sort(function (left, right) { return (right.decided - left.decided) || (right.ties - left.ties) || left.name.localeCompare(right.name); });
  const silent = rows.filter(function (row) { return !isUsed(row); }).sort(function (left, right) { return left.name.localeCompare(right.name); });
  const showsProject = selectedFolders().length > 1;
  const isExtra = function (row, index) { return index >= VISIBLE_ROWS && row.decided < FEW_DECISIONS; };
  const extraCount = used.filter(isExtra).length;
  const body = used.map(function (row, index) {
    const project = showsProject && row.level === 'project' ? ' <span class="faint">' + escapeHtml(row.project) + '</span>' : '';
    return '<tr class="' + (isExtra(row, index) ? 'extra' : '') + '"><td><span class="nameCell">' + nameHtml(row.name, row.level) + project + '</span></td><td class="n">' + row.decided + '</td><td class="n' + (row.ties > row.decided ? ' hot' : '') + '">' + row.ties + '</td><td class="n' + (row.against > 0 ? ' hot' : '') + '">' + row.against + '</td><td>' + rowSpark(row, list) + '</td></tr>';
  }).join('');
  const silentRow = silent.length ? '<tr><td><span class="muted">' + silent.map(function (row) { return '<span class="nameCell">' + nameHtml(row.name, row.level) + '</span>'; }).join(', ') + ' <span class="faint">' + escapeHtml(texts.silentRow) + '</span></span></td><td class="n zero">0</td><td class="n zero">0</td><td class="n zero">0</td><td></td></tr>' : '';
  const more = extraCount ? '<div class="faint">' + escapeHtml(state.showAll ? texts.allRowsShown : fill(texts.moreRows, { n: extraCount, limit: FEW_DECISIONS })) + ' <button type="button" class="link" data-toggle-rows="1">' + escapeHtml(state.showAll ? texts.showFewer : texts.showAll) + '</button></div>' : '';
  element('principles').innerHTML = '<table class="' + (state.showAll ? '' : 'collapsed') + '"><thead><tr><th>' + escapeHtml(texts.colPrinciple) + '</th><th class="n">' + escapeHtml(texts.colDecided) + '</th><th class="n">' + escapeHtml(texts.colNotEnough) + '</th><th class="n">' + escapeHtml(texts.colAgainst) + '</th><th>' + escapeHtml(perUnit(texts.colTrend)) + '</th></tr></thead><tbody>' + body + silentRow + '</tbody></table>' + more;
}
function renderPairs(total) {
  const showsProject = selectedFolders().length > 1;
  const entries = Object.keys(total.pairs).map(function (id) { return total.pairs[id]; }).sort(function (left, right) { return right.count - left.count; }).slice(0, PAIR_LIMIT);
  element('pairs').innerHTML = entries.length ? '<ul class="pairs">' + entries.map(function (entry) {
    const folders = Object.keys(entry.folders).length;
    const suffix = entry.scope === 'none' ? texts.noLevel + (folders > 1 ? ', ' + fill(texts.inProjects, { n: folders }) : '') : (entry.scope === 'global' || !showsProject ? '' : entry.project);
    return '<li><span>' + entry.found.map(function (found) { return '<span class="nameCell">' + nameHtml(found.base, found.level) + '</span>'; }).join(' × ') + (suffix ? ' <span class="faint">· ' + escapeHtml(suffix) + '</span>' : '') + '</span><b class="' + (entry.count >= 2 ? 'hot' : '') + '">' + entry.count + '</b></li>';
  }).join('') + '</ul>' : '<div class="faint">' + escapeHtml(texts.pairsEmpty) + '</div>';
}
function renderUnknown(total) {
  const names = Object.keys(total.unknown).sort(function (left, right) { return (total.unknown[right] - total.unknown[left]) || left.localeCompare(right); });
  element('unknown').innerHTML = names.length ? '<div class="chips2">' + names.map(function (name) { return '<span>' + escapeHtml(name) + ' · ' + total.unknown[name] + '</span>'; }).join('') + '</div>' : '<div class="faint">' + escapeHtml(texts.unknownEmpty) + '</div>';
}
function renderWay(total, list) {
  element('wayTiles').innerHTML = WAY_TILES.map(function (tile) {
    const values = list.map(function (bucket) { const runs = (total.buckets[bucket] || emptyBucket()).skills; return tile.skills.reduce(function (sum, skill) { return sum + (runs[skill] || 0); }, 0); });
    const maximum = Math.max.apply(null, values.concat([1]));
    const count = Math.max(list.length, 1);
    const points = values.map(function (value, index) { return round(xPercent(index, count)) + ',' + round(18 - 16 * value / maximum); });
    const bands = list.map(function (bucket, index) { return '<rect class="band" x="' + round(100 / count * index) + '" y="0" width="' + round(100 / count) + '" height="20"><title>' + escapeHtml(bucketLabel(bucket) + ': ' + values[index]) + '</title></rect>'; }).join('');
    return '<div class="wayTile' + (tile.dashed ? ' dashed' : '') + '"><span class="name">' + escapeHtml(texts[tile.label]) + '</span><div class="row"><span class="count">' + values.reduce(function (sum, value) { return sum + value; }, 0) + '</span>'
      + '<svg viewBox="0 0 100 20" preserveAspectRatio="none" width="70" height="20" aria-hidden="true"><polyline class="spark' + (tile.dashed ? ' dashed' : '') + '" points="' + (points.length === 1 ? points[0] + ' ' + points[0] : points.join(' ')) + '"/>' + bands + '</svg></div></div>';
  }).join('');
}
function answersIn(folder) {
  const days = ledger.projects[folder].days;
  return Object.keys(days).reduce(function (sum, day) { return sum + (day >= state.from && day <= state.to ? days[day].answers : 0); }, 0);
}
function matchingProjects() {
  const query = element('projectSearch').value.trim().toLowerCase();
  const chosen = selectedFolders();
  const isAll = isAllSelected();
  return { query: query, folders: allFolders().filter(function (folder) { return (isAll || chosen.indexOf(folder) < 0) && ledger.projects[folder].name.toLowerCase().indexOf(query) >= 0; })
    .sort(function (left, right) { return (answersIn(right) - answersIn(left)) || ledger.projects[left].name.localeCompare(ledger.projects[right].name); }) };
}
function renderProjects() {
  const folders = allFolders();
  element('projectChips').innerHTML = isAllSelected()
    ? '<span class="chip">' + escapeHtml(fill(texts.allProjectsChip, { n: folders.length })) + '</span>'
    : selectedFolders().map(function (folder) {
      const label = escapeHtml(fill(texts.removeProject, { name: ledger.projects[folder].name }));
      return '<span class="chip">' + escapeHtml(ledger.projects[folder].name) + '<button type="button" data-remove="' + escapeHtml(folder) + '" aria-label="' + label + '">×</button></span>';
    }).join('');
  element('projectAll').textContent = fill(texts.allProjectsButton, { n: folders.length });
  const found = matchingProjects();
  element('projectMatches').innerHTML = found.folders.map(function (folder) {
    return '<button type="button" data-add="' + escapeHtml(folder) + '"><span>' + escapeHtml(ledger.projects[folder].name) + '</span><span class="count">' + escapeHtml(fill(texts.answersCount, { n: answersIn(folder) })) + '</span></button>';
  }).join('') + (found.folders.length || !found.query ? '' : '<div class="empty">' + escapeHtml(texts.noProjectMatches) + '</div>');
}
function addProject(folder) {
  state.chosen = isAllSelected() ? {} : state.chosen;
  state.chosen[folder] = true;
  element('projectSearch').value = '';
  render();
}
function removeProject(folder) {
  delete state.chosen[folder];
  state.chosen = Object.keys(state.chosen).length ? state.chosen : null;
  render();
}
function syncControls() {
  const sync = function (name, value) {
    Array.prototype.forEach.call(document.querySelectorAll('button[data-' + name + ']'), function (button) { button.classList.toggle('on', button.getAttribute('data-' + name) === value); });
  };
  sync('mode', state.mode); sync('level', state.level); sync('kind', state.kind); sync('unit', state.unit); sync('days', state.preset); sync('scheme', state.scheme);
}
function render() {
  const total = aggregate();
  const list = bucketsBetween();
  current = { total: total, list: list };
  syncControls();
  renderQuantities();
  renderHabit(total, list);
  renderPrinciples(total, list);
  renderPairs(total);
  renderUnknown(total);
  renderWay(total, list);
  renderProjects();
}
function allDays() {
  const days = [];
  allFolders().forEach(function (folder) { Object.keys(ledger.projects[folder].days).forEach(function (day) { days.push(day); }); });
  return days.sort();
}
function setPreset(preset) {
  const today = isoDay(Date.now());
  state.preset = preset; state.to = today;
  state.from = preset === 'all' ? (allDays()[0] || today) : isoDay(Date.now() - (Number(preset) - 1) * DAY);
  element('from').value = state.from; element('to').value = state.to;
}
function applyScheme(scheme, isRemembered) {
  state.scheme = scheme;
  document.documentElement.setAttribute('data-theme', scheme);
  try { if (isRemembered) { localStorage.setItem('the-way-theme', scheme); } } catch (error) { state.scheme = scheme; }
}
function startingScheme() {
  let scheme = '';
  try { scheme = localStorage.getItem('the-way-theme') || ''; } catch (error) { scheme = ''; }
  let prefersDark = false;
  try { prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (error) { prefersDark = false; }
  return scheme === 'light' || scheme === 'dark' ? scheme : (prefersDark ? 'dark' : 'light');
}
const bind = function (name, onPress) {
  Array.prototype.forEach.call(document.querySelectorAll('button[data-' + name + ']'), function (button) { button.addEventListener('click', function () { onPress(button.getAttribute('data-' + name)); }); });
};
bind('mode', function (value) { state.mode = value; syncControls(); renderQuantities(); });
bind('scheme', function (value) { applyScheme(value, true); syncControls(); });
bind('level', function (value) { state.level = value; render(); });
bind('kind', function (value) { state.kind = value; render(); });
bind('unit', function (value) { state.unit = value; render(); });
bind('days', function (value) { setPreset(value); render(); });
['from', 'to'].forEach(function (id) { element(id).addEventListener('change', function () { state[id] = element(id).value; state.preset = ''; render(); }); });
element('projectSearch').addEventListener('input', renderProjects);
element('projectSearch').addEventListener('keydown', function (event) {
  const found = matchingProjects().folders;
  if (event.key === 'Enter' && found.length) { addProject(found[0]); }
  if (event.key === 'Escape') { element('projectSearch').value = ''; renderProjects(); }
});
element('projectAll').addEventListener('click', function () { state.chosen = null; render(); });
element('projectMatches').addEventListener('click', function (event) { const found = event.target.closest('[data-add]'); if (found) { addProject(found.getAttribute('data-add')); } });
element('projectChips').addEventListener('click', function (event) { const found = event.target.closest('[data-remove]'); if (found) { removeProject(found.getAttribute('data-remove')); } });
element('principles').addEventListener('click', function (event) { if (event.target.closest('[data-toggle-rows]')) { state.showAll = !state.showAll; renderPrinciples(current.total, current.list); } });
document.addEventListener('click', function (event) {
  const button = event.target.closest ? event.target.closest('.info') : null;
  Array.prototype.forEach.call(document.querySelectorAll('.infoWrap.open'), function (wrap) { if (!button || wrap !== button.parentNode) { wrap.classList.remove('open'); } });
  if (button) { button.parentNode.classList.toggle('open'); }
});
const updatedDay = /^\d{4}-\d\d-\d\d/.test(ledger.meta.updatedAt) ? dayLabel(ledger.meta.updatedAt.slice(0, 10)) : ledger.meta.updatedAt;
const dayCount = allDays().filter(function (day, index, days) { return day !== days[index - 1]; }).length;
element('updated').textContent = fill(texts.updated, { date: updatedDay });
element('footer').textContent = fill(texts.footer, { path: ledger.meta.path, updatedAt: updatedDay, projects: allFolders().length, days: dayCount });
element('legendGlobal').innerHTML = escapeHtml(texts.legendGlobal).replace('{mark}', globalMark());
applyScheme(startingScheme(), false);
setPreset('30');
render();
})();
`;
