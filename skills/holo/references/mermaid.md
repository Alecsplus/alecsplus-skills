# What holo reads of Mermaid 12.4.1

One statement per line. Every line not listed here is refused with its line number and why, so nothing is drawn by half; every form listed is proved valid on Mermaid 12.4.1 by `mermaid-proved.test.mjs`, so a block pasted on mermaid.live shows the same things, plainer. Any block may open with a frontmatter, `---` / `title: words` / `---`: the title of the block. `%%` comments pass.

## flowchart

After `flowchart TB` (`TD`), `BT`, `LR` or `RL`:

- `name["words"]` or `name[words]`, optionally `:::slot`, `:::persona`, `:::claude`, `:::text` or `:::legend`; `<br>` breaks a line; a final `<small>…</small>` is the corner word of a plain card.
- `name[" "]`, a card with only a space for words: a segment, a stretch of a bar, to which `--move` gives width and height; `name[""]`, with nothing between the brackets, is refused, since Mermaid does not read it.
- a shape: `name{"words"}` (diamond), `name[("words")]` (cylinder), `name@{ shape: doc, label: "words" }`, `@{ shape: cloud }`; `@{ shape: person }` and `@{ shape: text }` are `:::persona` and `:::text`. Only the short names Mermaid gives (`diam`, `cyl`, `doc`, `cloud`, `person`, `text`): a longer alias is refused and the short one said; every other shape is refused by name.
- `subgraph name["label"] … end`: a fence, with only things inside and, optionally, `direction TB|BT|LR|RL`; links are written after the end of every subgraph.
- links between two declared names: `a --> b`, `a -.-> b`, `a --- b`, `a <--> b`, `a --x b`, `a ==> b`, with `|label|` or the label in line (`a -- reads --> b`, `a -. reads .-> b`, `a == reads ==> b`, `a -- reads --- b`, `a <-- reads --> b`, `a -- reads --x b`; both forms on one link is refused); a chain `a --> b --> c` and a group `a & b --> c & d` read as the separate links they stand for; a name declared in the link (`a --> b["x"]`) is refused; every other link (`--o`, `~~~`, `o--o`, `x--x`, `-.-`, `===`, `<==>`, longer ones) is refused as written.
- `classDef`, `class`, `style`, `linkStyle`: colours, opacity, text size, in Mermaid's own form.
- refused with their line: a name declared twice, a link to a name the block does not have, a link to a legend entry, a legend entry in a fence, a class without its `classDef`, a block with no thing (an empty `subgraph` or a legend entry counts as one).

## sequenceDiagram

- `participant A as words` (a card), `actor A as words` (a person); `as words` optional. A participant a message names and no line declares comes in where it first appears, as Mermaid does.
- `A->>B: words` (a line, filled head), `A-->>B: words` (dotted, a reply), `A-)B: words` (open head).
- `Note right of A: words`, `Note left of A: words`, `Note over A: words`, `Note over A,B: words`.
- `autonumber`: numbers the messages after it from 1.
- refused until a holo asks: `loop`, `alt`, `opt`, `par`, `critical`, `break`, `rect`, `box`, activation (`+`/`-`), `create`, `destroy`, every other arrow.

## timeline

- `title words`
- `section words`: the moments after it, up to the next section.
- `moment : event`, `moment : event : event`; `: event` on its own adds to the moment above. A moment has at least one event, a section at least one moment; the words of a moment hold no dot (they are its name for `--move`).
- refused: `accTitle`, `accDescr`, a direction, everything else.

## xychart-beta (or xychart)

- `title "words"`
- `x-axis ["title"] [one, "two words"]`: the categories, and optionally the axis title.
- `y-axis ["title"] 0 --> 100`: the range, and optionally the axis title.
- `bar [1, 2]`, `line [1, 2]`: one value per category, inside the range; one bar and one line at most.
- A chart has nothing to name: `--move` names only its block, by its title.

## stateDiagram-v2 (or stateDiagram)

- `s1`: a state, a card with its name; `state "words" as s1`: a card with those words.
- `s1 --> s2`, `s1 --> s2 : label`: a transition, an arrow with its label; each state it names is a card.
- `[*] --> s1`, `s1 --> [*]`: the one start (a dot, named `root_start`) and the one end (a ringed dot, `root_end`), as Mermaid draws them.
- refused until a holo asks: a composite state, fork, join, choice, note, concurrent states, direction, colours (`s1:::hot`), a description under a state, everything else.
- refused with its line: a block with no state.
