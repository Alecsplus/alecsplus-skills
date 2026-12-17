// Holo texts drawn by the tests of draw.mjs and of flowchart.mjs, which both need them.

const head = 'Says: the Patatine are one row in MySQL\n\nSources:\n- db/schema.sql:42\n';

/** A holo text with the sentence of the Patatine and one flowchart block of the lines `block`. */
export const textOf = (...block) => `${head}\n\`\`\`mermaid\nflowchart TB\n${block.join('\n')}\n\`\`\`\n`;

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
