// The state diagrams to try: the names of a state, wherever a name stands, and the words of a state and of a transition.
import { NAMES } from './names.mjs';
import { INTERPRETED } from './words.mjs';

const NAMED = NAMES.flatMap((name) => [[name], ['b', name], [`${name} --> b`], [`b --> ${name}`], [`state "X" as ${name}`]]);
const WORDS = [
  ['state "" as s1'], ['state " " as s1'], ['s1 --> s2 : x; y'], ['s1 --> s2 : x # y'], ['s1 --> s2 : x: y'], ['s1 --> s2 : x:'], ['s1 --> s2 : x :'], ['s1 --> s2 : x:.'], ['state "x; y" as s1'],
  ...INTERPRETED.flatMap((words) => [[`state "${words}" as s`], [`s --> t : ${words}`]]),
];
const NAMES_AS_WORDS = [
  ['__init__'], ['_x_ --> b'], ['state "init" as __init__'], ['state "x:#a b;" as mystyle'], ['mystyle --> b : x:#a b'], ['note : x'], ['s1 : x'],
];

export const STATES = [...NAMED, ...WORDS, ...NAMES_AS_WORDS].map((lines) => ['stateDiagram-v2', ...lines]);
