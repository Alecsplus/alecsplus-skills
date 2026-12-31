// The command `node report.mjs <options>`: the work is in report-command.mjs, which the tests can also run in their own process.
import { reportCommand } from './report-command.mjs';

const { output, status } = await reportCommand(process.argv.slice(2));
process.stdout.write(`${output}\n`);
process.exitCode = status;
