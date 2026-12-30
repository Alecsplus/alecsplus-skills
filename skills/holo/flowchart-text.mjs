// The reader of a flowchart block of a holo text: from the lines of the block it gives its things, its arrows and its
// problems; the drawer (flowchart.mjs) places and draws what it gives.
//
// What the part of Mermaid a holo draws of a flowchart can say; every other line of the block is a problem with its line
// number in the file, so nothing is drawn by half.
//
// What the block can say, one statement per line, after `flowchart` and its direction (TB, TD, BT, LR or RL: directions.mjs):
//   name["text"] or name[text], optionally :::class  a thing: a card, or what one of CLASSES makes of it (`<br>` breaks a
//                                                   line; a final `<small>…</small>` is a card's corner word; with only
//                                                   spaces for words it is a segment, a stretch of a bar); name{…}, name[(…)]
//                                                   and name@{ shape: …, label: "…" } give it the shape the form says,
//                                                   or make it a figure (flowchart-nodes.mjs), and the last takes no :::
//   subgraph name["label"] … end                      a fence around the things declared inside; only things go inside,
//                                                   and `direction` with TB, BT, LR or RL, the direction of what it holds
//   a --> b, a -.-> b, a --- b, a <--> b, a --x b, a ==> b, with |label| or |"label"|
//                                                   a link between two declared names (flowchart-links.mjs)
//   classDef c …, class a,b c, style a …, linkStyle 0,1 …   colours, opacity and text size, in Mermaid's own form
// A name of a thing, a subgraph or a class that Mermaid takes for a word of its own where it is written is a problem too
// (mermaid-words.mjs), and so is every other writing Mermaid does not read, or reads as something else: each is refused with
// what to write instead.

import { FIGURE_CLASSES, NODE_READS, NODE_SHAPES, figureMade, nodeOf, unknownClassSaid } from './flowchart-nodes.mjs';
import { figureNamed } from './figures.mjs';
import { ANY_ROW, CHAIN_READS, READ_ROW, chainOf, groupSpansOf, problemOfLineLabel, problemOfRow } from './flowchart-chains.mjs';
import { problemOfUnquoted } from './unquoted-words.mjs';
import { isTakenByMermaid, takenSaid } from './mermaid-words.mjs';
import { LINKS, LINK_READS, problemOfUnreadLink } from './flowchart-links.mjs';
import { at } from './problem-at.mjs';
import { DIRECTIONS } from './directions.mjs';
import { fencesAround } from './fences.mjs';
import { THING_KINDS } from './thing-kinds.mjs';

// What each class of holo makes of a thing: `{ kind, figureName }`, with the name of the figure only for a figure.
const CLASSES = {
  ...Object.fromEntries(Object.entries(THING_KINDS).filter(([, { className }]) => className !== null).map(([kind, { className }]) => [className, { kind }])),
  ...FIGURE_CLASSES,
  legend: { kind: 'legend' },
};
/** The names of the marks that make a thing no figure, a class or a shape: no figure a text describes takes one of them. */
export const MARKS = new Set([...Object.entries(CLASSES), ...Object.entries(NODE_SHAPES).map(([short, { makes }]) => [short, makes])]
  .filter(([, { kind }]) => kind !== 'figure').map(([name]) => name));

// What the class `name` makes of a thing: a figure the text describes, or what the class of holo says; undefined for a class that is only a colour.
const madeByClass = (name, described) => (described.has(name) ? figureMade(name) : Object.hasOwn(CLASSES, name) ? CLASSES[name] : undefined);
// What a thing is made is called, where two cannot stand together: a figure by its name, any other by its kind.
const calledAs = ({ kind, figureName }) => figureName ?? kind;
const NAME = '[A-Za-z0-9_]+';
const LABEL = '\\["([^"]*)"\\]|\\[([^"]*)\\]';
// The statements of a row of links: each link the table reads is a construct of its own (`LINK_READS`), a row holds chains and groups
// (`CHAIN_READS`), and a link it does not read is refused.
const LINK_STATEMENTS = ['arrow', 'refusedLink'];
// The words of a direction: every one after `flowchart`; after `direction` in a subgraph all but TD, which Mermaid reads
// only as the direction of the block.
const BLOCK_DIRECTIONS = Object.keys(DIRECTIONS);
const FENCE_DIRECTIONS = BLOCK_DIRECTIONS.filter((word) => word !== 'TD');
const STATEMENTS = {
  header: new RegExp(`^flowchart\\s+(${BLOCK_DIRECTIONS.join('|')})$`),
  subgraph: new RegExp(`^subgraph\\s+(${NAME})\\s*(?:${LABEL})?$`, 'd'),
  end: /^end$/,
  direction: new RegExp(`^direction\\s+(${FENCE_DIRECTIONS.join('|')})$`),
  thing: new RegExp(`^(${NAME})\\s*([\\[({>@].*?)(?::::(${NAME}))?$`, 'd'),
  arrow: READ_ROW,
  refusedLink: ANY_ROW,
  classDef: new RegExp(`^classDef\\s+(${NAME})\\s+(.+)$`, 'd'),
  class: new RegExp(`^class\\s+(${NAME}(?:,${NAME})*)\\s+(${NAME})$`, 'd'),
  style: new RegExp(`^style\\s+(${NAME})\\s+(.+)$`, 'd'),
  linkStyle: /^linkStyle\s+(\d+(?:,\d+)*)\s+(.+)$/,
};
const COLOUR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const PROPERTIES = {
  fill: (value) => colour(value),
  stroke: (value) => colour(value),
  color: (value) => colour(value),
  opacity: (value) => percent(aboveZero(value, /^(0|1|0?\.\d+|1\.0+)$/)),
  'font-size': (value) => aboveZero(value, /^\d+(\.\d+)?px$/),
};
/** What this reader reads, by the name of the construct, as the form of a line of it (the proof gives each an example). */
export const FLOWCHART_READS = {
  ...Object.fromEntries(Object.entries(STATEMENTS).filter(([name]) => !LINK_STATEMENTS.includes(name)).map(([name, form]) => [`statement ${name}`, form])),
  ...Object.fromEntries(BLOCK_DIRECTIONS.map((word) => [`direction ${word}`, new RegExp(`^(?:flowchart|direction)\\s+${word}$`)])),
  ...LINK_READS,
  ...CHAIN_READS,
  ...NODE_READS,
  ...Object.fromEntries(Object.keys(CLASSES).map((name) => [`mark :::${name}`, new RegExp(`:::${name}$`)])),
  ...Object.fromEntries(Object.keys(PROPERTIES).map((name) => [`property ${name}`, new RegExp(`(?:^|[\\s,])${name}:`)])),
};

const STYLE_NAMES = { fill: 'fill', stroke: 'stroke', color: 'color', opacity: 'opacity', 'font-size': 'fontSize' };

function colour(value) {
  const digits = COLOUR.exec(value)?.[1];
  const full = digits?.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits;
  return full === undefined ? undefined : `#${full.toLowerCase()}`;
}

// The number `value` says when it is written as `form` and is above zero: at zero nothing is seen of what the text has.
function aboveZero(value, form) {
  const number = form.test(value) ? Number.parseFloat(value) : 0;
  return number > 0 ? number : undefined;
}

// An opacity of the text, from 0 to 1, as holo keeps it, from 0 to 100.
function percent(opacity) {
  return opacity === undefined ? undefined : Math.round(opacity * 100);
}

// The codes of the quote, the one character a label cannot hold as it is: it would close the label.
const QUOTE_CODES = ['#quot;', '#34;'];

/** The words of a label, with `<br>` as a line break and a final `<small>…</small>` as its corner word. */
function wordsOf(raw, line, problems) {
  const broken = raw.replace(/<br\s*\/?>/gi, '\n');
  const corner = /<small>([^<]*)<\/small>$/.exec(broken);
  const text = corner ? broken.slice(0, corner.index).replace(/\n$/, '') : broken;
  if (/<\/?[a-z][^>]*>/i.test(text)) problems.push(at(line, 'a label holds words, <br> and a final <small> corner word; no other tag'));
  // Also between quotes: Mermaid puts the character where `#35;` or `#quot;` stands.
  const code = /#\w+;/.exec(raw)?.[0];
  const instead = QUOTE_CODES.includes(code) ? 'write \' or “ ”, since a label cannot hold the quote itself' : 'write the character itself';
  if (code !== undefined) problems.push(at(line, `Mermaid reads "${code}" as one character, where holo would write its signs: ${instead}`));
  return { text, corner: corner?.[1] };
}

/** The properties of a classDef, style or linkStyle, by their name in a holo; a property holo does not read is a problem. */
function propertiesOf(list, line, problems) {
  const style = {};
  for (const pair of list.split(',').map((written) => written.trim())) {
    const [key, value = ''] = pair.split(':').map((part) => part.trim());
    const read = PROPERTIES[key]?.(value);
    if (!(key in PROPERTIES)) problems.push(at(line, `holo does not draw "${key}"; it reads ${Object.keys(PROPERTIES).join(', ')}`));
    else if (read === undefined) problems.push(at(line, `"${pair}": colours are #rgb or #rrggbb, opacity is above 0 and at most 1, font-size is above 0, in px`));
    else style[STYLE_NAMES[key]] = read;
  }
  return style;
}

// What a subgraph holds, and of that what is read only inside one.
const ONLY_IN_SUBGRAPH = ['direction'];
const IN_SUBGRAPH = ['subgraph', 'end', 'thing', ...ONLY_IN_SUBGRAPH];

/** The statements of the block, one per line, as they are written; the problems of their form. */
function statementsOf(written, problems) {
  const statements = [];
  const inside = [];
  for (const { line, text } of written) {
    const [kind, match] = Object.entries(STATEMENTS).map(([name, form]) => [name, form.exec(text)]).find(([, found]) => found) ?? [];
    const node = kind === 'thing' ? nodeOf({ name: match[1], tail: match[2], className: match[3] }, text) : undefined;
    const outOfPlace = kind === 'header' || (ONLY_IN_SUBGRAPH.includes(kind) && inside.length === 0);
    const isUnreadRow = kind === undefined || kind === 'refusedLink';
    // What Mermaid does not read comes before what holo does not, and where it closes a label before both: the links and the
    // names after that sign, and the link holo refuses, may be ones the writing only seems to hold.
    const writing = node?.problem ?? (isUnreadRow ? problemOfLineLabel(text) : undefined) ?? (LINK_STATEMENTS.includes(kind) ? problemOfRow(text) : undefined);
    if (kind === 'refusedLink') problems.push(at(line, writing ?? problemOfUnreadLink(chainOf(text).find(({ written }) => !(written in LINKS)).written)));
    else if (kind === undefined || outOfPlace) problems.push(at(line, writing ?? `holo does not read "${text}"`));
    else if (inside.length > 0 && !IN_SUBGRAPH.includes(kind)) {
      problems.push(at(line, 'a subgraph holds only things and its direction; write this line after the end of every subgraph'));
    } else if (kind === 'end' && inside.length === 0) problems.push(at(line, '"end" closes no subgraph'));
    else if (writing !== undefined) problems.push(at(line, writing));
    else {
      statements.push({ kind, match, text, line, parent: inside.at(-1)?.name ?? null, node });
      if (kind === 'subgraph') inside.push({ name: match[1], line });
      if (kind === 'end') inside.pop();
    }
  }
  inside.forEach(({ name, line }) => problems.push(at(line, `subgraph "${name}" has no end`)));
  return statements;
}

// The match groups of each statement that hold names; a row of links has its groups of names instead.
const NAME_GROUPS = { subgraph: [1], thing: [1, 3], classDef: [1], class: [1, 2], style: [1] };

/** Where a statement writes names, each span as `[start, end]` in its text. */
const nameSpansOf = ({ kind, match, text }) => (kind === 'arrow' ? groupSpansOf(text) : (NAME_GROUPS[kind] ?? []).map((group) => match.indices[group]).filter(Boolean));

/**
 * A name Mermaid takes for a word of its own, where the statement writes it, is a problem on its line. The name of a
 * figure `described` in the text is refused at its box, and its uses with it.
 */
function refuseMermaidWords(statements, described, problems) {
  statements.forEach((statement, index) => {
    const { kind, text, line } = statement;
    const nextText = statements[index + 1]?.text ?? '';
    const taken = nameSpansOf(statement)
      .flatMap(([start, end]) => [...text.slice(start, end).matchAll(new RegExp(NAME, 'g'))]
        .map((found) => ({ name: found[0], after: `${text.slice(start + found.index + found[0].length)}\n${nextText}` })))
      .filter(({ name, after }) => !described.has(name) && isTakenByMermaid(name, after, kind === 'subgraph'));
    new Set(taken.map(({ name }) => name)).forEach((name) => problems.push(at(line, takenSaid(name))));
  });
}

/** The direction of the block, the word after `flowchart` (undefined when its first line is not that); a problem when it is not. */
function directionOf([first], problems) {
  const word = first === undefined ? undefined : STATEMENTS.header.exec(first.text)?.[1];
  if (first !== undefined && word === undefined) {
    problems.push(at(first.line, `the block starts with "flowchart" and its direction: ${BLOCK_DIRECTIONS.slice(0, -1).join(', ')} or ${BLOCK_DIRECTIONS.at(-1)}`));
  }
  return word;
}

/**
 * The direction each fence says, by its name: the last `direction` written in it, as Mermaid takes it. A fence that says
 * one and holds a thing an arrow ties to one outside it is a problem on the line of its direction, with that arrow:
 * Mermaid would ignore its direction. An arrow to the fence itself is not a tie.
 */
function fenceDirectionsOf(statements, declared, arrows, problems) {
  const directions = new Map(statements.filter(({ kind }) => kind === 'direction').map(({ match, parent, line }) => [parent, { word: match[1], line }]));
  const isIn = (name, fence) => fencesAround(name, (asked) => declared.get(asked)?.parent).includes(fence);
  for (const [fence, { line }] of directions) {
    const tie = arrows.find(({ from, to }) => isIn(from, fence) !== isIn(to, fence));
    if (tie !== undefined) {
      problems.push(at(line, `Mermaid ignores the direction of subgraph "${fence}" when a thing in it is tied to one outside: the arrow from "${tie.from}" to "${tie.to}", line ${tie.line}`));
    }
  }
  return new Map([...directions].map(([fence, { word }]) => [fence, word]));
}

/** Each name declared once, as a thing or a fence; a second declaration that says something else is a problem. */
function declarationsOf(statements, problems) {
  const declared = new Map();
  for (const { kind, match, line, parent, node } of statements.filter(({ kind }) => kind === 'thing' || kind === 'subgraph')) {
    const fence = kind === 'subgraph';
    const raw = fence ? match[2] ?? match[3] ?? match[1] : node.words;
    const { shape, kind: madeKind, figureName } = node ?? {};
    const unquoted = fence && match[3] !== undefined ? problemOfUnquoted(match[3], { afterSquare: true }) : undefined;
    if (unquoted !== undefined) problems.push(at(line, unquoted));
    const thing = { name: match[1], ...wordsOf(raw, line, problems), parent, line, fence, declaredClass: fence ? undefined : match[3], shape, madeKind, figureName };
    const before = declared.get(thing.name);
    const same = before && ['text', 'corner', 'parent', 'fence', 'declaredClass', 'shape', 'madeKind', 'figureName'].every((field) => before[field] === thing[field]);
    if (before && !same) problems.push(at(line, `"${thing.name}" is declared again, differently from line ${before.line}: one name, one thing`));
    if (!before) declared.set(thing.name, thing);
  }
  return declared;
}

/** The arrows of the rows of links, in the order the block writes them (the order linkStyle counts): a row from left to right, and in a step each start name with every end name. */
function arrowsOf(statements, declared, problems) {
  return statements.filter(({ kind }) => kind === 'arrow').flatMap(({ text, line }) => {
    const steps = chainOf(text);
    const found = new Set();
    for (const name of new Set(steps.flatMap(({ from, to }) => [...from, ...to]))) {
      if (!declared.has(name)) found.add(`the arrow names "${name}", which no thing declares`);
      else if (declared.get(name).declaredClass === 'legend') found.add(`"${name}" is a legend entry: an arrow goes between things`);
    }
    for (const { from, to, labelledTwice } of steps) {
      if (labelledTwice) found.add(`a link carries its label once, between bars or in line: "${text}"`);
      for (const start of from) if (to.includes(start)) found.add(`an arrow from "${start}" to itself cannot be drawn straight`);
    }
    found.forEach((problem) => problems.push(at(line, problem)));
    return steps.flatMap(({ from, to, written, label }) => {
      const { stroke, start, end } = LINKS[written];
      const words = label ? wordsOf(label, line, problems).text : undefined;
      return from.flatMap((first) => to.map((last) => ({ from: first, to: last, stroke, start, end, label: words, line })));
    });
  });
}

/** The kind of a thing no mark gives one: a segment when it has nothing to say, no words, no corner word and no shape, else a card. */
const unmarkedKind = ({ text, corner, shape }) => (text.trim() === '' && corner === undefined && shape === undefined ? 'segment' : 'card');

/** Kinds, figures (of holo or `described` in the text) and styles from classes and styles: classDefs in the order the classes are given, then style lines, as Mermaid does. */
function styledThings(statements, declared, arrows, fenceDirections, described, problems) {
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
  return [...declared.values()].map(({ name, text, corner, parent, line, fence, shape, madeKind, figureName: madeFigure }) => {
    const given = classes.get(name);
    given.filter(([className]) => madeByClass(className, described) === undefined && !classDefs.has(className))
      .forEach(([className, classLine]) => problems.push(at(classLine, unknownClassSaid(className, name))));
    // What the node and its classes make of the thing, once each: a thing is made one thing.
    const made = [madeKind && { kind: madeKind, figureName: madeFigure }, ...given.map(([className]) => madeByClass(className, described))].filter(Boolean)
      .map((each) => (each.figureName === undefined ? each : { ...each, ...figureNamed(each.figureName, described) }));
    const called = [...new Set(made.map(calledAs))];
    const kind = fence ? 'fence' : made[0]?.kind ?? unmarkedKind({ text, corner, shape });
    const figure = made[0]?.strokes;
    if (fence && called.length > 0) problems.push(at(line, `"${name}" is a subgraph, a fence: it takes no ${called.join(' or ')} class`));
    if (!fence && called.length > 1) problems.push(at(line, `"${name}" is given two kinds of mark: ${called.join(' and ')}`));
    if (corner !== undefined && kind !== 'card') problems.push(at(line, `"${name}" is a ${kind}: only a card has a corner word`));
    if (shape !== undefined && kind !== 'card') problems.push(at(line, `"${name}" is a ${kind}: only a card has a shape`));
    if (shape !== undefined && corner !== undefined && kind === 'card') problems.push(at(line, `"${name}" is a ${shape}: only a card with no shape has a corner word`));
    if (kind === 'legend' && parent !== null) problems.push(at(line, `"${name}" is a legend entry inside the fence "${parent}": a legend belongs to the drawing, not to a fence`));
    const style = Object.assign({}, ...given.map(([className]) => classDefs.get(className)), styles.get(name));
    const direction = fenceDirections.get(name);
    return { name, kind, text, corner, parent, style, ...(shape === undefined ? {} : { shape }), ...(figure === undefined ? {} : { figure }), ...(direction === undefined ? {} : { direction }) };
  });
}


/**
 * What a flowchart block says, from its `written` lines (`{ line, text }`: the line in the file and its trimmed words, with
 * no blank line and no comment): `{ things, arrows, direction, problems }`.
 * A thing is `{ name, kind, text, corner, parent, style }`, in the order the block declares it, with kind one of
 * card, segment, slot, person, claude, figure, text, legend, fence (a state diagram has two more, start and end: state-text.mjs) and parent
 * the name of its fence or null; a card of a shape (flowchart-nodes.mjs)
 * also has `shape`, diamond, a figure has `figure`, the strokes it is drawn by, of holo (figures.mjs) or those `described` has by its name (a
 * Map: the strokes of each figure the text describes, none by default), and a fence that says its direction has `direction`, its
 * word (TB, BT, LR or RL); its style has the
 * fill, stroke, color, opacity (0–100) and fontSize the block gives it. An arrow is `{ from, to, stroke, start, end, label, color }`, its `stroke` solid, dotted or thick and `start` and `end` what stands at
 * each end (null, 'arrow' or 'cross'),
 * in the order the block writes them. `direction` is the word after `flowchart` (TB, TD, BT, LR or RL: directions.mjs).
 * Every name of a thing is as `named` calls it (itself, by default); the problems
 * say the names as written. A block with no thing and no other problem is one itself. The block is drawn only when
 * `problems` is empty: each says the line to fix.
 */
export function readFlowchart(written, named = (name) => name, described = new Map()) {
  const [opening] = written;
  const problems = [];
  const direction = directionOf(written, problems);
  const statements = statementsOf(direction === undefined ? written : written.slice(1), problems);
  refuseMermaidWords(statements, described, problems);
  const declared = declarationsOf(statements, problems);
  const arrows = arrowsOf(statements, declared, problems);
  const fenceDirections = fenceDirectionsOf(statements, declared, arrows, problems);
  const things = styledThings(statements, declared, arrows, fenceDirections, described, problems);
  // Only with no other problem: a line already refused may be the thing the block writes.
  if (things.length === 0 && problems.length === 0) problems.push(at(opening.line, 'the flowchart has no thing: a["the cashier"]'));
  return {
    things: things.map((thing) => ({ ...thing, name: named(thing.name), parent: thing.parent === null ? null : named(thing.parent) })),
    arrows: arrows.map(({ line, ...arrow }) => ({ ...arrow, from: named(arrow.from), to: named(arrow.to) })),
    direction,
    problems,
  };
}
