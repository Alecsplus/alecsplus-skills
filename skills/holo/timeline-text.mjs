// The reader of a timeline block of a holo text: from the lines of the block it gives its title, its sections and its
// moments, each with its events, in the order written, and its problems; the drawer (timeline.mjs) places and draws what it
// gives.
//
// A timeline is moments in a row, each with the events that happened in it, the moments grouped in sections. Every other line
// of the block is a problem with its line number in the file, so nothing is drawn by half.
//
// What the block can say, one statement per line:
//   title words                 the title of the timeline
//   section words               a section: the moments that come after it, up to the next section
//   moment : event              a moment with its event; moment : event : event, a moment with more events
//   : event                     one more event (or more, : event : event) for the moment above, in the same section
// As in Mermaid, title and section are read with any capital letters, and an event begins at a ":" with a space after it: any other ":"
// is part of the words of an event or of the title (`z : at 10:30`), and is refused in a moment and in a section, where Mermaid does not read it.
// A moment is written with at least one event; a section with at least one moment, and once a block has a section every moment is in one,
// since Mermaid does not draw the moments above the first. The name of a moment, which a --move says,
// is its words as the page names them (`named`), and a name of a thing holds no dot (holo-text.mjs): the words of a moment hold none. Accessibility words
// (accTitle, accDescr), a direction and every other statement are refused, each with the line and why, until a holo of ours asks for one.

import { problemInMoment, problemInTimeline } from './interpreted-words.mjs';
import { isTakenInTimeline, takenInTimelineSaid } from './mermaid-words.mjs';
import { at } from './problem-at.mjs';

const HEADER = /^timeline$/;
const STATEMENTS = {
  title: /^title(?:\s+(.*))?$/i,
  section: /^section(?!\s:)(?:\s+(.*))?$/i,
  accessibility: /^(?:acc(?:Title|Descr)\s*(?::|$)|accDescr\s*\{)/i,
  continuation: /^:/,
};
const EVENT_START = /:(?=\s|$)/;
const NO_MOMENT = 'an event with no moment above it: write it after the moment it belongs to, in the same section';

/** What this reader reads, by the name of the construct, as the form of a line of it (the proof gives each an example). */
export const TIMELINE_READS = {
  'statement header': HEADER,
  'statement title': /^title\s/i,
  'statement section': /^section\s/i,
  'statement moment': /^[^:]+:\s+\S/,
  'moment with more events': /^[^:]+:\s.+:\s/,
  'statement event continuing a moment': /^:\s+\S/,
};

// What is wrong with words only because of where a timeline has them, by the place: undefined for words that can stand there.
const THERE = {
  title: () => undefined,
  section: (words) => (words.includes(':') ? 'the name of a section holds no ":", which Mermaid does not read there: write the name without it' : undefined),
  moment: (words) => (words.includes(':')
    ? `"${words}" holds a ":" with no space after it, which Mermaid does not read there: write a space after it where an event begins, or the moment without it`
    : isTakenInTimeline(words) ? takenInTimelineSaid(words)
      : words.includes('.') ? `"${words}" holds a ".": a name of a thing holds no dot` : undefined),
  event: (words) => (EVENT_START.test(words) ? 'another event begins at a ":" with a space after it: write the words without it' : undefined),
};

/** The problem of the words `words` of a statement `kind`, the title or a section: none for words that are read. */
const wordsProblem = (kind, words) => (words === undefined || words === '' ? `${kind} needs its words`
  : THERE[kind](words) ?? problemInTimeline(words, { problemThere: THERE[kind] }));

/** The problem of the words `first` of a line before its first event, the name of a moment: none for words that are read, nor for no words. */
const momentProblem = (first) => THERE.moment(first) ?? problemInMoment(first, { problemThere: THERE.moment });

/** The problem of the `events` of a line that begins with the words `first`: none for events that are read. */
const eventsProblem = (first, events) => (events.length === 0 ? `a moment needs an event: write "${first} : what happened"`
  : events.includes('') ? 'an event needs its words' : events.map((event) => problemInTimeline(event, { problemThere: THERE.event })).find(Boolean));

/**
 * What a timeline block says, from its `written` lines (`{ line, text }`), each name as `named` gives it: `{ title, sections, moments, problems }`.
 * A section is `{ name, text }`, a moment `{ name, text, section, events }` (`section` the name of its section, none in a block with no section),
 * `events` the words of each. The block is drawn only when `problems` is empty: each says the line to fix.
 */
export function readTimeline(written, named) {
  const [opening, ...rest] = written;
  const found = [];
  const problem = (line, words) => found.push({ line, words });
  if (!HEADER.test(opening.text)) problem(opening.line, `holo does not read "${opening.text}": the block opens with timeline alone`);
  const names = new Map();
  const sections = [];
  const moments = [];
  let title;
  let section;
  let last;
  const closeSection = () => {
    if (section !== undefined && !section.failed && section.moments === 0) problem(section.line, `the section "${section.text}" has no moment: write one under it, or take it away`);
  };
  const claim = (kind, text, line) => {
    const first = names.get(text);
    if (first === undefined) names.set(text, { kind, line });
    return first === undefined ? undefined
      : `"${text}" is a ${first.kind === kind ? `${kind} twice: the first` : `${first.kind} and a ${kind}: the ${first.kind}`} is on line ${first.line}`;
  };
  for (const { line, text } of rest) {
    const [kind, match] = Object.entries(STATEMENTS).map(([name, form]) => [name, form.exec(text)]).find(([, found]) => found) ?? [];
    if (kind === 'title') {
      const words = match[1]?.trim();
      const said = wordsProblem('title', words) ?? (title === undefined ? undefined : `a second title: the first is on line ${title.line}`);
      if (said === undefined) title = { line, text: words };
      else problem(line, said);
    } else if (kind === 'section') {
      const words = match[1]?.trim();
      const said = wordsProblem('section', words) ?? claim('section', words, line);
      closeSection();
      section = { line, text: words, name: said === undefined ? named(words) : undefined, moments: 0, failed: said !== undefined };
      last = undefined;
      if (said !== undefined) problem(line, said);
      else sections.push({ name: section.name, text: words });
    } else if (kind === 'accessibility') {
      problem(line, 'accessibility words are not drawn');
    } else {
      const [first, ...events] = text.split(EVENT_START).map((part) => part.trim());
      const isContinuation = kind === 'continuation';
      const moment = isContinuation ? last : { line, text: first, name: named(first), section: section?.name, events: [] };
      const said = isContinuation && moment === undefined ? NO_MOMENT
        : momentProblem(first) ?? eventsProblem(first, events) ?? (isContinuation ? undefined : claim('moment', first, line));
      if (said !== undefined) problem(line, said);
      if (moment !== undefined && !isContinuation) {
        moments.push(moment);
        last = moment;
        if (section !== undefined) section.moments += 1;
      }
      if (moment !== undefined && said === undefined) moment.events.push(...events);
    }
  }
  closeSection();
  const firstSection = rest.find(({ text }) => STATEMENTS.section.test(text));
  const undrawn = firstSection && moments.find(({ line }) => line < firstSection.line);
  if (undrawn !== undefined) problem(undrawn.line, `Mermaid does not draw the moments above the first section: write a section line above "${undrawn.text}"`);
  if (moments.length === 0) problem(opening.line, 'the timeline has no moment: 8 oct : what happened');
  return {
    title: title?.text,
    sections,
    moments: moments.map(({ name, text: words, section: within, events }) => ({ name, text: words, section: within, events })),
    problems: found.sort((one, other) => one.line - other.line).map(({ line, words }) => at(line, words)),
  };
}
