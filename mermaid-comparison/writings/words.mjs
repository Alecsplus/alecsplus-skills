// The words the writings of every type try, wherever that type has words.

// "#" starts the code of a character and, in a moment, a comment; from a line that looks like `style a fill:#f00;`, also across
// names and words, Mermaid takes the last ";" away.
const HASHES = [
  'issue #94', '#94', 'C# e F#', '# x', '##', '#1 #2', '#94, poi', '#94;', 'issue #94; poi', 'issue #94 ; poi', 'issue #94 poi',
  '#quot;', '#lt', '#lt;', '#a b;', '#94 ;', 'x #é;', 'x &# 35; y', 'x & amp; y', '#a %% b', '#%%b', 'a #b:c', 'a #b: c', 'x:#a b;',
  'style x:#a b;', 'style x:#a b; c', 'style x:#a b', 'style x: #a b;', 'style x:a #b c;', 'Style x:#a b;',
  'https://x.y/restyle#a b;', 'restyle https://x.y/#a b; c', 'classDef x:#a b;', 'classDef x: #a b;',
];
const MARKDOWN = [
  '`**x**`', '`x`', '`x', '`x` y', 'x `y` z', '"`x`"', '"`x` y"', '**x**', '*x*', 'x **y** z', '__init__', '_x_', 'a_b_c', '2*3*4', 'a * b * c',
  '*.mjs e *.md', '`a*b*`', 'https://x.y/_a_', '**/*.mjs', 'src/**/*.mjs', 'lancia **/*.test.mjs', '**/*.mjs e **/*.md', '**nota*',
  '2**3*4', '2*3**4', 'test_*.py e spec_*.py', '_a__b', '[x](y)', '~~x~~', '- x', '1. x', '* x',
  // The "\" that hides a sign, where both Mermaid read it and where one does not.
  'src/\\*\\*/\\*.mjs', '\\_a\\_', '\\_\\_init\\_\\_', '\\* x', '1\\. \\*x', '1. \\*x', '# \\*x', '> \\*x', '~\\*x~', '[a]: \\*x', 'https://x.y/\\_a\\_',
  'x.y/\\_a\\_', 'fa\\:fa-car x', '\\$\\$x\\$\\$', 'x &\\#35 y',
];
const TAGS = [
  '<b', 'a <b', 'a<b', 'a < b', '<3', 'a <', '<', '<-', '<>', '</ b', '</', '<!-- x -->', '<?x', '<b>x</b>', '<br', 'x<br>y', 'x<br/>y',
  ...['sub', 'small'].flatMap((tag) => [`x<${tag}>y</${tag}>`, `x<br><${tag}>y</${tag}>`, `<${tag}>y</${tag}>`, `x<${tag}>y`, `x<br><${tag}>< y</${tag}>`, `x<${tag}>y < z</${tag}>`, `x<${tag}>y<z</${tag}>`]),
  '<nome>.holo.md', '< nome>.holo.md', 'List<String>', 'List< String>',
];
const CODES = [
  'x &amp; y', '&lt;', '&nbsp;', '&quot;', '&amp', 'x &lt y', '?a=1&copy=2', 'a&region', '&#35;', '&#35', '#35;', '#35', 'x & y', 'x&y',
  '2>&1; x',
];
const DIRECTIVES = [
  'x %%{y}', '%%{y} x', 'x %%{ y', 'x %% {y}', '%% x', '%%x', '50%', '100%%', '100%% x',
  'wrap: ciao', 'nowrap:ciao', ':wrap: ciao', 'wrap : ciao', 'x wrap: ciao', 'Wrap: ciao',
];
const OTHERS = ['fa:fa-car x', 'fa-car', '$$x$$', '$x$', 'x\\ny', 'C:\\New', 'x\\y', 'x\\.y', 'x\\', '\\\\x', 'x > y', 'x::y', 'x: y', "x'y"];

/** The words Mermaid interprets (codes, tags, icons, formulas, line breaks, Markdown, directives), and those that look like them and show as they are. */
export const INTERPRETED = [...HASHES, ...MARKDOWN, ...TAGS, ...CODES, ...DIRECTIVES, ...OTHERS];

const SIGNS = [
  ...'!#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~', 'é', 'È', 'ß', 'я', '日', '€', '°', '–', '—', '’', '“', '…', '→', '🚀', '\u00a0',
  '--', '->', '-->', '%%', '%%{', '::', '__', '**',
];
/** A sign, a letter with an accent or a number, in every place of a word. */
export const SIGNS_IN_WORDS = [
  ...SIGNS.flatMap((sign) => [`a${sign}b`, `${sign}b`, `a${sign}`, sign]),
  'venerdì', 'perché', 'città', '2026', '1.5', '-3', '+3', '.5', '1e3', '10%', '1/2', '1a', 'a1', '12-18', '10:30', '07', 'Q1', 'R&D',
  'C++', 'C#', 'v1.2.3', 'constructor', '__proto__', 'toString', 'undefined', 'null', 'NaN',
];

const capitalized = (word) => word[0].toUpperCase() + word.slice(1);
/** The `words` as they are, then with a capital letter, then all in capitals. */
export const inEveryCase = (words) => [...words, ...words.map(capitalized), ...words.map((word) => word.toUpperCase())];
