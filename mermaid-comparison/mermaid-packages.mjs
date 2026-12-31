// Mermaid itself, of the version asked for, ready to draw in Node. Its packages go in a folder of the system for what is temporary,
// one for each version: up to 220 MB that whoever uses the skill never needs.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Puts the packages of Mermaid `version` in their folder, and gives it back. npm asks the network only for what is not there yet. */
export function installMermaid(version) {
  const folder = join(tmpdir(), `mermaid-comparison-${version}`);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ private: true, dependencies: { mermaid: version, jsdom: '24.1.3' } }));
  const { status, error, stderr } = spawnSync(
    'npm', ['install', '--prefix', folder, '--ignore-scripts', '--no-audit', '--no-fund', '--fetch-retries=1'], { encoding: 'utf8' },
  );
  if (status !== 0) {
    const said = error?.message ?? stderr.trim().split('\n').slice(0, 4).join('\n  ');
    throw new Error(`npm did not get mermaid@${version} in ${folder}:\n  ${said}`);
  }
  return folder;
}

/** What Node the Mermaid in `folder` asks for. It may run on an older one too: whether it does, the samples say (mermaid-reading.mjs). */
export const nodeAskedIn = (folder) => JSON.parse(readFileSync(join(folder, 'node_modules/mermaid/package.json'), 'utf8')).engines?.node ?? 'of any version';

const importerFrom = (file) => (name) => import(pathToFileURL(createRequire(file).resolve(name)).href);

/** Gives Mermaid the page it looks for when it is imported. The page has no real letters: every text is as wide as it is told here. */
function openPage({ JSDOM }) {
  const { window } = new JSDOM('<!DOCTYPE html><body></body>');
  Object.assign(globalThis, { window, document: window.document });
  globalThis.CSSStyleSheet = window.CSSStyleSheet ?? class { cssRules = []; replaceSync() {} insertRule() {} };
  window.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 50, height: 20 });
  window.SVGElement.prototype.getComputedTextLength = () => 50;
  // Next to nothing, so that no line is broken for its width; with nothing at all, Mermaid 13 does not draw the words of an arrow.
  window.HTMLCanvasElement.prototype.getContext = () => ({ measureText: () => ({ width: 0.01 }) });
}

/** The Mermaid in `folder`, and `importOfMermaid`, which imports a package as Mermaid does: the one Mermaid itself uses. */
export async function loadMermaid(folder) {
  const importInstalled = importerFrom(join(folder, 'package.json'));
  openPage((await importInstalled('jsdom')).default);
  const { default: mermaid } = await importInstalled('mermaid');
  mermaid.initialize({ startOnLoad: false });
  return { mermaid, importOfMermaid: importerFrom(join(folder, 'node_modules/mermaid/package.json')) };
}
