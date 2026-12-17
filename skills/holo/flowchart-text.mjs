// The reader of a flowchart block of a holo text: from the lines of the block it gives its things, its arrows and its
// problems; the drawer (flowchart.mjs) places and draws what it gives.
//
// A flowchart is top-to-bottom: the part of Mermaid a holo draws of one. Every other line of the block is a problem with
// its line number in the file, so nothing is drawn by half.
//
// What the block can say, one statement per line:
//   name["text"] or name[text], optionally :::kind   a thing: a card, or one of KINDS (`<br>` breaks a line;
//                                                   a final `<small>…</small>` is a card's corner word); name{…}, name[(…)]
//                                                   and name@{ shape: …, label: "…" } give it the shape the form says
//                                                   (flowchart-nodes.mjs)
//   subgraph name["label"] … end                      a fence around the things declared inside; only things go inside
//   a --> b, a -.-> b, a --- b, a <--> b, a --x b, a ==> b, with |label| or |"label"|
//                                                   a link between two declared names (flowchart-links.mjs)
//   classDef c …, class a,b c, style a …, linkStyle 0,1 …   colours, opacity and text size, in Mermaid's own form

import { NODE_READS, nodeOf } from './flowchart-nodes.mjs';
import { ANY_LINK, LINKS, LINK_READS, READ_LINK, problemOfUnreadLink } from './flowchart-links.mjs';
import { at } from './problem-at.mjs';

const KINDS = { slot: 'slot', persona: 'person', claude: 'claude', text: 'text', legend: 'legend' };
const NAME = '[A-Za-z0-9_]+';
const LABEL = '\\["([^"]*)"\\]|\\[([^\\]"]*)\\]';
const LINK_LABEL = '(?:\\|(?:"([^"]*)"|([^|"]*))\\|)?';
// The statements of a link: each link the table reads is a construct of its own (`LINK_READS`), and a link it does not read is refused.
const LINK_STATEMENTS = ['arrow', 'refusedLink'];
const STATEMENTS = {
  header: /^flowchart\s+(?:TB|TD)$/,
  subgraph: new RegExp(`^subgraph\\s+(${NAME})\\s*(?:${LABEL})?$`),
  end: /^end$/,
  thing: new RegExp(`^(${NAME})\\s*([\\[({>@].*?)(?::::(${NAME}))?$`),
  arrow: new RegExp(`^(${NAME})\\s*(${READ_LINK})\\s*${LINK_LABEL}\\s*(${NAME})$`),
  refusedLink: new RegExp(`^(${NAME})\\s*(${ANY_LINK})\\s*${LINK_LABEL}\\s*(${NAME})$`),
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
/** What this reader reads, by the name of the construct, as the form of a line of it (the proof gives each an example). */
export const FLOWCHART_READS = {
  ...Object.fromEntries(Object.entries(STATEMENTS).filter(([name]) => !LINK_STATEMENTS.includes(name)).map(([name, form]) => [`statement ${name}`, form])),
  ...LINK_READS,
  ...NODE_READS,
  ...Object.fromEntries(Object.keys(KINDS).map((name) => [`mark :::${name}`, new RegExp(`:::${name}$`)])),
  ...Object.fromEntries(Object.keys(PROPERTIES).map((name) => [`property ${name}`, new RegExp(`(?:^|[\\s,])${name}:`)])),
};

const STYLE_NAMES = { fill: 'fill', stroke: 'stroke', color: 'color', opacity: 'opacity', 'font-size': 'fontSize' };

function colour(value) {
  const digits = COLOUR.exec(value)?.[1];
  const full = digits?.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits;
  return full === undefined ? undefined : `#${full.toLowerCase()}`;
}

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

/** The statements of the block, one per line, as they are written; the problems of their form. */
function statementsOf(written, problems) {
  const statements = [];
  const inside = [];
  const startsWithHeader = written.length > 0 && STATEMENTS.header.test(written[0].text);
  if (written.length > 0 && !startsWithHeader) problems.push(at(written[0].line, 'the block starts with "flowchart TB": holo draws top to bottom'));
  for (const { line, text } of startsWithHeader ? written.slice(1) : written) {
    const [kind, match] = Object.entries(STATEMENTS).map(([name, form]) => [name, form.exec(text)]).find(([, found]) => found) ?? [];
    const node = kind === 'thing' ? nodeOf(match[2], text) : undefined;
    if (kind === 'refusedLink') problems.push(at(line, problemOfUnreadLink(match[2])));
    else if (kind === undefined || kind === 'header') problems.push(at(line, `holo does not read "${text}"`));
    else if (inside.length > 0 && !['subgraph', 'end', 'thing'].includes(kind)) {
      problems.push(at(line, 'a subgraph holds only things; write this line after the end of every subgraph'));
    } else if (kind === 'end' && inside.length === 0) problems.push(at(line, '"end" closes no subgraph'));
    else if (node?.problem !== undefined) problems.push(at(line, node.problem));
    else {
      statements.push({ kind, match, line, parent: inside.at(-1)?.name ?? null, node });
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
  for (const { kind, match, line, parent, node } of statements.filter(({ kind }) => kind === 'thing' || kind === 'subgraph')) {
    const fence = kind === 'subgraph';
    const raw = fence ? match[2] ?? match[3] ?? match[1] : node.words;
    const { shape, kind: madeKind } = node ?? {};
    const thing = { name: match[1], ...wordsOf(raw, line, problems), parent, line, fence, declaredClass: fence ? undefined : match[3], shape, madeKind };
    const before = declared.get(thing.name);
    const same = before && ['text', 'corner', 'parent', 'fence', 'declaredClass', 'shape', 'madeKind'].every((field) => before[field] === thing[field]);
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
    const { stroke, start, end } = LINKS[link];
    return { from, to, stroke, start, end, label: label ? wordsOf(label, line, problems).text : undefined, line };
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
  return [...declared.values()].map(({ name, text, corner, parent, line, fence, shape, madeKind }) => {
    const given = classes.get(name);
    given.filter(([className]) => !(className in KINDS) && !classDefs.has(className))
      .forEach(([className, classLine]) => problems.push(at(classLine, `class "${className}" has no classDef`)));
    const kinds = [...new Set([madeKind, ...given.map(([className]) => KINDS[className])].filter(Boolean))];
    const kind = fence ? 'fence' : kinds[0] ?? 'card';
    if (fence && kinds.length > 0) problems.push(at(line, `"${name}" is a subgraph, a fence: it takes no ${kinds.join(' or ')} class`));
    if (!fence && kinds.length > 1) problems.push(at(line, `"${name}" is given two kinds of mark: ${kinds.join(' and ')}`));
    if (corner !== undefined && kind !== 'card') problems.push(at(line, `"${name}" is a ${kind}: only a card has a corner word`));
    if (shape !== undefined && kind !== 'card') problems.push(at(line, `"${name}" is a ${kind}: only a card has a shape`));
    if (shape !== undefined && corner !== undefined && kind === 'card') problems.push(at(line, `"${name}" is a ${shape}: only a card with no shape has a corner word`));
    if (kind === 'legend' && parent !== null) problems.push(at(line, `"${name}" is a legend entry inside the fence "${parent}": a legend belongs to the drawing, not to a fence`));
    const style = Object.assign({}, ...given.map(([className]) => classDefs.get(className)), styles.get(name));
    return { name, kind, text, corner, parent, style, ...(shape === undefined ? {} : { shape }) };
  });
}


/**
 * What a flowchart block says, from its `written` lines (`{ line, text }`: the line in the file and its trimmed words, with
 * no blank line and no comment): `{ things, arrows, problems }`.
 * A thing is `{ name, kind, text, corner, parent, style }`, in the order the block declares it, with kind one of
 * card, slot, person, claude, text, legend, fence and parent the name of its fence or null; a card of a shape (flowchart-nodes.mjs)
 * also has `shape`, one of diamond, cylinder, document, cloud; its style has the
 * fill, stroke, color, opacity (0–100) and fontSize the block gives it. An arrow is `{ from, to, stroke, start, end, label, color }`, its `stroke` solid, dotted or thick and `start` and `end` what stands at
 * each end (null, 'arrow' or 'cross'),
 * in the order the block writes them. Every name of a thing is as `named` calls it (itself, by default); the problems
 * say the names as written. The block is drawn only when `problems` is empty: each says the line to fix.
 */
export function readFlowchart(written, named = (name) => name) {
  const problems = [];
  const statements = statementsOf(written, problems);
  const declared = declarationsOf(statements, problems);
  const arrows = arrowsOf(statements, declared, problems);
  const things = styledThings(statements, declared, arrows, problems);
  return {
    things: things.map((thing) => ({ ...thing, name: named(thing.name), parent: thing.parent === null ? null : named(thing.parent) })),
    arrows: arrows.map(({ line, ...arrow }) => ({ ...arrow, from: named(arrow.from), to: named(arrow.to) })),
    problems,
  };
}
