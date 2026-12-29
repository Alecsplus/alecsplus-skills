// The part of the page script that counts under the filters. It is text, pasted into the function of
// dashboard-script.mjs: it reads that function's `ledger`, `state` and helpers, and does not run on its own.
export const COUNTS_SCRIPT = String.raw`function filesOf(folder) { return ledger.files[folder] || {}; }
function classify(key, folder) {
  const match = /^(.*?)_([a-z]+)$/.exec(key);
  const globalNames = (filesOf('*').global) || [];
  const projectNames = filesOf(folder).project || [];
  const isGlobal = Boolean(match) && globalNames.indexOf(match[1]) >= 0;
  const isProject = !match && projectNames.indexOf(key) >= 0;
  return { base: match ? match[1] : key, level: isGlobal ? 'global' : (isProject ? 'project' : NOT_IN_A_FILE) };
}
function passes(found, folder) {
  const lists = found.level === 'global' ? filesOf('*').globalLists : filesOf(folder).projectLists;
  const levelFits = state.level === 'all' || state.level === found.level;
  const kindFits = state.kind === 'all' || (found.level !== NOT_IN_A_FILE && Boolean(lists) && (lists[state.kind] || []).indexOf(found.base) >= 0);
  return levelFits && kindFits;
}
function allFolders() { return Object.keys(ledger.projects); }
function selectedFolders() { return state.chosen ? allFolders().filter(function (folder) { return state.chosen[folder]; }) : allFolders(); }
function isAllSelected() { return selectedFolders().length === allFolders().length; }
// The key of the counts by level and list; '*/*' is no filter.
function citeKey() { return (state.level === 'all' ? '*' : state.level) + '/' + (state.kind === 'all' ? '*' : state.kind); }
// The grilling answers of a day under the filters; null when the day was saved before they were kept by level and list.
function adviceOf(facts, key) {
  const cites = facts.grillingCites;
  const own = cites ? (cites[key] || { chosenRecommended: 0, chosenOther: 0 }) : null;
  return key === '*/*' ? (cites ? (cites[key] || { questions: 0, chosenRecommended: 0, chosenOther: 0 }) : facts.grilling) : own;
}
// The questions of a day that named the filtered principles: part = closed by a principle (a Principles line with the closed marker, or a grilling question written with the answer already in), whole = those plus the ones that came to the person; null when the day was saved before closedCites was kept.
function closingOf(facts, key) {
  const cites = facts.grillingCites;
  const grilling = cites ? (cites[key] || { questions: 0, selfAnswered: 0 }) : (key === '*/*' ? facts.grilling : null);
  const isCounted = Boolean(facts.closedCites) && grilling && typeof grilling.selfAnswered === 'number';
  const closed = isCounted ? (facts.closedCites[key] || 0) : 0;
  return isCounted ? { part: closed + grilling.selfAnswered, whole: closed + ((facts.openCites || {})[key] || 0) + grilling.questions } : null;
}
function emptyBucket() { return { answers: 0, withLine: 0, questions: 0, closed: 0, taken: 0, other: 0, open: 0, openWhole: 0, skills: {} }; }
function rowOf(rows, found, folder) {
  const id = found.level === 'global' ? 'global:' + found.base : found.level + ':' + folder + ':' + found.base;
  rows[id] = rows[id] || { name: found.base, level: found.level, project: found.level === 'global' ? '' : ledger.projects[folder].name, decided: 0, ties: 0, against: 0, perBucket: {} };
  return rows[id];
}
function aggregate() {
  const total = { answers: 0, withLine: 0, questions: 0, closed: 0, taken: 0, other: 0, open: 0, openWhole: 0, skills: {}, rows: {}, pairs: {}, unknown: {}, buckets: {}, missing: { closed: false, taken: false, open: false }, since: { closed: '', taken: '', open: '' } };
  const key = citeKey();
  selectedFolders().forEach(function (folder) {
    const days = ledger.projects[folder].days;
    Object.keys(days).filter(function (day) { return day >= state.from && day <= state.to; }).forEach(function (day) {
      const facts = days[day];
      const bucket = bucketStart(day);
      total.buckets[bucket] = total.buckets[bucket] || emptyBucket();
      const targets = [total, total.buckets[bucket]];
      const add = function (field, amount) { targets.forEach(function (target) { target[field] += amount; }); };
      const advice = adviceOf(facts, key);
      const closing = closingOf(facts, key);
      const hasOpen = Boolean(facts.openCites);
      add('answers', facts.answers); add('withLine', facts.withLine);
      add('closed', closing ? closing.part : 0); add('questions', closing ? closing.whole : 0);
      add('taken', advice ? advice.chosenRecommended : 0); add('other', advice ? advice.chosenOther : 0);
      add('open', hasOpen ? (facts.openCites[key] || 0) : 0); add('openWhole', hasOpen ? facts.questionsAsked : 0);
      total.missing.closed = total.missing.closed || !closing; total.missing.taken = total.missing.taken || !advice; total.missing.open = total.missing.open || !hasOpen;
      total.since.closed = closing && (!total.since.closed || day < total.since.closed) ? day : total.since.closed;
      total.since.taken = advice && (!total.since.taken || day < total.since.taken) ? day : total.since.taken;
      total.since.open = hasOpen && (!total.since.open || day < total.since.open) ? day : total.since.open;
      Object.keys(facts.skills).forEach(function (skill) { increase(total.skills, skill, facts.skills[skill]); increase(total.buckets[bucket].skills, skill, facts.skills[skill]); });
      Object.keys(facts.tiePairs).forEach(function (pair) {
        const found = pair.split(' × ').map(function (name) { return classify(name, folder); });
        const scope = found.some(function (entry) { return entry.level === 'project'; }) ? 'project:' + folder : (found.some(function (entry) { return entry.level === NOT_IN_A_FILE; }) ? 'none' : 'global');
        const id = found.map(function (entry) { return entry.level + ':' + entry.base; }).join(' × ') + '|' + scope;
        if (found.every(function (entry) { return passes(entry, folder); })) {
          total.pairs[id] = total.pairs[id] || { found: found, scope: scope, count: 0, folders: {}, project: ledger.projects[folder].name };
          total.pairs[id].count += facts.tiePairs[pair]; total.pairs[id].folders[folder] = true;
        }
      });
      ['decided', 'ties', 'against'].forEach(function (field) {
        Object.keys(facts[field]).forEach(function (name) {
          const found = classify(name, folder);
          const isKnown = found.level !== NOT_IN_A_FILE;
          if (passes(found, folder) && isKnown) {
            const row = rowOf(total.rows, found, folder);
            row[field] += facts[field][name];
            if (field === 'decided') { increase(row.perBucket, bucket, facts.decided[name]); }
          }
          if (passes(found, folder) && !isKnown) { increase(total.unknown, found.base, facts[field][name]); }
        });
      });
    });
    (filesOf(folder).project || []).forEach(function (name) { const found = { base: name, level: 'project' }; if (passes(found, folder)) { rowOf(total.rows, found, folder); } });
    ((filesOf('*').global) || []).forEach(function (name) { const found = { base: name, level: 'global' }; if (passes(found, folder)) { rowOf(total.rows, found, folder); } });
  });
  return total;
}
function bucketsBetween() {
  const list = [];
  const last = Date.parse(state.to + 'T00:00:00Z');
  let time = Date.parse(bucketStart(state.from) + 'T00:00:00Z');
  while (time <= last && list.length < 1000) {
    list.push(isoDay(time));
    const date = new Date(time);
    time = state.unit === 'month' ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) : time + (state.unit === 'day' ? 1 : 7) * DAY;
  }
  return list;
}
// The three quantities of the tiles for a total or a bucket: what counted, out of how much.
function quantities(source) {
  return [
    { part: source.closed, whole: source.questions },
    { part: source.taken, whole: source.taken + source.other },
    { part: source.open, whole: source.openWhole }
  ];
}
function pointsOf(total, list, index) {
  return list.map(function (bucket) {
    const found = quantities(total.buckets[bucket] || emptyBucket())[index];
    return { bucket: bucket, label: bucketLabel(bucket), part: found.part, whole: found.whole, share: percent(found.part, found.whole) };
  });
}`;
