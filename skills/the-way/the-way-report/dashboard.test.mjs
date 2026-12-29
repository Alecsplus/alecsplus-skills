// The page of the dashboard, its script run on a fake DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { writeDashboard } from './dashboard.mjs';
import { TEXTS } from './dashboard-texts.mjs';
import { DAY } from './report-for-tests.mjs';

// Runs the page script on a fake DOM: the buttons, the project field, the theme and the info boxes answer like in a browser.
function openPage(html, { isDark = false } = {}) {
  const ledgerText = /<script type="application\/json" id="ledger">(.*?)<\/script>/s.exec(html)[1];
  const script = [...html.matchAll(/<script>(.*?)<\/script>/gs)].pop()[1];
  const nodes = {};
  const makeNode = (attributes = {}) => ({ innerHTML: '', value: '', textContent: '', attributes, listeners: {}, className: '',
    addEventListener(name, handler) { this.listeners[name] = handler; }, getAttribute(name) { return this.attributes[name]; }, setAttribute() {},
    classList: { toggle() {}, remove() {} } });
  const choices = [...html.matchAll(/<button data-(mode|level|kind|unit|days|scheme)="([^"]+)"/g)].map((match) => makeNode({ [`data-${match[1]}`]: match[2] }));
  const documentListeners = {};
  const root = { attributes: {}, setAttribute(name, value) { this.attributes[name] = value; }, getAttribute(name) { return this.attributes[name]; } };
  const document = {
    documentElement: root,
    getElementById: (id) => (id === 'ledger' ? { textContent: ledgerText } : (nodes[id] ||= makeNode())),
    querySelectorAll: (selector) => choices.filter((button) => selector.includes(`[${Object.keys(button.attributes)[0]}]`)),
    addEventListener: (name, handler) => { documentListeners[name] = handler; },
  };
  const stored = {};
  const localStorage = { getItem: (key) => stored[key] ?? null, setItem: (key, value) => { stored[key] = value; } };
  const window = { matchMedia: () => ({ matches: isDark }) };
  vm.runInNewContext(script, { document, window, localStorage, Date, Math, JSON, Object, Array, Number, String });
  const clickOn = (name, value) => ({ target: { closest: () => ({ getAttribute: () => value }) } });
  return {
    nodes, root, stored,
    press: (name, value) => choices.find((button) => button.attributes[`data-${name}`] === value).listeners.click(),
    chooseProject: (folder) => nodes.projectMatches.listeners.click(clickOn('add', folder)),
    removeProject: (folder) => nodes.projectChips.listeners.click(clickOn('remove', folder)),
    typeProject: (query, key) => { nodes.projectSearch.value = query; nodes.projectSearch.listeners.input(); nodes.projectSearch.listeners.keydown({ key }); },
    clickAnywhere: () => documentListeners.click({ target: {} }),
  };
}

const titlesOf = (html) => [...html.matchAll(/<title>([^<]*)<\/title>/g)].map((match) => /: (\d+)(?: \S+ (\d+))?$/.exec(match[1]) || [match[1], '0', '0']);
const sumOf = (html) => titlesOf(html).reduce((sums, found) => [sums[0] + Number(found[1]), sums[1] + Number(found[2] || 0)], [0, 0]);
const shareOf = (part, whole) => (whole > 0 ? `${Math.round((100 * part) / whole)}%` : '—');
const KIND_LISTS = { result: ['SIMPLE', 'CERTEZZA'], work: ['LIGHT', 'UNICO'] };

// Every tile, chart and row of the page must agree with the others: the failures, one line each.
function incoherences(page, situation, { level, kind, mode }) {
  const failures = [];
  const expect = (isTrue, what) => isTrue || failures.push(`${situation}: ${what}`);
  const { nodes } = page;
  const tiles = nodes.tiles.innerHTML.split('<article class="card tile">').slice(1).map((tile) => {
    const [part, whole] = sumOf(/<svg.*<\/svg>/s.exec(tile)[0]);
    return { big: /<b>([^<]*)<\/b>/.exec(tile)[1], small: /<\/b><span>([^<]*)<\/span>/.exec(tile)[1], part, whole, html: tile };
  });
  expect(tiles.length === 3, `three tiles, found ${tiles.length}`);
  tiles.forEach((tile, index) => {
    const isShare = mode === 'shares';
    expect(tile.big === (isShare ? shareOf(tile.part, tile.whole) : String(tile.part)), `tile ${index}: big number ${tile.big}, its points say ${tile.part} of ${tile.whole}`);
    if (isShare) {
      const [, smallPart, smallWhole] = /^(\d+) .* (\d+)$/.exec(tile.small) || [];
      expect(Number(smallPart) === tile.part && Number(smallWhole) === tile.whole, `tile ${index}: the small text "${tile.small}" is not ${tile.part} of ${tile.whole}`);
    }
    expect(/class="info"/.test(tile.html), `tile ${index}: no info button`);
    expect(!isShare || (tile.html.match(/<polyline/g) || []).length === 1, `tile ${index}: the trend line is broken in pieces`);
    expect(titlesOf(tile.html).length === (tile.html.match(/class="band"/g) || []).length, `tile ${index}: a bucket without its title`);
  });
  const chart = nodes.chart.innerHTML;
  const chartSum = (selector) => sumOf([...chart.matchAll(selector)].map((match) => match[0]).join(''));
  expect(mode !== 'shares' || (chart.match(/<polyline/g) || []).length === 3, 'the chart has a line broken in pieces');
  ['c0', 'c1', 'c2'].forEach((cls, index) => {
    const found = chartSum(mode === 'shares' ? new RegExp(`<circle class="dot ${cls}".*?</circle>`, 'g') : new RegExp(`<rect class="bar ${cls}".*?</rect>`, 'g'));
    expect(found[0] === tiles[index].part, `chart ${cls}: sums ${found[0]}, the tile ${tiles[index].part}`);
    expect(mode === 'numbers' || found[1] <= tiles[index].whole, `chart ${cls}: the points count ${found[1]} of ${tiles[index].whole}`);
  });
  if (mode === 'numbers') {
    expect(chartSum(/<rect class="outline".*?<\/rect>/g)[0] === tiles[0].whole, 'the grey outline is not the grilling questions of the tile');
  }
  const habit = /<b>([^<]*)<\/b>, (\d+) \S+ (\d+);/.exec(nodes.habit.innerHTML);
  expect(habit && habit[1] === shareOf(Number(habit[2]), Number(habit[3])), `habit line ${habit && habit[0]}`);
  const rows = nodes.principles.innerHTML.split('<tr').slice(2).map((row) => ({
    names: [...row.matchAll(/<b class="name" data-level="([^"]*)">([^<]*)<\/b>/g)].map((match) => ({ level: match[1], name: match[2] })),
    cells: [...row.matchAll(/<td class="n[^"]*">(\d+)<\/td>/g)].map((match) => Number(match[1])),
    line: sumOf(row)[0],
    marks: (row.match(/class="globeMark"/g) || []).length,
  }));
  rows.forEach((row) => {
    expect(row.marks === row.names.filter((name) => name.level === 'global').length, `row ${row.names[0]?.name}: the globe is not on exactly the global names`);
    expect(row.names.length !== 1 || row.line === row.cells[0], `row ${row.names[0]?.name}: decided ${row.cells[0]}, its line sums ${row.line}`);
  });

  const pairItems = nodes.pairs.innerHTML.split('<li>').slice(1);
  pairItems.forEach((item) => {
    const names = [...item.matchAll(/<b class="name" data-level="([^"]*)">([^<]*)<\/b>/g)].map((match) => ({ level: match[1], name: match[2] }));
    expect(names.length === 2, `a pair with ${names.length} names`);
    expect(names.every((entry) => level === 'all' || entry.level === level), `a pair shows ${JSON.stringify(names)} under level ${level}`);
    expect(names.every((entry) => kind === 'all' || (entry.level !== 'none' && KIND_LISTS[kind].includes(entry.name))), `a pair shows ${JSON.stringify(names)} under list ${kind}`);
    expect((item.match(/class="globeMark"/g) || []).length === names.filter((entry) => entry.level === 'global').length, 'a pair without the globe on its global names');
  });
  return failures;
}

test('the dashboard agrees with itself under every filter', () => {
  const root = mkdtempSync(join(tmpdir(), 'dashboard-'));
  const daysAgo = (count) => new Date(Date.now() - count * DAY).toISOString().slice(0, 10);
  const grilling = { questions: 3, withRecommendation: 2, notDecided: 2, selfAnswered: 1, chosenRecommended: 1, chosenOther: 1 };
  const advice = { questions: 3, selfAnswered: 1, chosenRecommended: 1, chosenOther: 1 };
  const alphaDay = { answers: 10, withLine: 6, questionsAsked: 2,
    lineCites: { 'project/*': 4, 'project/result': 3, 'project/work': 2, 'global/*': 1, 'global/result': 1, '*/result': 3, '*/work': 2 },
    openCites: { '*/*': 1, 'project/*': 1, 'project/result': 1, '*/result': 1 }, closedCites: { '*/*': 1, 'project/*': 1, 'project/result': 1, '*/result': 1 }, grillingCites: { '*/*': advice, 'project/*': advice, 'project/result': advice, '*/result': advice },
    decided: { SIMPLE: 2, LIGHT: 1, CERTEZZA_globale: 1, FOO: 1 }, against: { LIGHT: 1 },
    ties: { SIMPLE: 1, LIGHT: 1 }, tiePairs: { 'LIGHT × SIMPLE': 1, 'FOO × SIMPLE': 1 }, grilling, skills: { 'alecsplus-skills:the-way-grilling': 1, grilling: 1 } };
  const savedBeforeCites = { ...alphaDay, lineCites: undefined, openCites: undefined, closedCites: undefined, grillingCites: undefined, grilling: { ...grilling, selfAnswered: undefined } };
  const betaDay = { answers: 4, withLine: 1, questionsAsked: 1, lineCites: { 'global/*': 1, 'global/work': 1, '*/work': 1 }, openCites: { '*/*': 1, 'global/*': 1, 'global/work': 1, '*/work': 1 }, closedCites: { '*/*': 1, 'global/*': 1, 'global/work': 1, '*/work': 1 },
    grillingCites: { '*/*': advice, 'global/*': advice, 'global/work': advice, '*/work': advice }, decided: { OWN: 3, UNICO_globale: 2 }, against: {},
    ties: { OWN: 1, UNICO_globale: 1 }, tiePairs: { 'OWN × UNICO_globale': 1 }, grilling: { ...grilling, questions: 2 }, skills: {} };
  const globalFile = { global: ['CERTEZZA', 'UNICO'], globalLists: { result: ['CERTEZZA'], work: ['UNICO'] } };
  const ledger = {
    projects: {
      '-work-alpha': { name: 'alpha', days: { [daysAgo(0)]: alphaDay, [daysAgo(3)]: alphaDay, [daysAgo(12)]: alphaDay, [daysAgo(45)]: savedBeforeCites } },
      '-work-beta': { name: 'beta', days: { [daysAgo(1)]: betaDay, [daysAgo(20)]: betaDay } },
    },
    files: { '-work-alpha': { project: ['SIMPLE', 'LIGHT'], projectLists: { result: ['SIMPLE'], work: ['LIGHT'] }, ...globalFile }, '*': { project: [], ...globalFile } },
    updatedAt: '2026-11-13T10:00:00.000Z',
  };
  const filePath = join(root, 'dashboard.html');
  writeDashboard({ ledger, ledgerPath: join(root, 'days.json'), filePath });
  const html = readFileSync(filePath, 'utf8');
  const situations = [];
  ['shares', 'numbers'].forEach((mode) => ['all', 'project', 'global'].forEach((level) => ['all', 'result', 'work'].forEach((kind) => ['7', '30', 'all'].forEach((days) => {
    situations.push([`${mode} ${level} ${kind} ${days}`, { level, kind, mode }, (page) => { page.press('mode', mode); page.press('level', level); page.press('kind', kind); page.press('days', days); }]);
  }))));
  ['day', 'week', 'month'].forEach((unit) => situations.push([`unit ${unit}`, { level: 'all', kind: 'all', mode: 'shares' }, (page) => { page.press('unit', unit); page.press('days', 'all'); }]));
  ['-work-alpha', '-work-beta'].forEach((folder) => situations.push([`only ${folder}`, { level: 'all', kind: 'all', mode: 'shares' }, (page) => { page.chooseProject(folder); page.press('days', 'all'); }]));
  assert.deepEqual(situations.flatMap(([situation, filters, steps]) => { const page = openPage(html); steps(page); return incoherences(page, situation, filters); }), []);
  const page = openPage(html);
  page.press('days', 'all');
  const tileSums = () => page.nodes.tiles.innerHTML.split('<article class="card tile">').slice(1).map((tile) => sumOf(/<svg.*<\/svg>/s.exec(tile)[0]));
  assert.deepEqual(tileSums()[0], [10, 25], 'closed 10 of 25 questions that named the principles: 3 days of alpha and 2 of beta, the old day left out');
  assert.ok(page.nodes.tiles.innerHTML.includes(TEXTS.countedSince.replace(' {date}', '')), 'the old day without the counts says from when, in the open question tile');
  const habitOf = () => /<b>([^<]*)<\/b>, (\d+) \S+ (\d+);/.exec(page.nodes.habit.innerHTML).slice(1).join(' ');
  assert.equal(habitOf(), `${shareOf(26, 48)} 26 48`, 'the habit counts every answer of every day');
  const wayBefore = page.nodes.wayTiles.innerHTML;
  const habitBefore = habitOf();
  page.press('level', 'global');
  page.press('kind', 'work');
  assert.equal(page.nodes.wayTiles.innerHTML, wayBefore, 'the plugin tiles do not follow Principles and List');
  assert.equal(habitOf(), habitBefore, 'the habit line does not follow Principles and List');
  assert.ok(page.nodes.tiles.innerHTML.includes(TEXTS.countedSince.replace(' {date}', '')), 'under a filter the old day is not counted and the tile says since when');
  page.press('level', 'all');
  page.press('kind', 'all');
  const before = ['habit', 'principles', 'pairs', 'unknown', 'wayTiles'].map((id) => page.nodes[id].innerHTML);
  const quantities = [page.nodes.tiles.innerHTML, page.nodes.chart.innerHTML];
  page.press('mode', 'numbers');
  assert.deepEqual(['habit', 'principles', 'pairs', 'unknown', 'wayTiles'].map((id) => page.nodes[id].innerHTML), before, 'Shares and Numbers re-render the tiles and the chart only');
  assert.ok(page.nodes.tiles.innerHTML !== quantities[0] && page.nodes.chart.innerHTML !== quantities[1], 'the tiles and the chart change with the mode');
  assert.ok(page.nodes.chart.innerHTML.includes('class="outline"') && !page.nodes.chart.innerHTML.includes('class="line '), 'Numbers draw bars inside the grey outline, no lines');
  assert.ok(page.nodes.chartTitle.textContent === TEXTS.chartNumbersTitle.replace('{unit}', 'week'));
  const everythingBelow = () => ['habit', 'principles', 'pairs', 'unknown', 'wayTiles', 'tiles', 'chart'].map((id) => page.nodes[id].innerHTML);
  const allProjects = everythingBelow();
  assert.ok(page.nodes.projectChips.innerHTML.includes(TEXTS.allProjectsChip.replace('{n}', '2')) && page.nodes.projectAll.textContent === TEXTS.allProjectsButton.replace('{n}', '2'));
  page.typeProject('bet', 'Enter');
  assert.ok(page.nodes.projectChips.innerHTML.includes('data-remove="-work-beta"') && !page.nodes.projectChips.innerHTML.includes('alpha'), 'Enter adds the first match, and with all selected it replaces them');
  assert.deepEqual(everythingBelow().map((part, index) => part !== allProjects[index]), everythingBelow().map(() => true), 'one project changes everything under the filters');
  page.chooseProject('-work-alpha');
  assert.ok(page.nodes.principles.innerHTML.includes('class="faint">alpha') || page.nodes.principles.innerHTML.includes('>alpha<'), 'with two projects the rows say the project');
  page.removeProject('-work-alpha');
  page.removeProject('-work-beta');
  assert.deepEqual(everythingBelow(), allProjects, 'with no project left the page goes back to all');
  const unitWords = (unit) => { page.press('unit', unit); return page.nodes.chartTitle.textContent; };
  assert.ok(unitWords('day').includes('per day,') && unitWords('month').includes('per month,'));
  page.press('scheme', 'dark');
  assert.equal(page.root.getAttribute('data-theme'), 'dark');
  assert.equal(page.stored['the-way-theme'], 'dark', 'the choice is remembered');
  page.press('scheme', 'light');
  assert.equal(page.root.getAttribute('data-theme'), 'light');
  assert.equal(openPage(html, { isDark: true }).root.getAttribute('data-theme'), 'dark', 'without a choice the theme follows the system');
  page.clickAnywhere();
});
