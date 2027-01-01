// Does holo still read Mermaid as Mermaid does? Tries thousands of writings on both, and prints those holo accepts and Mermaid
// refuses or shows otherwise. From the root of the repo:
//
//   node mermaid-comparison/compare.mjs [version] [type]
//
// With no version, each one holo says it reads, one after the other; with no type, all of them (writings.mjs). It gets Mermaid by
// itself, out of the repo (mermaid-packages.mjs). It ends with 0 when there is no difference, 1 when there is one, 2 when it could
// not compare; those already known (known-differences.mjs) it prints apart, and does not count.
//
// Nothing is imported at the top: an import that fails there would end the program with 1, before any line of it has run.

const ENDED = { same: 0, different: 1, notCompared: 2 };

function endNotCompared(error) {
  console.error(`Not compared: ${error.message}`);
  process.exit(ENDED.notCompared);
}

// What is thrown outside of what is awaited here, as by a timer of Mermaid, would end the program with 1 too.
process.on('uncaughtException', endNotCompared);

try {
  const { compare } = await import('./holo-against-mermaid.mjs');
  const differences = await compare(process.argv.slice(2));
  process.exitCode = differences === 0 ? ENDED.same : ENDED.different;
} catch (error) {
  endNotCompared(error);
}
