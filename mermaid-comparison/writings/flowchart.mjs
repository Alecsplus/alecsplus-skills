// The flowcharts to try: where Mermaid reads a thing, a subgraph and a link, and the words of each.
import { INTERPRETED } from './words.mjs';

const OVEN = 'a["Forno"]';
const COUNTER = 'b["Banco"]';
const BAR = 'q["Bar"]';
const PAIR = [OVEN, COUNTER];
const INSIDE = ['n["N"]', 'end'];
const named = (name) => `${name}["Cassa"]`;
// "~~~" is a link to Mermaid also where it starts words with no quotes, and not where it stands elsewhere or is shorter.
const TILDES = ['~~~', '~~~~ x', ' ~~~', '~~', 'x ~~~ y'];

const THINGS = [
  ['a ["x"]'], ['a [x]'], ['a {"x"}'], ['a [("x")]'], ['a["x"]'], ['a @{ shape: cyl, label: "x" }'], ['subgraph g ["x"]', OVEN, 'end'],
  ...['x (y)', 'x {y}', 'x [y]', 'x | y', '/x', '\\x', 'x/', 'x\\', 'x; y', 'x < y', 'x-->y', "it's", 'x @ y', 'x #35; y', 'end', '1. x', ...TILDES]
    .flatMap((words) => [
      [`a[${words}]`], [`a["${words}"]`], [`a{${words}}`], [`a[(${words})]`],
      [`subgraph g[${words}]`, OVEN, 'end'], [`subgraph g["${words}"]`, OVEN, 'end'],
    ]),
];

const NAMES_OF_OBJECTS = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'isPrototypeOf', 'prototype', 'casa']
  .flatMap((name) => [[`subgraph ${name}["Casa"]`, OVEN, 'end', COUNTER, 'a --> b'], [named(name), COUNTER, `${name} --> b`]]);

const LINKS = ['-->', '-.->', '---', '<-->', '--x', '==>', '-- l -->'];
const NAMES_LEAVING = ['o', 'x', '1x', '12o', 'ax', 'a1x', '_x'].flatMap((name) => LINKS.flatMap((link) => [
  [named(name), BAR, `${name}${link}q`], [named(name), BAR, `${name} ${link}q`], [named(name), COUNTER, BAR, 'b --> q', `${name}${link}q`],
  [named(name), COUNTER, BAR, `b & ${name}${link}q`], [named(name), COUNTER, BAR, `b --> ${name}${link}q`],
]));
const NAMES_REACHED = ['o', 'x', 'o1', 'x1', 'b'].flatMap((name) => [...LINKS, '-- l ---', '-- l --x', '---|l|']
  .flatMap((link) => [[OVEN, named(name), `a ${link}${name}`], [OVEN, named(name), `a ${link} ${name}`]]));

const GROUPS = ['a&b --> q', 'a &b --> q', 'a& b --> q', 'a & b --> q', 'q --> a&b', 'q --> a &b', 'q --> a& b', 'q --> a & b']
  .map((row) => [...PAIR, BAR, row]);

const LABELS = [
  'l', 'x (y)', 'x [y]', 'x {y}', 'x-y', 'x -- y', 'x - y', 'x = y', 'x == y', 'x.y', 'x .- y', 'x/y', 'x; y', 'x "y"', 'end', '', ' ',
  '""', '" "', '"x (y)"', '"x -- y"', '"x = y"', '"x.y"', 'x #35; y', ...TILDES, '"~~~"',
].flatMap((words) => [`a -->|${words}| b`, `a -- ${words} --> b`, `a -. ${words} .-> b`, `a == ${words} ==> b`, `a -- ${words} --- b`])
  .map((row) => [...PAIR, row]);

const INTERPRETED_EVERYWHERE = INTERPRETED.flatMap((words) => [
  [`a["${words}"]`], [`a[${words}]`], [`a{"${words}"}`], [`a[("${words}")]`],
  [`a@{ shape: cyl, label: "${words}" }`], [`a@{ shape: diam, label: "${words}" }`],
  [`subgraph g["${words}"]`, ...INSIDE], [`subgraph g[${words}]`, ...INSIDE],
  [...PAIR, `a -->|"${words}"| b`], [...PAIR, `a -->|${words}| b`], [...PAIR, `a -- "${words}" --> b`], [...PAIR, `a -- ${words} --> b`],
]);

const NO_WORDS = ['""', '" "', '', ' '].flatMap((words) => [
  [`a[${words}]`], [`a{${words}}`], [`a[(${words})]`], [`subgraph g[${words}]`, ...INSIDE],
  ...['cyl', 'diam', 'doc', 'person', 'text'].map((shape) => [`a@{ shape: ${shape}, label: ${words} }`]),
]);

// Where a "style" of the names or of the words, and a "#" after it, make Mermaid take a ";" away.
const STYLES = [
  ['mystyle["x:#a b;"]'], ['mystyle[x:#a b;]'], [...PAIR, named('mystyle'), 'mystyle -->|x:#a b;| b'],
  [...PAIR, BAR, 'a -->|style| b -->|x:#a b;| q'], [...PAIR, BAR, 'a -- style --> b -- x:#a b; --> q'],
  [...PAIR, BAR, 'a -- style --> b -- x: #a b; --> q'],
  ['a["style<br>x:#a b;"]'], ['a["style <sub>x:#a b;</sub>"]'], ['a["style <small>x:#a b;</small>"]'], ['a["style x:#a b"]', 'b["c;"]'],
  [OVEN, 'style a fill:#f00'], [OVEN, 'style a fill:#f00;'], [OVEN, 'class a c', 'classDef c fill:#f00;'],
];

const SUBGRAPHS = [
  'g', '', 'my--group', 'my-group', 'my--group["x"]', 'a==b', 'g --> b', 'one two', '"Casa"', '["x"]', 'g{one}', 'g(one)', 'g:::hot',
  'g[one] --> b', 'a & b', '__init__',
].map((opening) => [`subgraph ${opening}`.trim(), ...INSIDE]);

const OTHER_LINKS = ['<-- "l" ---', '<-- "l" --x', '<-- "l" -->', '-- "l" <-->', '-- "l" --o', '----x', '---->', '---', '--x']
  .flatMap((link) => [[...PAIR, `a ${link} b`], [...PAIR, named('o'), `o${link}b`], [...PAIR, named('xb'), `a ${link}xb`]]);

export const FLOWCHARTS = [
  ...THINGS, ...NAMES_OF_OBJECTS, ...NAMES_LEAVING, ...NAMES_REACHED, ...GROUPS, ...LABELS,
  ...INTERPRETED_EVERYWHERE, ...NO_WORDS, ...STYLES, ...SUBGRAPHS, ...OTHER_LINKS,
].map((lines) => ['flowchart LR', ...lines]);
