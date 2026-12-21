import { existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Whether the module at `moduleUrl` (`import.meta.url`) is the file Node was launched on, also through a symlink: Node 18 has no `import.meta.main`. */
export function isLaunchedAsCommand(moduleUrl) {
  const launchedPath = process.argv[1];
  return launchedPath !== undefined && existsSync(launchedPath) && realpathSync(launchedPath) === fileURLToPath(moduleUrl);
}

/**
 * What a command meets of the process around it, `{ directory, environment, stdout, stderr }`: the directory it is launched in, the
 * environment it reads (`PATH`, `HOLO_BROWSER`) and its two outputs, each a function that takes a text. A command that takes it as an
 * argument can be given another by whoever runs it in the same process.
 */
export function processSurroundings() {
  return {
    directory: process.cwd(),
    environment: process.env,
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  };
}
