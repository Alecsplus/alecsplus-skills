# Le parole del progetto

Una riga per parola, nata quando nasce. Le parole di holo valgono nella skill `holo`.

- **blocco** (holo): un disegno Mermaid di un tipo solo sulla pagina di un holo (ticket 05, 16 dic 2026).
- **titolo del blocco** (holo): il nome del blocco, il `title:` nel frontmatter del suo Mermaid; in una pagina di più blocchi è la scritta più grande, sopra il blocco (ticket 05, 85).
- **frase del blocco** (holo): il `subtitle:` nel frontmatter, la frase piccola e grigia sotto il nome del blocco (ticket 85).
- **zona di holo** (holo): quello che `draw.mjs` scrive in fondo al `.holo.md`: la riga del timbro (`stamp 7f3a`), che si vede aprendo il markdown, e sotto un commento HTML con le posizioni delle cose e le impronte di testo, SVG e posizioni, che legge solo Claude (ticket 07, 16 dic 2026).
- **legenda della pagina** (holo): le voci di legenda di tutti i blocchi, insieme in cima alla pagina, nell'ordine del testo; due voci scritte uguali, parole e colore, sono una sola.
- **impronta** (holo): l'hash con cui `draw.mjs` riconosce il testo e l'SVG da cui ha disegnato (ticket 07).
- **destinatario** (holo): per chi è disegnato il holo, detto da chi lo chiede o intuito dalla richiesta; sceglie i segni (ticket 06, 16 dic 2026).
- **disegnatore** (holo): il pezzo di holo che legge un tipo di Mermaid, decide le posizioni e lo disegna a mano; uno per tipo (ticket 08, 16 dic 2026).
- **forma della carta** (holo): the shape of a card besides the plain one, today only the diamond, which changes its size for its words, how it is drawn and where an arrow lands on it (its outline), and is read from Mermaid's `{ }` or `@{ shape: diam }` (ticket 48, 81).
- **figura** (holo): una cosa che si riconosce a vista, disegnata coi suoi tratti e col nome sotto, senza larghezza; il database è una figura; le figure di holo stanno in `figures.mjs` (ticket 81).
- **figura descritta** (holo): una figura che holo non ha, scritta nel `.holo.md` in un riquadro ```` ```figure nome ````, fuori dai blocchi (ticket 86).
- **fila di recinti** (holo): recinti fratelli senza frecce fra loro che finiscono nella stessa cosa, o partono da lei; nel primo disegno stanno affiancati, lunghi uguali (`fence-rows.mjs`).
- **segmento** (holo): a card with no words, `name[" "]` in a flowchart: a stretch of a bar, a thin filled rectangle whose width and height are given in the command (`--move`) and stay; `page.segment` in the code (23 dic 2026).
- **link** (holo): what joins two things in a flowchart, written `-->`, `-.->`, `---`, `<-->`, `--x` or `==>`; each is a row of one table (`skills/holo/flowchart-links.mjs`) with its Mermaid name, its stroke (solid, dotted, thick) and what stands at each end (nothing, a head, a cross); the cross is drawn as two short strokes, since Excalidraw has no such head. A row of links may be a chain (`a --> b --> c`) or a group (`a & b --> c`) and a label may be written in line (`a -- reads --> b`); each reads as the separate links it stands for (ticket 50, 17 dic 2026).
- **partecipante** (holo): a column of a sequence: its card, or its person when it is an actor, the dashed lifeline that hangs under it and the ends of its messages; `--move <participant> <x> <y>` puts its head there and it stays there in the drawings after (ticket 53, 17 dic 2026).
- **linea di vita** (holo): the dashed line under a participant of a sequence; a message ends on it anywhere along it, a word over it is refused, and it is broken for the row of a note that stands on it (ticket 53).
- **momento** (holo): a column of a timeline: its words above its dot on the line, and each of its events in a card under it; `--move <moment> <x> <y>` puts its column there, the line goes through its dot and it stays there in the drawings after (ticket 54, 17 dic 2026).
- **pallino** (holo): the filled dot of a page where a moment stands on the line of a timeline, and where a state diagram starts (its `[*]` at the left of a transition); an arrow can land on it (tickets 54, 55).
- **pallino cerchiato** (holo): a filled dot inside a ring, where a state diagram ends (its `[*]` at the right of a transition), as Mermaid draws it; `page.bullseye` in the code, an arrow can land on it. The start and the end of a state diagram are one each, named `root_start` and `root_end` as in Mermaid: those are the names a `--move` says (ticket 55, 17 dic 2026).
- **firma** (holo, `signature`): the one tiny line `holo · <file name>.holo.md · <stamp code>` at the bottom right of every SVG and PNG, which says the drawing is a holo, which text it comes from and, with its stamp, what that text said; it is written in plain straight letters (Helvetica, Arial or the like), not by hand, because it is not part of the drawing.
- **timbro** (holo, `stamp`): four characters of the fingerprint of the text, at the end of the signature and in the line of the stamp of the zone, by which `draw.mjs --check` says whether drawing and text are still the same.
