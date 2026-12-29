// The holo texts the tests share, the forms they write them in and how one is read.
import { readHoloText } from './holo-text.mjs';

const head = 'Says: the Patatine are one row in MySQL\n\nSources:\n- db/schema.sql:42\n';

/** A holo text with the sentence of the Patatine and one flowchart block along `direction` (TB, BT, LR, RL) of the lines `block`. */
export const textAlong = (direction, ...block) => `${head}\n\`\`\`mermaid\nflowchart ${direction}\n${block.join('\n')}\n\`\`\`\n`;

/** A holo text with the sentence of the Patatine and one flowchart block of the lines `block`. */
export const textOf = (...block) => textAlong('TB', ...block);

/** What writes the holo text of the blocks `blocks`, each the lines inside it, with prose between them, that says `says` from `source`. */
export const pageTextSaying = (says, source) => (...blocks) => [`Says: ${says}`, '', 'Sources:', `- ${source}`, '', ...blocks.flatMap((block) => ['```mermaid', ...block, '```', '', 'Prose.', ''])].join('\n');

/** What reads one block, the lines inside it, in a holo text that says `says` from `source`: its diagram and the problems of the text. The first line inside the block is line 7 of that text. */
export const diagramReaderSaying = (says, source) => (...block) => {
  const { blocks: [{ diagram }], problems } = readHoloText([`Says: ${says}`, '', 'Sources:', `- ${source}`, '', '```mermaid', ...block, '```', ''].join('\n'));
  return { diagram, problems };
};

/** The lines of the sequence block of a ticket that goes down the strada. */
export const ROAD = [
  'sequenceDiagram', 'autonumber', 'actor A as Alessandro', 'participant S as la sessione', 'participant L as la lettura', 'participant P',
  'A->>S: /implementa-ticket 04', 'S->>L: leggi il codice', 'Note right of L: legge il codice', 'L-->>S: costo e domande',
  'Note over S,L: una lettura sola', 'Note left of A: guarda', 'S-)P: scrivi il pezzo', 'P->>R: rileggi', 'R-->>S: va bene',
];

/** The lines of the xychart-beta block of the commits of the plugin, month by month. */
export const CHART = ['xychart-beta', 'title "commit di alecsplus-skills, al mese"', 'x-axis "mese" [ott, nov, "dic 2026"]', 'y-axis "commit" 0 --> 130', 'bar [25, 71, 123]', 'line [25, 71, 123]'];

/** The holo text of the blocks of the strada: `pageTextSaying` what most tests of a page of blocks say. */
export const stradaPageText = pageTextSaying('a ticket goes down the strada', 'SKILL.md:9');

/** The lines of a block titled `title`, of the lines `lines`. */
export const titled = (title, ...lines) => ['---', `title: ${title}`, '---', ...lines];

// The block of the holo of evolvo, where two labels stood one on the other and an arrow passed over a label.
export const EVOLVO = [
  'padrone["padrone di casa"]:::persona',
  'subgraph repo["repo evolvo: il motore"]', 'ingest["ingest<br>telegram, terminale, carteggio"]', 'porta["porta d\'ingresso<br>ingresso-dell-evento"]',
  'motore["engine<br>index.ts, coda"]', 'runner["runner<br>sveglia il job"]', 'imbuto["imbuto<br>5 controlli"]',
  'exec["executors<br>chat.send, registro.add"]', 'mani["mani<br>operaio nel recinto"]', 'end',
  'subgraph casa["casa: cartella di dati"]', 'carte["carta, chiavi, nucleo"]', 'personaggio["personaggio<br>quaderno, scheda"]', 'journal["journal e registro"]', 'end',
  'pompiere["pompiere<br>fuori dal motore"]',
  'padrone -->|scrive| ingest', 'ingest -->|consegna l\'evento| porta', 'porta -->|accoda| motore', 'motore -->|sveglia| runner',
  'runner -->|legge| personaggio', 'runner -->|propone azioni| imbuto', 'imbuto -->|chiede il sì| padrone', 'imbuto -->|lascia passare| exec',
  'exec -->|scrive| journal', 'exec -->|manda| mani', 'motore -.->|legge| carte', 'pompiere -.->|rianima| motore', 'classDef persona fill:#fde7c8',
];

const storeHead = ['# the store', '', 'Says: the Patatine are one row in MySQL', '', 'Sources:', '- db/schema.sql:42', '- shop/init.ts:7', ''];

/** A holo text with a head, prose around the block, and one flowchart block of the lines `block`. */
export const textWith = (...block) => [...storeHead, 'Prose for Claude: A --> B here is not read.', '', '```mermaid', 'flowchart TB', ...block, '```', ''].join('\n');

/** The line in the file of `written`, a line of the `block` of `textWith`. */
export const lineOf = (block, written) => storeHead.length + 5 + block.indexOf(written);
