// The timelines to try: the words of the title, of a section, of a moment and of an event, and where each line may stand.
import { INTERPRETED, SIGNS_IN_WORDS, inEveryCase } from './words.mjs';

// An event stands on the line of its moment, after another event, and on a line of its own.
const everywhere = (words) => [
  [`title ${words}`, 'z : y'], [`section ${words}`, 'z : y'], [`${words} : y`], ['section S', `${words} : y`], [`z : ${words}`],
  [`z : y : ${words}`], [`z : ${words} : y`], ['z : y', `: ${words}`],
];
const RESERVED = inEveryCase([
  'timeline', 'title', 'section', 'accTitle', 'accDescr', 'LR', 'TD', 'direction', 'end', 'titled', 'sections', 'timelines', 'accessori', 'style',
  'classDef',
]).flatMap((word) => [
  ...everywhere(word), [`${word} x : y`], [`x ${word} : y`], [`${word}-x : y`], ['section S', `${word} x : y`], [`section ${word} x`, 'z : y'],
  [`z : ${word} x`], ['z : y', `: ${word} x`], [`${word}: y`], [`${word}:y`], [`${word}  : y`], [word], [`${word} x`], ['z : y', word],
  ['z : y', `${word} x`],
]);
const HASHES = [
  ['style : x:#a b;'], ['style : x:#a b : c;'], ['z : style', ': x:#a b;'], ['# nota', 'a : b'], ['a : b', '#nota'], ['a # b'],
  ['section #1', 'a : b', 'section #2', 'c : d'], ['title #1', 'section #2', 'a : #3 : #4', ': #5'],
];

const MOMENTS = [
  'a:b', 'a :b', 'a: b', 'a : b', 'a : b:c', 'a : b :c', 'a : b: c', 'a : b : c', 'a : b:', 'a : b::c', 'a : b ::c', 'a : https://x.y/z',
  'a : alle 10:30', '10:30 : a', '10: 30 : a', 'a : b :c : d', 'a  :  b', 'a\t:\tb', 'a :\u00a0b', 'a : b;', 'a : b %% c', 'a %% b : c',
  'a%%b : c', '%a : b', '% : b', '%% a : b', 'a : %b', 'a : %%b', 'a :%%b', 'a : b%%c',
].flatMap((row) => [[row], ['z : y', row], ['section S', row]]);
const EVENTS_ALONE = [':b', ': b', ': b:c', ':b : c', ': b : c', ': b :c', ':  b', ':: b', ': :b', ':%% b', ': %% b'].map((row) => ['a : z', row]);

const ORDERS = [
  ['z : y', 'section S', 'a : b'], ['title T', 'z : y', 'section S', 'a : b'], ['z : y', 'x : w', 'section S', 'a : b', 'section R', 'c : d'],
  ['section S', 'section R', 'a : b'], ['section S'], ['title T'], [], ['a : b', 'title T'], ['section S', 'title T', 'a : b'],
  ['title T', 'title U', 'a : b'], ['section S', ': b'], [': b'],
];
const SAME_WORDS = [
  ['section S', 'a : b', 'section S', 'c : d'], ['section S', 'a : b', 'section s', 'c : d'], ['a : b', 'a : c'], ['a : b', 'A : c'], ['a : b : b'],
  ['section a', 'a : a'],
];
const COLONS_IN_NAMES = [
  ['section a:b', 'c : d'], ['section a: b', 'c : d'], ['section a : b', 'c : d'], ['section a: b', ': d'], ['title a: b', 'c : d'],
  ['title a:b', 'c : d'], ['title : b', 'c : d'], ['title :b', 'c : d'], ['section : b', 'c : d'],
];
const SPACES = [
  ['  a : b', '\t: c', '    d : e'], ['', 'a : b', '', '%% nota', ': c', '% nota', ''], ['a : b', '%% n : m', 'c : d'], ['a  b : c  d'],
  ['title a  b', 'c : d'], ['a.b : c'], ['a : b.c'],
];
const THIRTY_WORDS = Array(30).fill('parola').join(' ');
const LONG = [
  [`a : ${THIRTY_WORDS}`], [`${THIRTY_WORDS} : a`], [`a : ${'x'.repeat(80)}`], [['a', ...Array.from({ length: 9 }, (_, at) => `e${at}`)].join(' : ')],
];
const OPENINGS = ['timeline LR', 'timeline TD', 'Timeline', 'TIMELINE', 'timeline ', 'timeline title x', 'timeline a : b'].map((opening) => [opening, 'c : d']);

export const TIMELINES = [
  ...[
    ...[...INTERPRETED, ...SIGNS_IN_WORDS].flatMap(everywhere), ...HASHES, ...RESERVED, ...MOMENTS, ...EVENTS_ALONE, ...ORDERS, ...SAME_WORDS,
    ...COLONS_IN_NAMES, ...SPACES, ...LONG,
  ].map((lines) => ['timeline', ...lines]),
  ...OPENINGS,
];
