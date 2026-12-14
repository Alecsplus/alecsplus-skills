// Reads a holo text, `<name>.holo.md`: markdown whose head says the drawing's sentence (`Says: …`) and its sources
// (`Sources:` and one `- …` line each), and whose one ```mermaid block, a top-to-bottom flowchart, says what is drawn.
// The prose around the block is for Claude and is not drawn. Only the part of Mermaid a holo draws is read;
// every other line of the block is a problem with its line number in the file, so nothing is drawn by half.
//
// What the block can say, one statement per line:
//   name["text"] or name[text], optionally :::kind   a thing: a card, or one of KINDS (`<br>` breaks a line;
//                                                   a final `<small>…</small>` is a card's corner word)
//   subgraph name["label"] … end                      a fence around the things declared inside; only things go inside
//   a --> b, a -.-> b, with |label| or |"label"|      a solid or a dotted arrow between two declared names
//   classDef c …, class a,b c, style a …, linkStyle 0,1 …   colours, opacity and text size, in Mermaid's own form
// Every Mermaid comment (%%) is skipped.

const KINDS = { slot: 'slot', persona: 'person', claude: 'claude', text: 'text', legend: 'legend' };
const NAME = '[A-Za-z0-9_]+';
const LABEL = '\\["([^"]*)"\\]|\\[([^\\]"]*)\\]';
const STATEMENTS = {
  header: /^flowchart\s+(?:TB|TD)$/,
  subgraph: new RegExp(`^subgraph\\s+(${NAME})\\s*(?:${LABEL})?$`),
  end: /^end$/,
  thing: new RegExp(`^(${NAME})\\s*(?:${LABEL})(?::::(${NAME}))?$`),
  arrow: new RegExp(`^(${NAME})\\s*(-->|-\\.->)\\s*(?:\\|(?:"([^"]*)"|([^|"]*))\\|)?\\s*(${NAME})$`),
  classDef: new RegExp(`^classDef\\s+(${NAME})\\s+(.+)$`),
  class: new RegExp(`^class\\s+(${NAME}(?:,${NAME})*)\\s+(${NAME})$`),
  style: new RegExp(`^style\\s+(${NAME})\\s+(.+)$`),
  linkStyle: /^linkStyle\s+(\d+(?:,\d+)*)\s+(.+)$/,
};
const COLOUR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const PROPERTIES = {
  fill: (value) => colour(value),
  stroke: (value) => colour(value),
  color: (value) => colour(value),
  opacity: (value) => (/^(0|1|0?\.\d+|1\.0+)$/.test(value) ? Math.round(Number(value) * 100) : undefined),
  'font-size': (value) => (/^\d+(\.\d+)?px$/.test(value) ? Number.parseFloat(value) : undefined),
};
const STYLE_NAMES = { fill: 'fill', stroke: 'stroke', color: 'color', opacity: 'opacity', 'font-size': 'fontSize' };

function colour(value) {
  const digits = COLOUR.exec(value)?.[1];
  const full = digits?.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits;
  return full === undefined ? undefined : `#${full.toLowerCase()}`;
}

const at = (line, problem) => `line ${line}: ${problem}`;

/** The words of a label, with `<br>` as a line break and a final `<small>…</small>` as its corner word. */
function wordsOf(raw, line, problems) {
  const broken = raw.replace(/<br\s*\/?>/gi, '\n');
  const corner = /<small>([^<]*)<\/small>$/.exec(broken);
  const text = corner ? broken.slice(0, corner.index).replace(/\n$/, '') : broken;
  if (/<\/?[a-z][^>]*>/i.test(text)) problems.push(at(line, 'a label holds words, <br> and a final <small> corner word; no other tag'));
  return { text, corner: corner?.[1] };
}

/** The properties of a classDef, style or linkStyle, by their name in a holo; a property holo does not read is a problem. */
function propertiesOf(list, line, problems) {
  const style = {};
  for (const pair of list.split(',').map((written) => written.trim())) {
    const [key, value = ''] = pair.split(':').map((part) => part.trim());
    const read = PROPERTIES[key]?.(value);
    if (!(key in PROPERTIES)) problems.push(at(line, `holo does not draw "${key}"; it reads ${Object.keys(PROPERTIES).join(', ')}`));
    else if (read === undefined) problems.push(at(line, `"${pair}": colours are #rgb or #rrggbb, opacity goes from 0 to 1, font-size is in px`));
    else style[STYLE_NAMES[key]] = read;
  }
  return style;
}

function headOf(lines) {
  const says = lines.map((line) => /^Says:\s*(.*)$/.exec(line)?.[1]).find((sentence) => sentence !== undefined);
  const sourcesAt = lines.findIndex((line) => /^Sources:\s*$/.test(line));
  const listed = sourcesAt < 0 ? [] : lines.slice(sourcesAt + 1).map((line) => /^- (.*)$/.exec(line)?.[1]);
  const end = listed.indexOf(undefined);
  return { says, sources: sourcesAt < 0 ? undefined : listed.slice(0, end < 0 ? listed.length : end) };
}

/** Where the mermaid blocks are: the line that opens each, and its first and last line inside, counted from 0. */
function blocksOf(lines, problems) {
  const blocks = [];
  let open;
  lines.forEach((line, index) => {
    if (open === undefined && /^```mermaid\s*$/.test(line)) open = index;
    else if (open !== undefined && /^```\s*$/.test(line)) {
      blocks.push({ opening: open, first: open + 1, last: index - 1 });
      open = undefined;
    }
  });
  if (open !== undefined) problems.push(at(open + 1, 'the mermaid block has no closing ```'));
  if (blocks.length === 0 && open === undefined) problems.push('no ```mermaid block: the drawing is written in one');
  blocks.slice(1).forEach(({ opening }) => problems.push(at(opening + 1, 'a second mermaid block: one text draws one holo, a second idea is a second text (ONE_HOLO)')));
  return blocks;
}

/** The statements of the block, one per line, as they are written; the problems of their form. */
function statementsOf(lines, { first, last }, problems) {
  const statements = [];
  const inside = [];
  const written = Array.from({ length: last - first + 1 }, (_, offset) => ({ line: first + offset + 1, text: lines[first + offset].trim() }))
    .filter(({ text }) => text !== '' && !text.startsWith('%%'));
  const startsWithHeader = written.length > 0 && STATEMENTS.header.test(written[0].text);
  if (written.length > 0 && !startsWithHeader) problems.push(at(written[0].line, 'the block starts with "flowchart TB": holo draws top to bottom'));
  for (const { line, text } of startsWithHeader ? written.slice(1) : written) {
    const [kind, match] = Object.entries(STATEMENTS).map(([name, form]) => [name, form.exec(text)]).find(([, found]) => found) ?? [];
    if (kind === undefined || kind === 'header') problems.push(at(line, `holo does not read "${text}"`));
    else if (inside.length > 0 && !['subgraph', 'end', 'thing'].includes(kind)) {
      problems.push(at(line, 'a subgraph holds only things; write this line after the end of every subgraph'));
    } else if (kind === 'end' && inside.length === 0) problems.push(at(line, '"end" closes no subgraph'));
    else {
      statements.push({ kind, match, line, parent: inside.at(-1)?.name ?? null });
      if (kind === 'subgraph') inside.push({ name: match[1], line });
      if (kind === 'end') inside.pop();
    }
  }
  inside.forEach(({ name, line }) => problems.push(at(line, `subgraph "${name}" has no end`)));
  return statements;
}

/** Each name declared once, as a thing or a fence; a second declaration that says something else is a problem. */
function declarationsOf(statements, problems) {
  const declared = new Map();
  for (const { kind, match, line, parent } of statements.filter(({ kind }) => kind === 'thing' || kind === 'subgraph')) {
    const fence = kind === 'subgraph';
    const raw = match[2] ?? match[3] ?? match[1];
    const thing = { name: match[1], ...wordsOf(raw, line, problems), parent, line, fence, declaredClass: fence ? undefined : match[4] };
    const before = declared.get(thing.name);
    const same = before && ['text', 'corner', 'parent', 'fence', 'declaredClass'].every((field) => before[field] === thing[field]);
    if (before && !same) problems.push(at(line, `"${thing.name}" is declared again, differently from line ${before.line}: one name, one thing`));
    if (!before) declared.set(thing.name, thing);
  }
  return declared;
}

function arrowsOf(statements, declared, problems) {
  return statements.filter(({ kind }) => kind === 'arrow').map(({ match, line }) => {
    const [, from, link, quoted, plain, to] = match;
    for (const name of [from, to]) {
      if (!declared.has(name)) problems.push(at(line, `the arrow names "${name}", which no thing declares`));
      else if (declared.get(name).declaredClass === 'legend') problems.push(at(line, `"${name}" is a legend entry: an arrow goes between things`));
    }
    if (from === to) problems.push(at(line, `an arrow from "${from}" to itself cannot be drawn straight`));
    const label = quoted ?? plain?.trim();
    return { from, to, dotted: link === '-.->', label: label ? wordsOf(label, line, problems).text : undefined, line };
  });
}

/** Kinds and styles from classes and styles: classDefs in the order the classes are given, then style lines, as Mermaid does. */
function styledThings(statements, declared, arrows, problems) {
  const classDefs = new Map(statements.filter(({ kind }) => kind === 'classDef')
    .map(({ match, line }) => [match[1], propertiesOf(match[2], line, problems)]));
  const classes = new Map([...declared.values()].map(({ name, declaredClass, line }) => [name, declaredClass ? [[declaredClass, line]] : []]));
  const named = (name, line, statement) => {
    const known = declared.has(name);
    if (!known) problems.push(at(line, `${statement} names "${name}", which no thing declares`));
    return known;
  };
  for (const { match, line } of statements.filter(({ kind }) => kind === 'class')) {
    match[1].split(',').filter((name) => named(name, line, 'class')).forEach((name) => classes.get(name).push([match[2], line]));
  }
  const styles = new Map();
  for (const { match, line } of statements.filter(({ kind, match, line }) => kind === 'style' && named(match[1], line, 'style'))) {
    styles.set(match[1], { ...styles.get(match[1]), ...propertiesOf(match[2], line, problems) });
  }
  for (const { match, line } of statements.filter(({ kind }) => kind === 'linkStyle')) {
    const style = propertiesOf(match[2], line, problems);
    for (const index of match[1].split(',').map(Number)) {
      if (index < arrows.length) arrows[index].color = style.stroke ?? arrows[index].color;
      else problems.push(at(line, `linkStyle ${index}, but the block has ${arrows.length} arrows, counted from 0`));
    }
  }
  return [...declared.values()].map(({ name, text, corner, parent, line, fence }) => {
    const given = classes.get(name);
    given.filter(([className]) => !(className in KINDS) && !classDefs.has(className))
      .forEach(([className, classLine]) => problems.push(at(classLine, `class "${className}" has no classDef`)));
    const kinds = [...new Set(given.map(([className]) => KINDS[className]).filter(Boolean))];
    const kind = fence ? 'fence' : kinds[0] ?? 'card';
    if (fence && kinds.length > 0) problems.push(at(line, `"${name}" is a subgraph, a fence: it takes no ${kinds.join(' or ')} class`));
    if (!fence && kinds.length > 1) problems.push(at(line, `"${name}" is given two kinds of mark: ${kinds.join(' and ')}`));
    if (corner !== undefined && kind !== 'card') problems.push(at(line, `"${name}" is a ${kind}: only a card has a corner word`));
    if (kind === 'legend' && parent !== null) problems.push(at(line, `"${name}" is a legend entry inside the fence "${parent}": a legend belongs to the drawing, not to a fence`));
    const style = Object.assign({}, ...given.map(([className]) => classDefs.get(className)), styles.get(name));
    return { name, kind, text, corner, parent, style };
  });
}

/**
 * What a holo text draws: `{ says, sources, things, arrows, problems }`.
 * A thing is `{ name, kind, text, corner, parent, style }`, in the order the block declares it, with kind one of
 * card, slot, person, claude, text, legend, fence and parent the name of its fence or null; its style has the
 * fill, stroke, color, opacity (0–100) and fontSize the block gives it. An arrow is `{ from, to, dotted, label, color }`,
 * in the order the block writes them. The text is drawn only when `problems` is empty: each says the line to fix.
 */
export function readHoloText(markdown) {
  const lines = markdown.split('\n');
  const problems = [];
  const [block] = blocksOf(lines, problems);
  const { says, sources } = headOf(block ? lines.slice(0, block.first) : lines);
  const statements = block ? statementsOf(lines, block, problems) : [];
  const declared = declarationsOf(statements, problems);
  const arrows = arrowsOf(statements, declared, problems);
  const things = styledThings(statements, declared, arrows, problems);
  return { says, sources, things, arrows: arrows.map(({ line, ...arrow }) => arrow), problems };
}
