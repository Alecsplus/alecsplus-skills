// The names a participant and a state may have: the words Mermaid keeps for itself, those that start with one, in every case.
import { inEveryCase } from './words.mjs';

const OF_A_SEQUENCE = [
  'off', 'loop', 'alt', 'else', 'opt', 'par', 'and', 'critical', 'option', 'break', 'rect', 'box', 'end', 'note', 'over', 'create', 'destroy',
  'activate', 'deactivate', 'participant', 'actor', 'autonumber', 'title', 'accTitle', 'accDescr', 'sequenceDiagram', 'link', 'links',
  'properties', 'details', 'as',
];
const STARTING_WITH_ONE = [
  'loops', 'altro', 'elsewhere', 'options', 'parent', 'andrea', 'breakfast', 'rectangle', 'boxes', 'ending', 'endpoint', 'notes', 'overview',
  'created', 'actors', 'titled', '1end', 'par_over',
];
const OF_A_STATE = [
  'style', 'click', 'href', 'default', 'class', 'classDef', 'state', 'scale', 'direction', 'stateDiagram', 'hide', 'fork', 'join', 'choice',
  'styles', 'clicked', 'hrefs', 'defaults', 'classes', 'states', 'scales', 'stated', 'cassa',
];

export const NAMES = inEveryCase([...OF_A_SEQUENCE, ...STARTING_WITH_ONE, ...OF_A_STATE]);
