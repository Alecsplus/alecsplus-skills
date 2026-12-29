// The command and its texts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { assistant, reportPath, run, setup } from './report-for-tests.mjs';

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

test('a plugin.json that cannot be read stops the command and is named', () => {
  [null, '{ "version": '].forEach((content) => {
    const { root } = setup();
    const scripts = join(root, 'plugin', 'skills', 'the-way', 'the-way-report');
    const manifest = join(root, 'plugin', '.claude-plugin', 'plugin.json');
    cpSync(dirname(reportPath), scripts, { recursive: true });
    mkdirSync(dirname(manifest), { recursive: true });
    if (content !== null) {
      writeFileSync(manifest, content);
    }
    assert.throws(() => execFileSync('node', [join(scripts, 'report.mjs'), '--print-texts'], { encoding: 'utf8', stdio: 'pipe' }),
      (error) => error.stderr.includes(`Cannot read ${manifest}: `));
  });
});

test('a texts.json that cannot be read stops the command and is named', () => {
  const fixture = setup();
  const textsPath = join(fixture.root, 'texts.json');
  writeFileSync(fixture.transcript, `${JSON.stringify(assistant('Principi: SIMPLE → z', new Date().toISOString()))}\n`);
  writeFileSync(textsPath, '{ "_version": ');
  assert.throws(() => run(fixture, ['--texts', textsPath]), (error) => error.stderr.includes(`Cannot read ${textsPath}: `));
});

test('a days.json that cannot be read stops the command and is named, and stays as it was', () => {
  const fixture = setup();
  writeFileSync(fixture.transcript, `${JSON.stringify(assistant('Principi: SIMPLE → z', new Date().toISOString()))}\n`);
  run(fixture);
  const ledgerPath = join(fixture.root, 'data', 'days.json');
  writeFileSync(ledgerPath, '{ "version": ');
  assert.throws(() => run(fixture), (error) => error.stderr.includes(`Cannot read ${ledgerPath}: `));
  assert.equal(readFileSync(ledgerPath, 'utf8'), '{ "version": ');
});

test('nothing to measure without any principles file', () => {
  const fixture = setup();
  assert.throws(() => execFileSync('node', [reportPath, '--way', 'none', '--global', 'none', '--no-open', '--data-dir', join(fixture.root, 'data'), '--projects-dir', fixture.projectsDirectory], { encoding: 'utf8', stdio: 'pipe' }), /status 1|Command failed/);
});
