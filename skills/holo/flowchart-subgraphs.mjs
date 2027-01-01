// The line that opens a subgraph of a flowchart block, a fence around the things declared up to its `end`:
//   subgraph name            a fence that shows its name
//   subgraph name["words"]   a fence that shows its words; name[words] too
// Its words end at the bracket that closes them (bracketed-words.mjs), and the line is refused for the first thing in it that
// holo, or Mermaid, does not read. A line that is refused opens its subgraph all the same: the `end` after it closes that one.
import { problemOfFollowing, wordsBetween } from './bracketed-words.mjs';
import { LINK_BODY } from './flowchart-links.mjs';

const NAME = '[A-Za-z0-9_]+';

/**
 * The form of the line, with its name and what is written after it as the groups of the match; one with no name that is read
 * has all that is written as the second. Before a link or "&", `subgraph` is not the start of one but a name in a row of links.
 */
export const SUBGRAPH = new RegExp(`^subgraph(?:\\s+(?!\\s*(?:<?${LINK_BODY}|&))(?:(${NAME})(?=\\s*(?:[\\[{(>@:]|$)))?\\s*(.*))?$`, 'd');

const EXAMPLE = 'subgraph name["words"]';

/** What is wrong with the name of a subgraph written as `written`. */
const problemOfName = (written) => (written === '' ? `a subgraph needs its name: ${EXAMPLE}`
  : `holo does not read "${written}" as the name of a subgraph: a name has only letters, digits and "_", and its words stand after it, as in ${EXAMPLE}`);

/** What is wrong with the brackets of the subgraph `name` on its line `text`, `title` being what stands in them and after them. */
function problemOfTitle(name, title, text) {
  const following = title?.after.trimStart() ?? '';
  const declared = text.slice(0, text.length - following.length).trimEnd();
  return title === undefined ? `holo does not read "${text}"`
    : title.words === '' ? `Mermaid does not read "${declared}", with nothing between its brackets: write subgraph ${name}, which shows its name, or subgraph ${name}[" "]`
      : title.problem ?? problemOfFollowing(following, declared);
}

/**
 * What the line `text` of a subgraph, matched by `SUBGRAPH`, says: `{ name, words, places, problem }`, its words those in its
 * brackets, with their places (bracketed-words.mjs), or its name. With no name that is read, `name` is undefined and `words`
 * what stands in its place.
 */
export function subgraphOf([, name, after = ''], text) {
  const title = after.startsWith('[') ? wordsBetween(['[', ']'], after) : undefined;
  const problem = name === undefined || !/^(?:\[|$)/.test(after) ? problemOfName(`${name ?? ''}${after}`)
    : after === '' ? undefined : problemOfTitle(name, title, text);
  return { name, words: title?.words ?? name ?? after, places: title?.places, problem };
}
