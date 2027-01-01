// The code of a character, as in `&amp;` or `#35;`: Mermaid shows the character, where holo would write its signs. What a
// refusal says to write instead is tried first: the character, or the signs, are put where the code stood, and the readers
// of those words say whether they read them there.

// The names HTML reads also with no ";" after them, whatever follows: `&copy=2` is `©=2`. The first ones are those of the
// characters from 160 on, in order.
const LATIN = ('nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot '
  + 'cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute '
  + 'Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml '
  + 'aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute '
  + 'ucirc uuml yacute thorn yuml').split(' ');
const NAMED_BARE = {
  ...Object.fromEntries(LATIN.map((name, index) => [name, String.fromCodePoint(160 + index)])),
  amp: '&', AMP: '&', lt: '<', LT: '<', gt: '>', GT: '>', quot: '"', QUOT: '"', COPY: '©', REG: '®',
};
// Of the names read only with their ";", over two thousand, those of the signs of a keyboard and of the commonest others: for
// one that is not here a refusal says only how to write its signs.
const NAMED = {
  ...NAMED_BARE,
  excl: '!', num: '#', dollar: '$', percnt: '%', apos: '\'', lpar: '(', rpar: ')', ast: '*', plus: '+', comma: ',', period: '.', sol: '/',
  colon: ':', semi: ';', equals: '=', quest: '?', commat: '@', lsqb: '[', lbrack: '[', bsol: '\\', rsqb: ']', rbrack: ']', Hat: '^', lowbar: '_',
  grave: '`', lcub: '{', lbrace: '{', verbar: '|', vert: '|', rcub: '}', rbrace: '}',
  euro: '€', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', hellip: '…', trade: '™', larr: '←', rarr: '→',
};

const HTML = `&(?:#\\d+;?|#[xX][0-9a-fA-F]+;?|[A-Za-z][A-Za-z0-9]+;|${Object.keys(NAMED_BARE).join('|')})`;
/** The code of a character as HTML writes it. */
export const HTML_CODE = new RegExp(HTML);
/** The code of a character as HTML writes it, or as Mermaid does. */
export const ANY_CODE = new RegExp(`${HTML}|#\\w+;`);

// A letter that is a sign of nothing, neither for Mermaid nor for YAML.
const PLAIN_LETTER = 'é';
const blanked = (code) => PLAIN_LETTER.repeat(code.length);

/** The `words` with a plain letter for each sign of their codes, those with the form `codes`: what is wrong with them is wrong with the rest. */
export const withCodesBlanked = (words, codes) => words.replace(new RegExp(codes, 'g'), blanked);

// What stands for no character that can be written on a line: a control, the end of a line, half of a pair, a number of none.
const UNWRITABLE = /[\p{Cc}\p{Zl}\p{Zp}\p{Cs}\p{Cn}]/u;
const LAST_CHARACTER = 0x10ffff;

/** The character of the number `number`, undefined when it has none to write. */
function characterNumbered(number) {
  const character = number <= LAST_CHARACTER ? String.fromCodePoint(number) : '\0';
  return UNWRITABLE.test(character) ? undefined : character;
}

/** The character `code` is for, undefined when holo does not know it. */
function characterOf(code) {
  const [, decimal, hexadecimal, name] = /^(?:&?#(\d+)|&#[xX]([0-9a-fA-F]+)|[&#](\w+));?$/.exec(code);
  return decimal !== undefined ? characterNumbered(Number.parseInt(decimal, 10))
    : hexadecimal !== undefined ? characterNumbered(Number.parseInt(hexadecimal, 16))
      : Object.hasOwn(NAMED, name) ? NAMED[name] : undefined;
}

// What stands in place of a code: each way is `{ written, said }`, all the writings it says to choose from and what a refusal
// says of it, by the place.
const itself = (character) => ({ written: [character], said: () => 'the character itself' });
// The characters that have more ways than themselves, or another.
const WAYS_OF = {
  '"': [itself('"'), { written: ['\'', '“'], said: ({ isInQuotes }) => `' or “ ”${isInQuotes ? ', since words between quotes cannot hold the quote itself' : ''}` }],
  '<': [{ written: ['< '], said: () => '"<" with a space after it' }],
};

const NOTHING = { written: [''], said: () => 'the words without it' };

/** The ways to write the character of `code`: none for one holo does not know. */
function characterWays(code) {
  const character = characterOf(code);
  return character === undefined ? [] : WAYS_OF[character] ?? [itself(character)];
}

/** The ways to write the signs of `code` so that they are no code. */
function signsWays(code) {
  const [opening] = /^(?:&#?|#)/.exec(code);
  const [whole, bare] = [code, code.replace(/;$/, '')].map((signs) => `${opening} ${signs.slice(opening.length)}`);
  return opening === '#' ? [{ written: [code.slice(0, -1)], said: () => `"${code.slice(0, -1)}" with no ";" stuck to it` }]
    : [{ written: [whole], said: () => `a space after "${opening}"` }, { written: [bare], said: () => `a space after "${opening}" and no ";"` }];
}

/**
 * What is wrong with `words` for the first code of a character in them, one with the form `codes`; undefined with none. The
 * refusal says to write only what is read there, any other code apart: the character or its signs, and with neither the words
 * without the code. `places` are the ways the words can stand where they are, `{ problemIn, isInQuotes, said }`, theirs first:
 * `problemIn(words)` is what is wrong with words that stand so, codes apart; `isInQuotes` whether a `"` would close the
 * quotes around them; `said` what a refusal adds to say to put them so. The rest of the words has to be read in one of them.
 */
export function problemOfCode(words, codes, places) {
  const code = codes.exec(words)?.[0];
  const writtenWith = (written) => words.replace(new RegExp(codes, 'g'), (each) => (each === code ? written : blanked(each)));
  const isRead = (text, { problemIn, isInQuotes }) => text.trim() !== '' && !codes.test(text) && !(isInQuotes && text.includes('"')) && problemIn(text) === undefined;
  const firstReadOf = (ways) => ways.flatMap(({ written, said }) => places
    .filter((place) => written.every((each) => isRead(writtenWith(each), place)))
    .map((place) => `${said(place)}${place.said ?? ''}`))[0];
  const advice = () => {
    const [character, signs] = [characterWays(code), signsWays(code)].map(firstReadOf);
    return character === undefined && signs === undefined ? `write ${firstReadOf([NOTHING]) ?? NOTHING.said()}`
      : character === undefined ? `to show the signs, write ${signs}`
        : `write ${character}${signs === undefined ? '' : `, or, to show the signs, ${signs}`}`;
  };
  return code === undefined ? undefined : `Mermaid reads "${code}" as one character, where holo would write its signs: ${advice()}`;
}
