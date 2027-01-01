// The comparison itself: thousands of writings on holo and on Mermaid, and what differs between the two (compare.mjs runs it).
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { holoReads } from './holo-reading.mjs';
import { whyKnown } from './known-differences.mjs';
import { installMermaid, loadMermaid, nodeAskedIn } from './mermaid-packages.mjs';
import { mermaidReader } from './mermaid-reading.mjs';
import { SAMPLES } from './samples.mjs';
import { writingName } from './writing-name.mjs';
import { WRITINGS } from './writings.mjs';

const VERSION = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;

/** The versions of Mermaid holo says it reads, in the title of its reference: `12.4.1 and 13.0.0`, with commas before the last two. */
function versionsHoloReads() {
  const reference = readFileSync(new URL('../skills/holo/references/mermaid.md', import.meta.url), 'utf8');
  const [, named] = /^# What holo reads of Mermaid (.+)$/m.exec(reference) ?? [];
  const versions = named?.split(/, | and /);
  if (!versions?.every((version) => VERSION.test(version))) {
    throw new Error('skills/holo/references/mermaid.md does not say in its title which versions of Mermaid holo reads');
  }
  return versions;
}

function readArguments(given) {
  const types = Object.keys(WRITINGS);
  const asked = given.filter((argument) => VERSION.test(argument));
  const chosen = given.filter((argument) => types.includes(argument));
  if (asked.length > 1 || chosen.length > 1 || given.some((argument) => !VERSION.test(argument) && !types.includes(argument))) {
    throw new Error(`usage: node mermaid-comparison/compare.mjs [version, as 12.4.1] [${types.join('|')}]`);
  }
  return { versions: asked.length > 0 ? asked : versionsHoloReads(), types: chosen.length > 0 ? chosen : types };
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
  writingName(type, text),
  ...(mermaid.reading === undefined ? [`  Mermaid refuses it: ${mermaid.refused}`]
    : [`  holo    ${JSON.stringify(reading)}`, `  Mermaid ${JSON.stringify(mermaid.reading)}`]),
].join('\n');

/** Prints the `known` differences of `type` under the reason of each. */
function printKnown(type, known) {
  for (const why of new Set(known.map((difference) => difference.why))) {
    console.log(`Known, not counted: ${why}`);
    known.filter((difference) => difference.why === why).forEach((difference) => console.log(written(type, difference)));
  }
}

/** Prints the writings of `type` that differ, those known for this `version` apart, then their count; gives back how many they are, without the known ones. */
async function compareType(version, type, mermaidReads) {
  const accepted = WRITINGS[type].map((text) => ({ text, reading: holoReads(type, text).reading })).filter(({ reading }) => reading !== undefined);
  const found = (await differencesOf(type, accepted, mermaidReads)).map((difference) => ({ ...difference, why: whyKnown(version, type, difference) }));
  const known = found.filter(({ why }) => why !== undefined);
  const differences = found.filter(({ why }) => why === undefined);
  const printed = PRINTED[type]?.(differences) ?? differences;
  const refused = differences.filter(({ mermaid }) => mermaid.reading === undefined).length;
  printKnown(type, known);
  for (const difference of printed) console.log(written(type, difference));
  console.log(`${type}: ${WRITINGS[type].length} writings, ${accepted.length} accepted by holo; Mermaid refuses ${refused}, shows otherwise `
    + `${differences.length - refused}${printed.length < differences.length ? ` (printed the ${printed.length} shortest)` : ''}${known.length > 0 ? `; known, not counted ${known.length}` : ''}`);
  return differences.length;
}

/** Compares holo with Mermaid `version` on the writings of `types`, printing what differs, and gives back how many writings differ. */
async function compareVersion(version, types) {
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
  for (const [index, type] of types.entries()) differences += await compareType(version, type, readers[index]);
  return differences;
}

/**
 * Compares holo with Mermaid as the arguments `given` ask, one version after the other, printing what differs, and gives back how
 * many writings differ in all of them, without the differences already known (known-differences.mjs).
 * With nothing to compare them by it throws.
 */
export async function compare(given) {
  const { versions, types } = readArguments(given);
  let differences = 0;
  for (const version of versions) differences += await compareVersion(version, types);
  return differences;
}
