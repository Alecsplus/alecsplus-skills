// What the Mermaid at hand reads of a writing. Mermaid changes how it is asked: of the ways known here, the one that reads the samples
// of a type is the one used, so a Mermaid nobody has tried yet is either read well or said to be unreadable.
import { isDeepStrictEqual } from 'node:util';
import { DRAWING_READINGS } from './drawing-reading.mjs';
import { MERMAID_12 } from './mermaid-12.mjs';
import { MERMAID_13 } from './mermaid-13.mjs';
import { SAMPLES } from './samples.mjs';
import { brokenOn } from './writing-name.mjs';

const WAYS = [MERMAID_12, MERMAID_13];

/** What Mermaid makes of `text`: why it is `refused`, or the `page` that holds its drawing. */
async function draw(mermaid, text) {
  try {
    const { svg } = await mermaid.render('drawing', text);
    document.body.innerHTML = svg;
    return { page: document.body };
  } catch (error) {
    return { refused: String(error.message).split('\n')[0] };
  }
}

const drawingReader = (way, type, mermaid) => async (text) => {
  const { refused, page } = await draw(mermaid, text);
  return page === undefined ? { refused } : { reading: DRAWING_READINGS[type](page, await way.structureOf(mermaid, type, text)) };
};

// Too many to draw one by one: only the reader of Markdown is asked, on the words of the state.
const emphasisReader = (findsEmphasis) => async (text) => ({ reading: { emphasis: findsEmphasis(/"(.*)"/.exec(text)[1]) } });

const readerWith = async (way, type, { mermaid, importOfMermaid }) => (type === 'emphasis'
  ? emphasisReader(await way.emphasisFinder(importOfMermaid))
  : drawingReader(way, type, mermaid));

/** `reads`, which says on which writing it breaks, when it does. */
const sayingWhereItBreaks = (type, reads) => async (text) => {
  try {
    return await reads(text);
  } catch (error) {
    throw brokenOn('the reading of Mermaid', type, text, error);
  }
};

/** What `reads` gets wrong of the samples of `type`, if anything. */
async function problemOnSamples(type, reads) {
  const problems = [];
  for (const { text, reading } of Object.values(SAMPLES[type])) {
    const outcome = await reads(text);
    if (!isDeepStrictEqual(outcome.reading, reading)) problems.push(`of ${JSON.stringify(text)} it gives ${JSON.stringify(outcome)}`);
  }
  return problems[0];
}

/** The reader `way` makes for `type`, or the `problem` it has on the samples. */
async function attempt(way, type, packages) {
  try {
    const reads = sayingWhereItBreaks(type, await readerWith(way, type, packages));
    const problem = await problemOnSamples(type, reads);
    return problem === undefined ? { reads } : { problem };
  } catch (error) {
    return { problem: error.message.split('\n')[0] };
  }
}

/**
 * The function that says what the Mermaid of `packages` makes of a text of `type`: why it is `refused`, or its `reading`, in the
 * same shape as what holo reads (holo-reading.mjs). With no way that reads the samples there is nothing to compare: it throws.
 */
export async function mermaidReader(type, packages) {
  const problems = [];
  let found;
  for (const way of WAYS) {
    if (found === undefined) {
      const { reads, problem } = await attempt(way, type, packages);
      if (reads === undefined) problems.push(`${way.name}: ${problem}`);
      found = reads;
    }
  }
  if (found === undefined) throw new Error(`this Mermaid is not read, type ${type}\n  ${problems.join('\n  ')}`);
  return found;
}
