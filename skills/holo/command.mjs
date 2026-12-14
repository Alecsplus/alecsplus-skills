import { existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Whether the module at `moduleUrl` (`import.meta.url`) is the file Node was launched on, also through a symlink: Node 18 has no `import.meta.main`. */
export function isLaunchedAsCommand(moduleUrl) {
  const launchedPath = process.argv[1];
  return launchedPath !== undefined && existsSync(launchedPath) && realpathSync(launchedPath) === fileURLToPath(moduleUrl);
}
