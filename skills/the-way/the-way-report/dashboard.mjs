// Writes the self-contained dashboard.html from the whole ledger: inline CSS and JS, the data inside the page.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { CLIENT_SCRIPT, infoMarkup } from './dashboard-script.mjs';
import { STYLE } from './dashboard-style.mjs';
import { TEXTS } from './dashboard-texts.mjs';

const escapeText = (text) => String(text).replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]));

export function writeDashboard({ ledger, ledgerPath, filePath, texts = TEXTS }) {
  const data = { ...ledger, meta: { path: ledgerPath, updatedAt: ledger.updatedAt }, texts };
  const text = (key) => escapeText(texts[key]);
  const info = (key, side, labelKey) => infoMarkup(texts, key, side, labelKey);
  const choice = (name, value, key) => `<button data-${name}="${value}">${text(key)}</button>`;
  const group = (name, label, buttons, extra = '') => `<div class="seg${extra}" role="group" aria-label="${text(label)}">${buttons.map(([value, key]) => choice(name, value, key)).join('')}</div>`;
  const sunIcon = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const moonIcon = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 10.2A6 6 0 0 1 5.8 3a6 6 0 1 0 7.2 7.2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const serialized = JSON.stringify(data).replace(/</g, '\\u003c');
  const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${text('documentTitle')}</title><style>${STYLE}</style></head>
<body><div class="page">
<header>
<div class="titleRow"><h1>${text('title')}</h1><span id="updated"></span></div>
<div class="tools">
${group('mode', 'modeGroup', [['shares', 'modeShares'], ['numbers', 'modeNumbers']], ' small')}
<div class="seg small icons" role="group" aria-label="${text('themeGroup')}"><button data-scheme="light" aria-label="${text('themeLight')}">${sunIcon}</button><button data-scheme="dark" aria-label="${text('themeDark')}">${moonIcon}</button></div>
</div>
</header>
<section class="filters" aria-label="${text('filtersLabel')}">
<div class="card">
<div class="cardHead"><span class="eyebrow">${text('whatTitle')}</span>${info('infoWhat', 'left')}</div>
<div class="fields">
<div class="fieldRow"><span class="label">${text('projects')}</span><div class="projectField"><div class="projectBox"><span class="chips" id="projectChips"></span><input type="text" id="projectSearch" autocomplete="off" placeholder="${text('searchProjects')}" aria-label="${text('searchLabel')}"></div><div class="matches" id="projectMatches"></div></div><button class="plain" id="projectAll"></button></div>
<div class="fieldRow wide"><div class="pair"><span class="label">${text('principles')}</span>${group('level', 'principles', [['all', 'levelAll'], ['project', 'levelProject'], ['global', 'levelGlobal']])}</div><div class="pair"><span class="labelShort">${text('list')}</span>${group('kind', 'list', [['all', 'kindAll'], ['result', 'kindResult'], ['work', 'kindWork']])}</div></div>
</div>
</div>
<div class="card whenCard">
<div class="cardHead"><span class="eyebrow">${text('whenTitle')}</span>${info('infoWhen', 'right')}</div>
<div class="fields">
<div class="fieldRow"><span class="label">${text('period')}</span>${group('days', 'period', [['7', 'days7'], ['30', 'days30'], ['90', 'days90'], ['all', 'daysAll']], ' tight')}<label class="date">${text('from')} <input type="date" id="from"></label><label class="date">${text('to')} <input type="date" id="to"></label></div>
<div class="fieldRow"><span class="label">${text('stepsOf')}</span>${group('unit', 'unitGroup', [['day', 'unitDay'], ['week', 'unitWeek'], ['month', 'unitMonth']])}</div>
</div>
</div>
</section>
<section>
<div class="sectionHead"><div class="lead"><h2>${text('howMuchTitle')}</h2><span class="muted" id="subtitle"></span></div></div>
<div class="tiles3" id="tiles"></div>
<div class="habit" id="habit"></div>
</section>
<section class="card chartCard">
<div class="chartHead"><div class="rowHead"><h2 id="chartTitle"></h2>${info('infoChart', 'left', 'infoReading')}</div><div class="legend" id="legend"></div></div>
<div id="chart"></div>
<div class="hint" id="chartHint"></div>
</section>
<section>
<div class="sectionHead"><h2>${text('whereTitle')}</h2><span class="legendGlobal" id="legendGlobal"></span></div>
<div class="whereGrid">
<article class="card panel"><div class="rowHead"><h3>${text('tableTitle')}</h3>${info('infoTable', 'left', 'infoColumns')}</div><div id="principles"></div></article>
<div class="stack">
<article class="card panel"><div class="rowHead"><h3>${text('pairsTitle')}</h3>${info('infoPairs', 'left', 'infoCounts')}</div><div id="pairs"></div></article>
<article class="card panel"><div class="rowHead"><h3>${text('unknownTitle')}</h3>${info('infoUnknown', 'left', 'infoCounts')}</div><div id="unknown"></div></article>
</div>
</div>
</section>
<section class="way">
<div class="sectionHead"><div class="lead"><h2>${text('wayTitle')}</h2>${info('infoWayInUse', 'left')}</div><span class="faint">${text('wayNote')}</span></div>
<div class="wayTiles" id="wayTiles"></div>
</section>
<footer id="footer"></footer>
</div>
<script type="application/json" id="ledger">${serialized}</script>
<script>${CLIENT_SCRIPT}</script>
</body></html>
`;
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, page);
}
