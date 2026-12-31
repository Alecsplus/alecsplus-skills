// What the tests of the report ask of report.mjs: a project of their own with its principles files and its transcript, the command launched
// on it or run in their own process, the lines of a transcript. Used by report.test.mjs, ledger.test.mjs and dashboard.test.mjs.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reportCommand } from './report-command.mjs';

export const reportPath = fileURLToPath(new URL('./report.mjs', import.meta.url));
export const DAY = 24 * 60 * 60 * 1000;

export const assistant = (text, timestamp, stopReason = 'end_turn') => ({ type: 'assistant', timestamp, cwd: '/work/demo', message: { stop_reason: stopReason, content: [{ type: 'text', text }] } });
export const person = (text, timestamp) => ({ type: 'user', timestamp, cwd: '/work/demo', message: { content: text } });

export function setup() {
  const root = mkdtempSync(join(tmpdir(), 'report-'));
  const projectsDirectory = join(root, 'projects');
  const cwd = join(root, 'demo');
  const folder = join(projectsDirectory, cwd.replace(/[^A-Za-z0-9_]/g, '-'));
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(root, 'way.md'), '# Principles\n\n## Result\n\n**SIMPLE** — a\n\n**ONE_PLACE** — b\n\n## Work\n\n**LIGHT** — c\n\n**SIMPLE** — a\n');
  writeFileSync(join(root, 'global.md'), '## Result\n\n**CERTEZZA** — d\n\n## Work\n');
  return { root, projectsDirectory, cwd, transcript: join(folder, 'a.jsonl') };
}

const argumentsFor = (fixture, extraArguments) => ['--way', join(fixture.root, 'way.md'), '--global', join(fixture.root, 'global.md'),
  '--tie', 'the principles do not decide', '--data-dir', join(fixture.root, 'data'), '--projects-dir', fixture.projectsDirectory,
  '--cwd', fixture.cwd, '--no-open', ...extraArguments];

/** Launches the command on the project of `fixture` in a process of its own, as whoever uses it does, and gives what it printed. */
export function run(fixture, extraArguments = []) {
  return execFileSync('node', [reportPath, ...argumentsFor(fixture, extraArguments)], { encoding: 'utf8', stdio: 'pipe' });
}

/** Runs the command on the project of `fixture` in this process, much faster than `run`, and gives the text it prints. */
export async function runInProcess(fixture, extraArguments = []) {
  const { output } = await reportCommand(argumentsFor(fixture, extraArguments));
  return output;
}
