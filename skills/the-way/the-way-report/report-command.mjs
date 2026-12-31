// Counts how the principles took part in the transcripts, keeps the ledger, writes the dashboard, prints the summary.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { readFacts, sumDays } from './count.mjs';
import { writeDashboard } from './dashboard.mjs';
import { TEXTS } from './dashboard-texts.mjs';
import { readJson } from './read-json.mjs';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const PRINCIPLE_DEFINITION = /^\*\*([A-Z][A-Z0-9_]*)\*\*/;
const NOT_IN_A_FILE = 'not in a file';
const MAXIMUM_TOP = 6;
const MAXIMUM_GLOBAL_TOP = 5;
const POSITION_GAP = 3;

function parseArguments(argumentList) {
  const options = {
    way: 'none', global: 'none', days: '30', tie: 'the principles do not decide',
    dataDirectory: join(homedir(), '.claude', 'the-way-reports'), projectsDirectory: join(homedir(), '.claude', 'projects'),
    cwd: process.cwd(), isOpening: true, isPrintingTexts: false, textsPath: '',
  };
  const keyByFlag = {
    '--way': 'way', '--global': 'global', '--tie': 'tie', '--days': 'days',
    '--data-dir': 'dataDirectory', '--projects-dir': 'projectsDirectory', '--cwd': 'cwd', '--texts': 'textsPath',
  };
  for (let index = 0; index < argumentList.length; index += 1) {
    const key = keyByFlag[argumentList[index]];
    options.isOpening = options.isOpening && argumentList[index] !== '--no-open';
    options.isPrintingTexts = options.isPrintingTexts || argumentList[index] === '--print-texts';
    if (key) {
      options[key] = argumentList[index + 1];
      index += 1;
    }
  }
  return options;
}

function readPrincipleNames(filePath) {
  const isMissing = !filePath || filePath === 'none';
  const lines = isMissing ? [] : readFileSync(filePath, 'utf8').split('\n');
  const lists = { result: [], work: [] };
  const listNames = ['result', 'work'];
  let sectionCount = 0;
  const names = [];
  lines.forEach((line) => {
    sectionCount += line.startsWith('## ') ? 1 : 0;
    const match = PRINCIPLE_DEFINITION.exec(line);
    const listName = listNames[sectionCount - 1];
    match && names.push(match[1]);
    match && listName && !lists[listName].includes(match[1]) && lists[listName].push(match[1]);
  });
  return { isMissing, names: [...new Set(names)], lists };
}

function loadTexts(filePath) {
  const isPresent = existsSync(filePath);
  const translated = isPresent ? readJson(filePath) : {};
  const isCurrent = translated._version === TEXTS._version;
  const texts = isPresent && isCurrent ? { ...TEXTS, ...translated } : TEXTS;
  const staleLine = `Texts: ${filePath} is from ${translated._version}, current ${TEXTS._version}: translate again`;
  const line = isPresent && isCurrent ? `Texts: ${filePath}` : (isPresent ? staleLine : 'Texts: english');
  return { texts, line };
}

function folderNameOf(directory) {
  return directory.replace(/[^A-Za-z0-9_]/g, '-');
}

function isoDate(time) {
  return new Date(time).toISOString().slice(0, 10);
}

function loadLedger(ledgerPath) {
  const empty = { version: 1, projects: {}, files: {}, updatedAt: '' };
  return existsSync(ledgerPath) ? { ...empty, ...readJson(ledgerPath) } : empty;
}

function updateDays(ledger, facts) {
  Object.entries(facts).forEach(([folder, project]) => {
    ledger.projects[folder] = ledger.projects[folder] || { name: project.name, days: {} };
    ledger.projects[folder].name = project.name;
    Object.assign(ledger.projects[folder].days, project.days);
  });
  ledger.updatedAt = new Date().toISOString();
}

// The project's file of a working directory: THE-WAY.md in its root, or the file its CLAUDE.md imports with an @…/THE-WAY.md line; null when there is none.
function projectFileOf(directory) {
  const ownFile = join(directory, 'THE-WAY.md');
  const claudeFile = join(directory, 'CLAUDE.md');
  const importLine = existsSync(claudeFile)
    ? readFileSync(claudeFile, 'utf8').split('\n').map((line) => /^@(\S*THE-WAY\.md)\s*$/.exec(line.trim())).find((match) => match)
    : undefined;
  const importedFile = importLine ? resolve(directory, importLine[1].replace(/^~/, homedir())) : null;
  return existsSync(ownFile) ? ownFile : (importedFile && existsSync(importedFile) ? importedFile : null);
}

// Reads the project's file of a folder from its working directory into the ledger; a directory that is gone or has no file keeps what the ledger has.
function readProjectFile(ledger, folder, directory) {
  const filePath = existsSync(directory) ? projectFileOf(directory) : null;
  const found = filePath ? readPrincipleNames(filePath) : null;
  const current = ledger.files[folder] || { project: [], global: [] };
  ledger.files[folder] = found
    ? { ...current, project: found.names, projectLists: found.lists, global: current.global || [], globalLists: current.globalLists || { result: [], work: [] } }
    : current;
}

// The same files the dashboard reads: the project's file of each folder (found from the working directory the transcripts name), and the global file for every folder.
function listsOf(ledger, folder, directory, overriddenFolder) {
  directory && folder !== overriddenFolder && readProjectFile(ledger, folder, directory);
  const noLists = { result: [], work: [] };
  const asSets = (names, lists) => ({ names: new Set(names || []), result: new Set((lists || noLists).result), work: new Set((lists || noLists).work) });
  const files = ledger.files[folder] || {};
  const globalFiles = ledger.files['*'] || {};
  return { project: asSets(files.project, files.projectLists), global: asSets(globalFiles.global, globalFiles.globalLists) };
}

function updateFiles(ledger, currentFolder, way, globalFile) {
  const noLists = { result: [], work: [] };
  const current = ledger.files[currentFolder] || { project: [], global: [] };
  const previousGlobal = ledger.files['*'] || {};
  ledger.files[currentFolder] = {
    project: way.isMissing ? current.project : way.names,
    global: globalFile.isMissing ? current.global : globalFile.names,
    projectLists: way.isMissing ? (current.projectLists || noLists) : way.lists,
    globalLists: globalFile.isMissing ? (current.globalLists || noLists) : globalFile.lists,
  };
  ledger.files['*'] = {
    project: [],
    global: globalFile.isMissing ? (previousGlobal.global || []) : globalFile.names,
    globalLists: globalFile.isMissing ? (previousGlobal.globalLists || noLists) : globalFile.lists,
  };
}

function classify(key, files) {
  const match = /^(.*?)_([a-z]+)$/.exec(key);
  const isGlobal = Boolean(match) && files.global.includes(match[1]);
  const isProject = !match && files.project.includes(key);
  return { name: match ? match[1] : key, level: isGlobal ? 'global' : (isProject ? 'project' : NOT_IN_A_FILE) };
}

function rowsOf(totals, files) {
  const rows = new Map();
  const rowFor = (level, name) => {
    const id = `${level}:${name}`;
    rows.set(id, rows.get(id) || { name, level, decided: 0, ties: 0, against: 0 });
    return rows.get(id);
  };
  files.project.forEach((name) => rowFor('project', name));
  files.global.forEach((name) => rowFor('global', name));
  ['decided', 'ties', 'against'].forEach((field) => Object.entries(totals[field]).forEach(([key, amount]) => {
    const found = classify(key, files);
    rowFor(found.level, found.name)[field] += amount;
  }));
  return [...rows.values()];
}


function share(part, whole) {
  return whole > 0 ? `${Math.round((100 * part) / whole)}` : '—';
}

function openSummary(days, bounds) {
  const inPeriod = Object.entries(days).filter(([day]) => day >= bounds.from && day <= bounds.to).sort(([left], [right]) => left.localeCompare(right));
  const open = inPeriod.reduce((sum, [, facts]) => sum + (facts.openCites ? (facts.openCites['*/*'] || 0) : 0), 0);
  const firstWithCites = inPeriod.find(([, facts]) => facts.openCites);
  const hasOldAnswers = inPeriod.some(([, facts]) => !facts.openCites && facts.answers > 0);
  const since = hasOldAnswers && firstWithCites ? ` (counted since ${firstWithCites[0]})` : '';
  return { open, since };
}

// Questions a principle closed (❔ in the Principles line, or a grilling question with the answer already in), over those plus the ones that came to the person; days saved before closedCites was kept are left out and the line says from when it counts.
function closedSummary(days, bounds) {
  const inPeriod = Object.entries(days).filter(([day]) => day >= bounds.from && day <= bounds.to).sort(([left], [right]) => left.localeCompare(right));
  // A day saved with the per-name counts but no name in a file has no '*/*' key: zero grilling questions, as on the page.
  const grillingOf = (facts) => (facts.grillingCites ? (facts.grillingCites['*/*'] || { questions: 0, selfAnswered: 0 }) : facts.grilling);
  const isCounted = (facts) => Boolean(facts.closedCites) && typeof grillingOf(facts)?.selfAnswered === 'number';
  const closedOf = (facts) => facts.closedCites['*/*'] || 0;
  const counted = inPeriod.filter(([, facts]) => isCounted(facts));
  const closed = counted.reduce((sum, [, facts]) => sum + closedOf(facts) + grillingOf(facts).selfAnswered, 0);
  const whole = counted.reduce((sum, [, facts]) => sum + closedOf(facts) + (facts.openCites?.['*/*'] || 0) + grillingOf(facts).questions, 0);
  const hasOldQuestions = inPeriod.some(([, facts]) => !isCounted(facts) && ((facts.grilling?.questions || 0) > 0 || facts.questionsAsked > 0 || facts.withLine > 0));
  const since = hasOldQuestions && counted.length > 0 ? ` (counted since ${counted[0][0]})` : '';
  return { closed, whole, since };
}

function ordinal(number) {
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[number] || 'th';
  return `${number}${suffix}`;
}

function byDecisions(files) {
  return (left, right) => (right.decided - left.decided)
    || (files[left.level].indexOf(left.name) - files[right.level].indexOf(right.name)) || left.name.localeCompare(right.name);
}

function globalLine(ledger, files, bounds) {
  const byName = new Map();
  Object.values(ledger.projects).forEach((project) => {
    const totals = sumDays(project.days, bounds.from, bounds.to);
    Object.entries(totals.decided).forEach(([key, amount]) => {
      const found = classify(key, { project: [], global: files.global });
      if (found.level === 'global') {
        const entry = byName.get(found.name) || { total: 0, projects: {} };
        entry.total += amount;
        entry.projects[project.name] = (entry.projects[project.name] || 0) + amount;
        byName.set(found.name, entry);
      }
    });
  });
  const ranked = [...byName].sort((left, right) => (right[1].total - left[1].total) || left[0].localeCompare(right[0]));
  const total = ranked.reduce((sum, [, entry]) => sum + entry.total, 0);
  const top = ranked.slice(0, MAXIMUM_GLOBAL_TOP).map(([name, entry]) => {
    const projects = Object.entries(entry.projects).sort((left, right) => right[1] - left[1]).map(([projectName, amount]) => `${projectName} ${amount}`);
    return `${name} ${entry.total} (${projects.join(', ')})`;
  });
  return `All projects: ${total} decided by global principles${top.length ? `; top: ${top.join('; ')}` : ''}`;
}

function summarize(ledger, currentFolder, options, now) {
  const isAll = options.days === 'all';
  const length = isAll ? 0 : Number(options.days);
  const bounds = { from: isAll ? '0000-00-00' : isoDate(now - (length - 1) * DAY_IN_MILLISECONDS), to: isoDate(now) };
  const files = ledger.files[currentFolder];
  const days = ledger.projects[currentFolder]?.days || {};
  const totals = sumDays(days, bounds.from, bounds.to);
  const before = isAll ? null : sumDays(days, isoDate(now - (2 * length - 1) * DAY_IN_MILLISECONDS), isoDate(now - length * DAY_IN_MILLISECONDS));
  const rows = rowsOf(totals, files);
  const inFile = rows.filter((row) => row.level !== NOT_IN_A_FILE);
  const sorted = [...inFile].sort(byDecisions(files));
  const label = (row) => `${row.name} ${row.decided} (${row.level}, #${files[row.level].indexOf(row.name) + 1})`;

  const grilling = totals.grilling;
  const adviceWhole = grilling.chosenRecommended + grilling.chosenOther;
  const { open, since } = openSummary(days, bounds);
  const closing = closedSummary(days, bounds);
  const lines = [
    `Answers: ${totals.answers}, with the line ${totals.withLine} (${share(totals.withLine, totals.answers)}%${before ? `, before ${share(before.withLine, before.answers)}%` : ''})`,
    closing.whole > 0
      ? `Decided alone: ${closing.closed} of ${closing.whole} questions that named the principles (${share(closing.closed, closing.whole)}%)${closing.since}`
      : 'Decided alone: no question named a principle',
    adviceWhole > 0
      ? `Advice taken: ${grilling.chosenRecommended} of ${adviceWhole} grilling advices (${share(grilling.chosenRecommended, adviceWhole)}%)`
      : 'Advice taken: no grilling advice',
    `Left open: ${open} of ${totals.questionsAsked} questions to you (${share(open, totals.questionsAsked)}%)${since}`,
  ];
  const addLine = (title, items) => items.length > 0 && lines.push(`${title}: ${items.join(', ')}`);
  addLine('Top', sorted.filter((row) => row.decided > 0).slice(0, MAXIMUM_TOP).map(label));
  addLine('Silent', inFile.filter((row) => row.decided === 0 && row.ties === 0).map((row) => `${row.name} (${row.level})`));
  addLine('Against ≥2', rows.filter((row) => row.against >= 2).map((row) => `${row.name} ${row.against} (${row.level})`));
  addLine('Tie pairs ≥2', Object.entries(totals.tiePairs).filter(([, amount]) => amount >= 2).map(([pair, amount]) => `${pair} ${amount}`));
  addLine('Not in a file', rows.filter((row) => row.level === NOT_IN_A_FILE && row.decided + row.against > 0).map((row) => `${row.name} ${row.decided + row.against}`));
  const gaps = ['project', 'global'].flatMap((level) => {
    const inUse = sorted.filter((row) => row.level === level && row.decided > 0);
    return inUse.map((row, index) => ({ row, rank: index + 1, position: files[level].indexOf(row.name) + 1 }))
      .filter((item) => Math.abs(item.rank - item.position) >= POSITION_GAP)
      .map((item) => `${item.row.name} #${item.position} in the file, ${ordinal(item.rank)} in use (${level})`);
  });
  addLine('Position vs use', gaps);
  const skillCount = (name) => totals.skills[`alecsplus-skills:${name}`] || 0;
  lines.push(`The way in use: grilling with the principles ${skillCount('the-way-grilling')}, without ${(totals.skills['mattpocock-skills:grilling'] || 0) + (totals.skills.grilling || 0)}, self-answer ${skillCount('the-way-self-answer')}, the-way-new runs ${skillCount('the-way-new') + skillCount('the-way-global-new')}`);
  lines.push(globalLine(ledger, files, bounds));
  return lines;
}

function openInBrowser(filePath) {
  const command = { linux: 'xdg-open', darwin: 'open', win32: 'start' }[process.platform] || 'xdg-open';
  const child = spawn(command, [filePath], { detached: true, stdio: 'ignore', shell: process.platform === 'win32' });
  child.on('error', () => {});
  child.unref();
}

async function measure(options) {
  const way = readPrincipleNames(options.way);
  const globalFile = readPrincipleNames(options.global);
  const isNothing = way.isMissing && globalFile.isMissing;
  const dataDirectory = resolve(options.dataDirectory);
  const ledgerPath = join(dataDirectory, 'days.json');
  const dashboardPath = join(dataDirectory, 'dashboard.html');
  let output = 'Nothing to measure: there is no THE-WAY.md, neither of the project nor global.';
  if (!isNothing) {
    const currentFolder = folderNameOf(options.cwd);
    const ledger = loadLedger(ledgerPath);
    updateFiles(ledger, currentFolder, way, globalFile);
    const facts = await readFacts({
      projectsDirectory: options.projectsDirectory,
      tieWords: options.tie.toLowerCase().split(/\s*\|\s*/).filter(Boolean),
      listsOf: (folder, directory) => listsOf(ledger, folder, directory, way.isMissing ? null : currentFolder),
    });
    updateDays(ledger, facts);
    mkdirSync(dirname(ledgerPath), { recursive: true });
    writeFileSync(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`);
    const loaded = loadTexts(options.textsPath ? resolve(options.textsPath) : join(dataDirectory, 'texts.json'));
    writeDashboard({ ledger, ledgerPath, filePath: dashboardPath, texts: loaded.texts });
    output = [...summarize(ledger, currentFolder, options, Date.now()), loaded.line, `Dashboard: ${dashboardPath}`].join('\n');
    if (options.isOpening) {
      openInBrowser(dashboardPath);
    }
  }
  return { output, status: isNothing ? 1 : 0 };
}

/**
 * Does what `node report.mjs <args>` asks, files and browser included, and gives `{ output, status }`: the text to print and the code to end
 * with, 1 when there are no principles to measure. A file that cannot be read rejects with an error that names it.
 */
export async function reportCommand(args) {
  const options = parseArguments(args);
  return options.isPrintingTexts ? { output: JSON.stringify(TEXTS, null, 2), status: 0 } : measure(options);
}
