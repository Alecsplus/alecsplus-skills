// The line that opens a subgraph of a flowchart block, a fence around the things declared up to its `end`:
//   subgraph name            a fence that shows its name
//   subgraph name["words"]   a fence that shows its words; name[words] too
// Its words end at the bracket that closes them (bracketed-words.mjs), and the line is refused for the first thing in it that
// holo, or Mermaid, does not read.
import { problemOfFollowing, wordsBetween } from './bracketed-words.mjs';

const NAME = '[A-Za-z0-9_]+';

/** The form of the line, with its name and its brackets as the groups of the match. */
export const SUBGRAPH = new RegExp(`^subgraph\\s+(${NAME})\\s*(\\[.*)?$`, 'd');

/** What the line `text` of a subgraph, matched by `SUBGRAPH`, says: `{ name, words, problem }`, its words those in its brackets, or its name. */
export function subgraphOf([, name, brackets], text) {
  const title = brackets === undefined ? { words: name, after: '' } : wordsBetween(['[', ']'], brackets);
  const following = title?.after.trimStart() ?? '';
  const problem = title === undefined ? `holo does not read "${text}"` : title.problem ?? problemOfFollowing(following, text.slice(0, text.length - following.length).trimEnd());
  return { name, words: title?.words ?? name, problem };
}
