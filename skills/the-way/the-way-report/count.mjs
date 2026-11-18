// Reads the Claude Code transcripts and turns them into facts per project folder and per day.
import { createReadStream, existsSync, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { basename, join } from 'node:path';

const PLACEHOLDER_NAMES = new Set(['NAME', 'NOME']);
const PRINCIPLES_LINE = /^\s*\**Princip\w*\**\s*:\s*(.+)$/i;
const NAME_PATTERN = '(?<![A-Za-z0-9_])([A-Z][A-Z0-9_]*[A-Z0-9])(?:_([a-z]+))?';
const QUESTION_ENDING = /\?[*»_"')]?\s*$/;
const GRILLING_START = /^\s*❓/;
const RECOMMENDED_LINE = /^\s*\*\*([A-D])\)/;
const SELF_ANSWERED = /already in|già dentro|Risposta già/i;
const MAXIMUM_BLOCK_LINES = 20;
const IGNORED_PERSON_TEXTS = ['<', 'Another Claude session', 'Base directory for this skill'];

export function emptyDay() {
  return {
    answers: 0, withLine: 0, lineCites: {}, openCites: {}, closedCites: {}, grillingCites: {}, decided: {}, against: {}, ties: {}, tiePairs: {},
    questionsAsked: 0, closed: 0,
    grilling: { questions: 0, withRecommendation: 0, notDecided: 0, selfAnswered: 0, chosenRecommended: 0, chosenOther: 0 },
    skills: {},
  };
}

function increase(counts, key, amount = 1) {
  counts[key] = (counts[key] || 0) + amount;
}

function keyOf(name, suffix) {
  return suffix ? `${name}_${suffix}` : name;
}

function mergeCounts(target, source) {
  Object.entries(source).forEach(([key, amount]) => increase(target, key, amount));
}

export function sumDays(days, fromDay, toDay) {
  const total = emptyDay();
  Object.entries(days).filter(([day]) => day >= fromDay && day <= toDay).forEach(([, facts]) => {
    ['answers', 'withLine', 'questionsAsked'].forEach((field) => { total[field] += facts[field]; });
    total.closed += facts.closed || 0;
    mergeCounts(total.closedCites, facts.closedCites || {});
    ['decided', 'against', 'ties', 'tiePairs', 'skills'].forEach((field) => mergeCounts(total[field], facts[field]));
    Object.keys(total.grilling).forEach((field) => { total.grilling[field] += facts.grilling[field]; });
  });
  return total;
}

function decisionsOf(lineRest) {
  const pattern = new RegExp(`(🔻\\s*|❔\\s*)?${NAME_PATTERN}\\s*→`, 'gu');
  return [...lineRest.matchAll(pattern)]
    .filter((match) => !PLACEHOLDER_NAMES.has(match[2]))
    .map((match) => ({ key: keyOf(match[2], match[3]), name: match[2], level: match[3] ? 'global' : 'project', isAgainst: Boolean(match[1]?.startsWith('🔻')), isClosed: Boolean(match[1]?.startsWith('❔')) }));
}

// The level/list keys an answer counts in: a bare name in the project's file is project, a suffixed name in the global file is global; a name no file has counts in none.
function citedKeysOf(decisions, lists) {
  const keys = new Set();
  decisions.filter((decision) => lists[decision.level].names.has(decision.name)).forEach((decision) => {
    keys.add(`${decision.level}/*`);
    ['result', 'work'].filter((list) => lists[decision.level][list].has(decision.name)).forEach((list) => {
      keys.add(`${decision.level}/${list}`);
      keys.add(`*/${list}`);
    });
  });
  return keys.size > 0 ? ['*/*', ...keys] : [];
}

function tieDecisionsOf(line, knownNames) {
  const pattern = new RegExp(NAME_PATTERN, 'gu');
  return [...line.matchAll(pattern)]
    .filter((match) => match[1].length >= 3 && !PLACEHOLDER_NAMES.has(match[1]))
    .filter((match) => match[2] || knownNames.has(match[1]))
    .map((match) => ({ key: keyOf(match[1], match[2]), name: match[1], level: match[2] ? 'global' : 'project' }));
}

function tieNamesOf(line, knownNames) {
  return [...new Set(tieDecisionsOf(line, knownNames).map((decision) => decision.key))];
}

// A tie line begins with the tie words, after any markdown or punctuation; a line that only quotes them is not a tie.
function isTieLine(line, tieWords) {
  const escapedWords = tieWords.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return escapedWords.length > 0 && new RegExp(`^[^\\p{L}\\p{N}]*(${escapedWords.join('|')})`, 'iu').test(line);
}

// The keys of the principles the tie lines name, only those in a file; '*/*' is their union.
function tieCitedKeysOf(lines, context) {
  const tieLines = lines.filter((line) => isTieLine(line, context.tieWords));
  return citedKeysOf(tieLines.flatMap((line) => tieDecisionsOf(line, context.knownNames)), context.lists);
}

// The keys of every principle a grilling question names anywhere in its block.
function blockCitedKeysOf(block, context) {
  return citedKeysOf(block.flatMap((line) => tieDecisionsOf(line, context.knownNames)), context.lists);
}

function grillingQuestionsOf(lines, context) {
  const starts = lines.map((line, index) => (GRILLING_START.test(line) ? index : -1)).filter((index) => index >= 0);
  return starts.map((start, position) => {
    const end = position + 1 < starts.length ? starts[position + 1] : lines.length;
    const block = lines.slice(start, Math.min(end, start + MAXIMUM_BLOCK_LINES));
    const blockText = block.join('\n');
    const recommendedLine = block.map((line) => RECOMMENDED_LINE.exec(line)).find((match) => match);
    const numberMatch = /Q(\d+)/.exec(block[0]);
    return {
      number: numberMatch ? Number(numberMatch[1]) : null,
      recommended: recommendedLine ? recommendedLine[1].toLowerCase() : null,
      hasRecommendation: Boolean(recommendedLine),
      isNotDecided: block.some((line) => isTieLine(line, context.tieWords)),
      isSelfAnswered: SELF_ANSWERED.test(blockText),
      openKeys: blockCitedKeysOf(block, context),
    };
  });
}

function textBlocksOf(entry) {
  const content = entry.message?.content;
  const blocks = Array.isArray(content) ? content : [];
  return blocks.filter((block) => block && block.type === 'text' && typeof block.text === 'string' && block.text.trim());
}

function personTextOf(entry) {
  const content = entry.message?.content;
  const texts = typeof content === 'string' ? [content]
    : (Array.isArray(content) ? content.filter((block) => block && block.type === 'text').map((block) => block.text) : []);
  return texts.join('\n').trim();
}

function recordAssistant(entry, day, context, state) {
  const texts = textBlocksOf(entry);
  const isTurn = entry.message?.stop_reason === 'end_turn' && texts.length > 0;
  let hasLine = false;
  const lineDecisions = [];
  const answerLines = [];
  texts.forEach((block) => {
    const lines = block.text.split('\n');
    answerLines.push(...lines);
    const firstLine = lines.find((line) => line.trim());
    const match = firstLine === undefined ? null : PRINCIPLES_LINE.exec(firstLine);
    if (match) {
      hasLine = true;
      const decisions = decisionsOf(match[1]);
      decisions.forEach((decision) => increase(decision.isAgainst ? day.against : day.decided, decision.key));
      lineDecisions.push(...decisions);
    }
    lines.filter((line) => isTieLine(line, context.tieWords)).forEach((line) => {
      const names = tieNamesOf(line, context.knownNames);
      names.forEach((name) => increase(day.ties, name));
      if (names.length >= 2) {
        increase(day.tiePairs, names.slice(0, 2).sort().join(' × '));
      }
    });
    grillingQuestionsOf(lines, context).forEach((question) => {
      day.grilling.questions += 1;
      question.openKeys.forEach((key) => {
        day.grillingCites[key] = day.grillingCites[key] || { questions: 0, selfAnswered: 0, chosenRecommended: 0, chosenOther: 0 };
        day.grillingCites[key].questions += 1;
        day.grillingCites[key].selfAnswered += question.isSelfAnswered ? 1 : 0;
      });
      day.grilling.withRecommendation += question.hasRecommendation ? 1 : 0;
      day.grilling.notDecided += question.isNotDecided ? 1 : 0;
      day.grilling.selfAnswered += question.isSelfAnswered ? 1 : 0;
      state.pending.push({ ...question, grilling: day.grilling, grillingCites: day.grillingCites });
    });
  });
  const lastBlockLines = isTurn ? texts[texts.length - 1].text.split('\n').filter((line) => line.trim()) : [];
  day.answers += isTurn ? 1 : 0;
  day.withLine += isTurn && hasLine ? 1 : 0;
  (isTurn && hasLine ? citedKeysOf(lineDecisions, context.lists) : []).forEach((key) => increase(day.lineCites, key));
  const closedDecisions = lineDecisions.filter((decision) => decision.isClosed);
  (isTurn ? citedKeysOf(closedDecisions, context.lists) : []).forEach((key) => increase(day.closedCites, key));
  day.closed += isTurn && closedDecisions.length > 0 ? 1 : 0;
  const openKeys = isTurn ? tieCitedKeysOf(answerLines, context) : [];
  openKeys.forEach((key) => increase(day.openCites, key));
  // An answer that says the principles do not decide is a question to the person, whatever its last line.
  const endsWithQuestion = lastBlockLines.length > 0 && QUESTION_ENDING.test(lastBlockLines[lastBlockLines.length - 1]);
  const hasTieLine = answerLines.some((line) => isTieLine(line, context.tieWords));
  day.questionsAsked += isTurn && (endsWithQuestion || hasTieLine) ? 1 : 0;
  const content = Array.isArray(entry.message?.content) ? entry.message.content : [];
  content.filter((block) => block && block.type === 'tool_use' && block.name === 'Skill' && block.input?.skill)
    .forEach((block) => increase(day.skills, block.input.skill));
}

function resolveChoices(text, state) {
  const numbered = new Map();
  [...text.matchAll(/q\s*(\d+)\s*[:\-–]?\s*([a-d])\b/gi)].forEach((match) => numbered.set(Number(match[1]), match[2].toLowerCase()));
  const bareMatch = /^\s*([a-d])\b/i.exec(text);
  const isBareAllowed = numbered.size === 0 && state.pending.length === 1 && bareMatch;
  state.pending.forEach((question) => {
    const numberedLetter = question.number === null ? undefined : numbered.get(question.number);
    const letter = numberedLetter || (isBareAllowed ? bareMatch[1].toLowerCase() : undefined);
    question.grilling.chosenRecommended += letter && letter === question.recommended ? 1 : 0;
    question.grilling.chosenOther += letter && letter !== question.recommended ? 1 : 0;
    question.openKeys.forEach((key) => {
      question.grillingCites[key].chosenRecommended += letter && letter === question.recommended ? 1 : 0;
      question.grillingCites[key].chosenOther += letter && letter !== question.recommended ? 1 : 0;
    });
  });
  state.pending = [];
}

function useLists(context, lists) {
  context.lists = lists;
  context.knownNames = new Set([...lists.project.names, ...lists.global.names]);
}

async function scanFile(filePath, project, folderName, context) {
  const state = { pending: [] };
  const lineReader = createInterface({ input: createReadStream(filePath), crlfDelay: Infinity });
  for await (const line of lineReader) {
    let entry = null;
    try {
      entry = line.includes('"assistant"') || line.includes('"user"') ? JSON.parse(line) : null;
    } catch {
      entry = null;
    }
    const isMainConversation = entry && !entry.isSidechain && (entry.type === 'assistant' || entry.type === 'user');
    const time = isMainConversation ? Date.parse(entry.timestamp) : NaN;
    if (isMainConversation && !Number.isNaN(time)) {
      project.name = entry.cwd ? basename(entry.cwd) : (project.name || folderName);
      if (entry.cwd && !context.isResolved) {
        context.isResolved = true;
        useLists(context, context.listsOf(folderName, entry.cwd));
      }
      const dayName = new Date(time).toISOString().slice(0, 10);
      project.days[dayName] = project.days[dayName] || emptyDay();
      if (entry.type === 'assistant') {
        recordAssistant(entry, project.days[dayName], context, state);
      } else {
        const text = personTextOf(entry);
        const isPerson = text !== '' && !IGNORED_PERSON_TEXTS.some((start) => text.startsWith(start));
        if (isPerson) {
          resolveChoices(text, state);
        }
      }
    }
  }
}

// listsOf(folder, cwd) gives, for the project's file and the global one, the names and the Result and Work lists as sets;
// it is asked again with the folder's working directory on the first entry that has one, so each project is read with its own file.
export async function readFacts({ projectsDirectory, tieWords, listsOf }) {
  const facts = {};
  const folders = existsSync(projectsDirectory)
    ? readdirSync(projectsDirectory, { withFileTypes: true }).filter((item) => item.isDirectory()).map((item) => item.name)
    : [];
  for (const folderName of folders) {
    const context = { tieWords, knownNames: new Set(), lists: null, listsOf, isResolved: false };
    useLists(context, listsOf(folderName));
    const project = { name: folderName, days: {} };
    const transcripts = readdirSync(join(projectsDirectory, folderName)).filter((name) => name.endsWith('.jsonl'));
    for (const transcript of transcripts) {
      await scanFile(join(projectsDirectory, folderName, transcript), project, folderName, context);
    }
    facts[folderName] = project;
  }
  return facts;
}
