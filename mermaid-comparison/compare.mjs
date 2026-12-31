// Does holo still read Mermaid as Mermaid does? Tries thousands of writings on both, and prints those holo accepts and Mermaid
// refuses or shows otherwise. From the root of the repo:
//
//   node mermaid-comparison/compare.mjs [version] [type]
//
// With no version, the one holo says it reads; with no type, all of them (writings.mjs). It gets Mermaid by itself, out of the repo
// (mermaid-packages.mjs). It ends with 0 when there is no difference, 1 when there is one, 2 when it could not compare.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { holoReads } from './holo-reading.mjs';
import { installMermaid, loadMermaid, nodeAskedIn } from './mermaid-packages.mjs';
import { mermaidReader } from './mermaid-reading.mjs';
import { SAMPLES } from './samples.mjs';
import { WRITINGS } from './writings.mjs';

const ENDED = { same: 0, different: 1, notCompared: 2 };
const VERSION = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;

/** The version of Mermaid holo says it reads, in the title of its reference. */
function versionHoloReads() {
  const reference = readFileSync(new URL('../skills/holo/references/mermaid.md', import.meta.url), 'utf8');
  const [, version] = /^# What holo reads of Mermaid (\S+)$/m.exec(reference) ?? [];
  if (version === undefined) throw new Error('skills/holo/references/mermaid.md does not say in its title which Mermaid holo reads');
  return version;
}

function readArguments(given) {
  const types = Object.keys(WRITINGS);
  const [version = versionHoloReads(), ...otherVersions] = given.filter((argument) => VERSION.test(argument));
  const chosen = given.filter((argument) => types.includes(argument));
  if (otherVersions.length > 0 || chosen.length > 1 || given.some((argument) => !VERSION.test(argument) && !types.includes(argument))) {
    throw new Error(`usage: node mermaid-comparison/compare.mjs [version, as 12.4.1] [${types.join('|')}]`);
  }
  return { version, types: chosen.length > 0 ? chosen : types };
}

/** Holo that refuses everything would differ from Mermaid in nothing. */
function checkHolo(type) {
  const { right, wrong } = SAMPLES[type];
  const outcome = holoReads(type, right.text);
  if (!isDeepStrictEqual(outcome.reading, right.reading)) {
    throw new Error(`holo is not read, type ${type}: of ${JSON.stringify(right.text)} it gives ${JSON.stringify(outcome)}`);
  }
  if (holoReads(type, wrong.text).refused === undefined) throw new Error(`holo is not read, type ${type}: it accepts ${JSON.stringify(wrong.text)}`);
}

/** The writings of `type` holo accepts and Mermaid does not read the same: the `text`, and what each makes of it. */
async function differencesOf(type, accepted, mermaidReads) {
  const differences = [];
  for (const { text, reading } of accepted) {
    const mermaid = await mermaidReads(text);
    // As JSON, where -0 and 0 are one number, as in a drawing.
    if (JSON.stringify(mermaid.reading) !== JSON.stringify(reading)) differences.push({ text, reading, mermaid });
  }
  return differences;
}

// The words of an emphasis are drawn at random by the thousand: the shortest say what the others do.
const PRINTED = { emphasis: (differences) => [...differences].sort((one, other) => one.text.length - other.text.length).slice(0, 20) };

const written = (type, { text, reading, mermaid }) => [
  `${type} | ${text.split('\n').join(' ⏎ ')}`,
  ...(mermaid.reading === undefined ? [`  Mermaid refuses it: ${mermaid.refused}`]
    : [`  holo    ${JSON.stringify(reading)}`, `  Mermaid ${JSON.stringify(mermaid.reading)}`]),
].join('\n');

/** Prints the writings of `type` that differ, then their count; gives back how many they are. */
async function compareType(type, mermaidReads) {
  const accepted = WRITINGS[type].map((text) => ({ text, reading: holoReads(type, text).reading })).filter(({ reading }) => reading !== undefined);
  const differences = await differencesOf(type, accepted, mermaidReads);
  const printed = PRINTED[type]?.(differences) ?? differences;
  const refused = differences.filter(({ mermaid }) => mermaid.reading === undefined).length;
  for (const difference of printed) console.log(written(type, difference));
  console.log(`${type}: ${WRITINGS[type].length} writings, ${accepted.length} accepted by holo; Mermaid refuses ${refused}, shows otherwise `
    + `${differences.length - refused}${printed.length < differences.length ? ` (printed the ${printed.length} shortest)` : ''}`);
  return differences.length;
}

async function compare(given) {
  const { version, types } = readArguments(given);
  console.log(`Mermaid ${version}`);
  const folder = installMermaid(version);
  console.log(`in ${folder}; it asks for Node ${nodeAskedIn(folder)}, this is ${process.version}`);
  const packages = await loadMermaid(folder);
  const readers = [];
  for (const type of types) {
    checkHolo(type);
    readers.push(await mermaidReader(type, packages));
  }
  let differences = 0;
  for (const [index, type] of types.entries()) differences += await compareType(type, readers[index]);
  return differences === 0 ? ENDED.same : ENDED.different;
}

try {
  process.exitCode = await compare(process.argv.slice(2));
} catch (error) {
  console.error(`Not compared: ${error.message}`);
  process.exitCode = ENDED.notCompared;
}
