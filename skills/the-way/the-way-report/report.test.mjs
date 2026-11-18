import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { TEXTS, writeDashboard } from './dashboard.mjs';

const reportPath = fileURLToPath(new URL('./report.mjs', import.meta.url));
const DAY = 24 * 60 * 60 * 1000;

const assistant = (text, timestamp, stopReason = 'end_turn') => ({ type: 'assistant', timestamp, cwd: '/work/demo', message: { stop_reason: stopReason, content: [{ type: 'text', text }] } });
const person = (text, timestamp) => ({ type: 'user', timestamp, cwd: '/work/demo', message: { content: text } });

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'report-'));
  const projectsDirectory = join(root, 'projects');
  const cwd = join(root, 'demo');
  const folder = join(projectsDirectory, cwd.replace(/[^A-Za-z0-9_]/g, '-'));
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(root, 'way.md'), '# Principles\n\n## Result\n\n**SIMPLE** — a\n\n**ONE_PLACE** — b\n\n## Work\n\n**LIGHT** — c\n\n**SIMPLE** — a\n');
  writeFileSync(join(root, 'global.md'), '## Result\n\n**CERTEZZA** — d\n\n## Work\n');
  return { root, projectsDirectory, cwd, transcript: join(folder, 'a.jsonl') };
}

function run(fixture, extraArguments = []) {
  return execFileSync('node', [reportPath, '--way', join(fixture.root, 'way.md'), '--global', join(fixture.root, 'global.md'),
    '--tie', 'the principles do not decide', '--data-dir', join(fixture.root, 'data'), '--projects-dir', fixture.projectsDirectory,
    '--cwd', fixture.cwd, '--no-open', ...extraArguments], { encoding: 'utf8' });
}

test('counts per day, keeps old days, writes the dashboard and the summary', () => {
  const fixture = setup();
  const now = Date.now();
  const at = (seconds) => new Date(now - 60000 + seconds * 1000).toISOString();
  const oldTime = new Date(now - 100 * DAY).toISOString();
  const oldEntry = assistant('Principi: LIGHT → ok.', oldTime);
  const todayEntries = [
    assistant('Principi: CERTEZZA_globale → x; 🔻 ONE_PLACE → y; SIMPLE → z\n\nDone.', at(1)),
    person('ok', at(2)),
    assistant('Fatto. Vuoi A o B?', at(3)),
    assistant('❓ *Q1 – Which one?*\nA) one\n**B) two**', at(4)),
    person('q1 b', at(5)),
    assistant('❓ *Q2 – Another?*\nA) one\nB) two\nthe principles do not decide between A and B', at(6)),
    person('a', at(7)),
    { type: 'assistant', timestamp: at(8), cwd: '/work/demo', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'Skill', input: { skill: 'alecsplus-skills:the-way-grilling' } }] } },
    assistant('The principles do not decide between SIMPLE and LIGHT.', at(9)),
  ];
  const write = (entries) => writeFileSync(fixture.transcript, `${entries.map((entry) => JSON.stringify(entry)).join('\n')}\n`);
  write([oldEntry, ...todayEntries]);
  const output = run(fixture);
  const ledgerPath = join(fixture.root, 'data', 'days.json');
  const ledger = JSON.parse(readFileSync(ledgerPath, 'utf8'));
  const [folder] = Object.keys(ledger.projects);
  const days = ledger.projects[folder].days;
  const today = days[new Date(now - 60000 + 1000).toISOString().slice(0, 10)];
  assert.equal(Object.keys(days).length, 2);
  assert.equal(today.answers, 5);
  assert.equal(today.withLine, 1);
  assert.deepEqual(today.lineCites, { '*/*': 1, 'global/*': 1, 'global/result': 1, '*/result': 1, 'project/*': 1, 'project/result': 1, 'project/work': 1, '*/work': 1 });
  assert.deepEqual(days[oldTime.slice(0, 10)].lineCites, { '*/*': 1, 'project/*': 1, 'project/work': 1, '*/work': 1 });
  assert.deepEqual(today.decided, { CERTEZZA_globale: 1, SIMPLE: 1 });
  assert.deepEqual(today.against, { ONE_PLACE: 1 });
  assert.equal(today.questionsAsked, 3); // the one ending with "?" and the two that say the principles do not decide
  assert.equal(today.grilling.questions, 2);
  assert.equal(today.grilling.chosenRecommended, 1);
  assert.equal(today.grilling.chosenOther, 1);
  assert.equal(today.grilling.notDecided, 1);
  assert.deepEqual(today.skills, { 'alecsplus-skills:the-way-grilling': 1 });
  assert.deepEqual(today.tiePairs, { 'LIGHT × SIMPLE': 1 });
  assert.equal(today.together, undefined);
  assert.deepEqual(ledger.files[folder], {
    project: ['SIMPLE', 'ONE_PLACE', 'LIGHT'], global: ['CERTEZZA'],
    projectLists: { result: ['SIMPLE', 'ONE_PLACE'], work: ['LIGHT', 'SIMPLE'] },
    globalLists: { result: ['CERTEZZA'], work: [] },
  });
  assert.deepEqual(ledger.files['*'].globalLists, { result: ['CERTEZZA'], work: [] });
  assert.match(output, /Answers: 5/);
  assert.match(output, /Decided alone: 0 of 1 questions that named the principles \(0%\)/);
  assert.match(output, /Advice taken: 1 of 2 grilling advices \(50%\)/);
  assert.match(output, /Left open: 1 of 3 questions to you \(33%\)/);
  assert.match(output, /CERTEZZA 1 \(global, #1\)/);
  assert.match(output, /The way in use: grilling with the principles 1, without 0, self-answer 0, the-way-new runs 0/);
  assert.match(output, /Dashboard:/);

  write(todayEntries);
  run(fixture);
  const second = JSON.parse(readFileSync(ledgerPath, 'utf8'));
  assert.equal(Object.keys(second.projects[folder].days).length, 2);
  const page = readFileSync(join(fixture.root, 'data', 'dashboard.html'), 'utf8');
  assert.ok(page.includes('id="ledger"') && page.includes('CERTEZZA') && page.includes('SIMPLE'));
  assert.ok(!page.includes('http'));
  const printed = JSON.parse(execFileSync('node', [reportPath, '--print-texts'], { encoding: 'utf8' }));
  const infoKeys = ['infoWhat', 'infoWhen', 'infoTileClosed', 'infoTileTaken', 'infoTileOpen', 'infoHabit', 'infoChart', 'infoTable', 'infoPairs', 'infoUnknown', 'infoWayInUse'];
  assert.ok(infoKeys.every((key) => typeof printed[key] === 'string' && printed[key].length > 0 && page.includes(`"${key}":`)));
  assert.equal(page.split('<script')[0].match(/<button type="button" class="info"/g).length, 7, 'one info button for each fixed heading');
  assert.ok(['day', 'week', 'month'].every((unit) => page.includes(`data-unit="${unit}"`)));
  assert.ok(['all', 'result', 'work'].every((kind) => page.includes(`data-kind="${kind}"`)));
  assert.ok(['light', 'dark'].every((scheme) => page.includes(`data-scheme="${scheme}"`)) && ['shares', 'numbers'].every((mode) => page.includes(`data-mode="${mode}"`)));
  assert.ok(page.includes('id="projectSearch"') && page.includes('id="projectAll"') && !page.includes('<select'));
});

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

test('--print-texts prints the texts as JSON with title and version', () => {
  const texts = JSON.parse(execFileSync('node', [reportPath, '--print-texts'], { encoding: 'utf8' }));
  assert.equal(texts.title, 'How much the principles weigh');
  assert.ok(texts._version);
});

test('--texts translates the dashboard when the version matches, stays english when it does not', () => {
  const fixture = setup();
  const current = JSON.parse(execFileSync('node', [reportPath, '--print-texts'], { encoding: 'utf8' }));
  const textsPath = join(fixture.root, 'texts.json');
  const pagePath = join(fixture.root, 'data', 'dashboard.html');
  writeFileSync(fixture.transcript, `${JSON.stringify(assistant('Principi: SIMPLE → z', new Date().toISOString()))}\n`);
  writeFileSync(textsPath, JSON.stringify({ _version: current._version, title: 'Prova' }));
  const translated = run(fixture, ['--texts', textsPath]);
  assert.match(translated, new RegExp(`Texts: ${textsPath}`));
  assert.ok(readFileSync(pagePath, 'utf8').includes('<h1>Prova</h1>'));
  assert.ok(readFileSync(pagePath, 'utf8').includes('"searchProjects":"add a project…"'));
  writeFileSync(textsPath, JSON.stringify({ _version: 'old', title: 'Prova' }));
  const stale = run(fixture, ['--texts', textsPath]);
  assert.match(stale, /is from old, current .*: translate again/);
  assert.ok(readFileSync(pagePath, 'utf8').includes('<h1>How much the principles weigh</h1>'));
  assert.match(run(fixture), /Texts: english/);
});

test('nothing to measure without any principles file', () => {
  const fixture = setup();
  assert.throws(() => execFileSync('node', [reportPath, '--way', 'none', '--global', 'none', '--no-open', '--data-dir', join(fixture.root, 'data'), '--projects-dir', fixture.projectsDirectory], { encoding: 'utf8', stdio: 'pipe' }), /status 1|Command failed/);
});

test('counts the open answers and the grilling questions by the principles they name; Everything is the union of the levels', () => {
  const fixture = setup();
  const now = Date.now();
  const at = (seconds) => new Date(now - 60000 + seconds * 1000).toISOString();
  const entries = [
    assistant('The principles do not decide: SIMPLE toward A, CERTEZZA_globale toward B.', at(1)),
    assistant('Nothing named.\nThe principles do not decide.', at(2)),
    assistant('Ask it so: start with the words "the principles do not decide:" and name the two principles.', at(3)),
    assistant('❓ *Q1 – Which one?*\n**A) one**\nB) two\n*SIMPLE ●●●  CERTEZZA_globale ●●○*', at(4)),
    person('q1 a', at(5)),
    assistant('❓ *Q2 – Another?*\n**A) one**\nB) two\n*NOTINANYFILE_globale ●●●*', at(6)),
    person('q2 b', at(7)),
    assistant('❓ *Q3 – Third?*\n**A) one**\nB) two\n*SIMPLE ●●●*\nRisposta già dentro: A', at(8)),
    person('q3 a', at(9)),
    assistant('Principi: ❔ SIMPLE → the filter stays in the card\n\nDone.', at(10)),
  ];
  writeFileSync(fixture.transcript, `${entries.map((entry) => JSON.stringify(entry)).join('\n')}\n`);
  run(fixture);
  const ledger = JSON.parse(readFileSync(join(fixture.root, 'data', 'days.json'), 'utf8'));
  const [folder] = Object.keys(ledger.projects);
  const [today] = Object.values(ledger.projects[folder].days);
  assert.deepEqual(today.openCites, { '*/*': 1, 'project/*': 1, 'project/result': 1, '*/result': 1, 'project/work': 1, '*/work': 1, 'global/*': 1, 'global/result': 1 });
  assert.equal(today.closedCites['project/*'], 1);
  assert.equal(today.closedCites['*/*'], 1);
  assert.equal(today.closed, 1);
  assert.ok(today.decided.SIMPLE >= 1, 'a closed decision still counts as decided');
  assert.equal(today.questionsAsked, 2); // the quoted instruction is no tie; the unnamed tie still counts as a question
  assert.equal(today.grilling.questions, 3);
  const cited = { questions: 2, selfAnswered: 1, chosenRecommended: 2, chosenOther: 0 };
  assert.deepEqual(today.grillingCites['*/*'], cited);
  assert.deepEqual(today.grillingCites['project/*'], cited);
  assert.deepEqual(today.grillingCites['global/*'], { questions: 1, selfAnswered: 0, chosenRecommended: 1, chosenOther: 0 });
  ['openCites', 'grillingCites'].forEach((field) => {
    const amountOf = (key) => (typeof today[field][key] === 'number' ? today[field][key] : (today[field][key]?.questions || 0));
    assert.ok(amountOf('*/*') <= amountOf('project/*') + amountOf('global/*'), `${field}: union above the sum`);
    assert.ok(amountOf('*/*') >= Math.max(amountOf('project/*'), amountOf('global/*')), `${field}: union below a level`);
  });
});

test('each folder is classified with the principles file found from its own working directory', () => {
  const fixture = setup();
  const otherDirectory = join(fixture.root, 'other');
  const importingDirectory = join(fixture.root, 'importing');
  mkdirSync(join(importingDirectory, 'docs'), { recursive: true });
  mkdirSync(otherDirectory, { recursive: true });
  writeFileSync(join(otherDirectory, 'THE-WAY.md'), '## Result\n\n**OTHERNAME** — a\n\n## Work\n');
  writeFileSync(join(importingDirectory, 'CLAUDE.md'), '# Project\n\n@docs/THE-WAY.md\n');
  writeFileSync(join(importingDirectory, 'docs', 'THE-WAY.md'), '## Result\n\n**IMPORTEDNAME** — a\n\n## Work\n');
  const now = Date.now();
  const tie = (directory, names) => ({ ...assistant(`The principles do not decide: ${names}.`, new Date(now - 1000).toISOString()), cwd: directory });
  const write = (directory, entry) => {
    const folder = join(fixture.projectsDirectory, directory.replace(/[^A-Za-z0-9_]/g, '-'));
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'a.jsonl'), `${JSON.stringify(entry)}\n`);
  };
  write(fixture.cwd, tie(fixture.cwd, 'SIMPLE toward A, OTHERNAME toward B'));
  write(otherDirectory, tie(otherDirectory, 'SIMPLE toward A, UNICO_globale toward B'));
  write(importingDirectory, tie(importingDirectory, 'IMPORTEDNAME toward A, OTHERNAME toward B'));
  run(fixture);
  const ledger = JSON.parse(readFileSync(join(fixture.root, 'data', 'days.json'), 'utf8'));
  const openOf = (directory) => Object.values(ledger.projects[directory.replace(/[^A-Za-z0-9_]/g, '-')].days)[0].openCites;
  assert.deepEqual(openOf(fixture.cwd), { '*/*': 1, 'project/*': 1, 'project/result': 1, '*/result': 1, 'project/work': 1, '*/work': 1 }); // SIMPLE is in this folder's file
  assert.deepEqual(openOf(otherDirectory), {}); // SIMPLE is no principle of this folder and UNICO is in no file
  assert.deepEqual(openOf(importingDirectory), { '*/*': 1, 'project/*': 1, 'project/result': 1, '*/result': 1 });
  assert.deepEqual(ledger.files[otherDirectory.replace(/[^A-Za-z0-9_]/g, '-')].project, ['OTHERNAME']);
  assert.deepEqual(ledger.files[importingDirectory.replace(/[^A-Za-z0-9_]/g, '-')].project, ['IMPORTEDNAME']);
});
