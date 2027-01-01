# What holo reads of Mermaid 12.4.1

One statement per line. Every line not listed here is refused with its line number and why, so nothing is drawn by half; every form listed is proved valid on Mermaid 12.4.1 by `mermaid-proved.test.mjs`, so a block pasted on mermaid.live shows the same things, plainer. Any block may open with a frontmatter, `---` / `title: words` / `subtitle: words` / `---`: the name of the block and the sentence under it, each optional for Mermaid, the words quoted or not; words that hold `: ` without quotes are refused. `%%` comments pass. In any block a line that has `style` or `classDef`, then a `#` behind a `:` with no space between, then a `;`, in its names or in its words (`a["style x:#a b;"]`), is refused, since Mermaid does not show its last `;`: write a space before the `#`.

## A figure the text describes

Outside the Mermaid blocks, one box for each figure holo has not: ```` ```figure name ````, one stroke per line, ```` ``` ````. The name is letters, digits and `_`. The strokes, in a square of 100 by 100 with its zero at the top left: `shape` (closed and filled, three points at least), `line` (two at least), `curve` (two at least), each followed by its points `x,y`; `circle x,y r` (centre and radius, filled). A block uses the figure as a class, `a["words"]:::name`. When the name is also that of a figure of holo, the one of the text wins, and the command says so.

Refused with their line: a box with no name, no strokes or no closing; a line that is none of the four words, or with too few points; a stroke, circles included, that goes out of the square; a figure whose longest side is under 50; two boxes with one name; a name that is already a mark of holo (`persona`, `claude`, `text`, `legend`…); a name Mermaid keeps for itself as a class (`end`, `class`…); a figure no block uses.

## flowchart

After `flowchart TB` (`TD`), `BT`, `LR` or `RL`:

- `name["words"]` or `name[words]`, optionally `:::slot`, `:::persona`, `:::claude`, `:::text`, `:::legend`, the class of a figure (`:::documents`, `:::procedure`, `:::clock`, `:::wait`, `:::stop`, `:::cache`, `:::phone`) or the name of one the text describes; `<br>` breaks a line; a final `<sub>…</sub>` is the corner word of a plain card (`<small>…</small>` is still read, and the command says so: Mermaid 13 shows its signs).
- `name[" "]`, a card with only a space for words: a segment, a stretch of a bar, to which `--move` gives width and height; `name[""]`, with nothing between the brackets, is refused, since Mermaid does not read it.
- a shape: `name{"words"}` (diamond); a figure, with its name under it and no width: `name[("words")]` (database), `name@{ shape: cyl, label: "words" }`, `doc`, `docs`, `cloud`, `browser`; `@{ shape: person }` and `@{ shape: text }` are `:::persona` and `:::text`. Only the short names Mermaid gives (`diam`, `cyl`, `doc`, `docs`, `cloud`, `browser`, `person`, `text`): a longer alias is refused and the short one said; every other shape is refused by name, and `hourglass`, `bolt` and `fr-circ`, which Mermaid draws without their words, are refused saying `:::wait`, `:::cache` and `:::stop`.
- `subgraph name["label"] … end`: a fence, with only things inside and, optionally, `direction TB|BT|LR|RL`; links are written after the end of every subgraph. Its name has only letters, digits and `_`: `subgraph my-group` and `subgraph "Casa"`, which Mermaid reads, are refused. So is `subgraph g[]`, which Mermaid does not read: `subgraph g` shows the name, `subgraph g[" "]` nothing.
- links between two declared names: `a --> b`, `a -.-> b`, `a --- b`, `a <--> b`, `a --x b`, `a ==> b`, with `|label|` or the label in line (`a -- reads --> b`, `a -. reads .-> b`, `a == reads ==> b`, `a -- reads --- b`, `a <-- reads --> b`, `a -- reads --x b`; both forms on one link is refused); a chain `a --> b --> c` and a group `a & b --> c & d` read as the separate links they stand for; every other link (`--o`, `~~~`, `o--o`, `x--x`, `-.-`, `===`, `<==>`, longer ones) is refused as written.
- `classDef`, `class`, `style`, `linkStyle`: colours, opacity, text size, in Mermaid's own form.
- refused with their line: a name declared twice, a link to a name the block does not have, a link to a legend entry, a legend entry in a fence, a class after `@{ … }` (write `class name classname` on its own line), two figures or two marks on one thing, a corner word on a figure, a class with no `classDef` and no figure (the refusal names the figures holo has and how to describe one; for a class that is a name of a figure of holo, it says only how that figure is written), a block with no thing (an empty `subgraph` or a legend entry counts as one), a name of a thing, a subgraph or a class that Mermaid keeps for itself where it is written (`end`, `class`…), since it would not read the block as written; a subgraph named as something every JavaScript object has (`constructor`, `toString`, `__proto__`…), which Mermaid reads and does not draw.
- a thing and a subgraph are declared alone on their line. A line with a link outside the words of its things is a line of links, where only names stand: `a[one] --> b[two]` and `a["x"] --> b`, which Mermaid reads, are refused; write `a[one]`, `b[two]` and `a --> b` on three lines. A link among the words, as in `a["x --> y"]`, is part of them.
- a line of links is read from left to right, and refused for the first thing in it that is not read: `a -- reads --> my-db --> b` for `my-db`, since a name there has only letters, digits and `_`.
- refused with their line and what to write instead, since Mermaid does not read them or reads something else: a space between a name and its bracket (`a ["x"]`; before the title of a subgraph and before `@{` it passes); `&` without a space on each side; a name `o` or `x`, alone or after digits, stuck to the link that leaves it (`o-->q`, `1x==>q`; `o<-->q` passes); `---`, also after a label in line, stuck to a name that starts with `o` or `x` (`a ---x1`); words with no quotes that hold `( ) [ ] { } |` (between bars, any bracket) or that, in the `[ ]` of a card or a subgraph, start with `/` or `\`; a link with an empty label (`||`, `|""|`, `-- "" -->`); in a label in line with no quotes around it, a quote, or the sign of its own link (`--` in `-- … -->`, `=` in `== … ==>`, `.` in `-. … .->`), or a sign at which Mermaid closes the label and holo does not read it there (`--o` in `-- git log --oneline -->`, `.-` in `-. x .- y .->`); a label never closed (`a -- l`), or in line and stuck to its link (`-- reads-->`).
- refused with their line in the words of a thing, a subgraph or a link, since Mermaid shows something else, or nothing: the code of a character, `#35;` or `&amp;`, also with no `;` where HTML reads it so (`&lt`, `?a=1&copy=2`), in whose place goes the character itself, or, to show the signs, `#35` with no `;` stuck to it, `& amp;` with a space; a `<` stuck to what follows it (`a <b`; `a < b` and `<3` pass) and every tag but `<br>` and the final `<sub>` of a card (`< name>` keeps the word); `%%{` (write `%% {`); `\n`, with a capital letter too, as in `C:\New` (write `<br>`); an icon (`fa:fa-car`); a formula (`$$x$$`); words between quotes that start with a backtick. In the label of `@{ … }` also empty words (`label: ""`), any `\`, words that stand all between two backticks (`` `x` ``), and the signs of Markdown around words (`**x**`, `__init__`), also in an address (`https://x.y/_a_`); `src/**/*.mjs` is read.

## sequenceDiagram

- `participant A as words` (a card), `actor A as words` (a person); `as words` optional. A participant a message names and no line declares comes in where it first appears, as Mermaid does.
- `A->>B: words` (a line, filled head), `A-->>B: words` (dotted, a reply), `A-)B: words` (open head).
- `Note right of A: words`, `Note left of A: words`, `Note over A: words`, `Note over A,B: words`.
- `autonumber`: numbers the messages after it from 1.
- refused until a holo asks: `loop`, `alt`, `opt`, `par`, `critical`, `break`, `rect`, `box`, activation (`+`/`-`), `create`, `destroy`, every other arrow.
- refused with their line, since Mermaid keeps them for itself wherever a name stands, in any case: its own words, such as `loop` and `end`; `title`, `accTitle` and `accDescr` only as the receiver of a message and under a note, `title` also as who speaks with a space before the arrow (`title ->> b`; `title->>b` is read). A name that only begins with one (`parent`, `notes`, `1end`) is read, and the word stays on the page with `participant e as end`.
- refused with their line in any words: `;`, `#` and `<`; the code of a character with `&`, also with no `;` where HTML reads it so (`&lt`, `a&region`; `a & region` and `R&D` pass); `\n`, with a capital letter too; `%%{`; a formula (`$$x$$`); `wrap:` or `nowrap:` at the start; words that stand all between two backticks, with quotes around them (`` "`x`" ``; `` `x` `` passes).

## timeline

- `title words`
- `section words`: the moments after it, up to the next section.
- `moment : event`, `moment : event : event`; `: event` on its own adds to the moment above. A moment has at least one event, a section at least one moment; the words of a moment hold no dot (they are its name for `--move`).
- an event begins at a `:` with a space after it: any other `:` is part of the words of an event or of the title (`z : at 10:30`). `title` and `section` are read with any capital letters.
- refused: `accTitle`, `accDescr`, a direction, everything else.
- refused with their line and what to write instead, since Mermaid does not read them: a `:` in a moment with no space after it (`10:30 : opens`), any `:` in the name of a section, a moment that starts with the word `timeline`.
- refused with their line and what to write instead, since Mermaid does not show them: the moments above the first `section`, when there is one; a moment that starts with `%`, or with `%%` after its first letter; a `#` in a moment (`issue #94 : closed`; `z : issue #94` passes); in any words `%%{`, the code of a character (`#94;`, `&amp;`, also with no `;` where HTML reads it so, as `a&region`; `a & region` and `R&D` pass), `\n`, with a capital letter too, and words that stand all between two backticks, with quotes around them (`` "`x`" ``; `` `x` `` passes). `<` is refused in any words too.

## xychart-beta (or xychart)

- `title "words"`
- `x-axis ["title"] [one, "two words"]`: the categories, and optionally the axis title.
- `y-axis ["title"] 0 --> 100`: the range, and optionally the axis title.
- `bar [1, 2]`, `line [1, 2]`: one value per category, inside the range; one bar and one line at most.
- refused with their line in the words of a title or a category: `<`, the code of a character (`#35;`, `&amp;`, also with no `;` where HTML reads it so, as `a&region`; `a & region` and `R&D` pass), `\n`, with a capital letter too, `%%{`, `%%` at the start, and words that stand all between two backticks (`` "`x`" ``; `` "`npm test` seconds" `` passes).
- refused with their line and the same words in quotes to write, since Mermaid does not read them without: a category with anything but plain letters, digits and `+ - = * # . _ &` (`venerdì`, `a/b`), or with a word of its own (`bar`, `x-axis`).
- refused with their line, since Mermaid puts the values one on the other: a category written twice, and a `bar` or a `line` above the `x-axis`.
- A chart has nothing to name: `--move` names only its block, by its title.

## stateDiagram-v2 (or stateDiagram)

- `s1`: a state, a card with its name; `state "words" as s1`: a card with those words.
- `s1 --> s2`, `s1 --> s2 : label`: a transition, an arrow with its label; each state it names is a card.
- `[*] --> s1`, `s1 --> [*]`: the one start (a dot, named `root_start`) and the one end (a ringed dot, `root_end`), as Mermaid draws them.
- refused until a holo asks: a composite state, fork, join, choice, note, concurrent states, direction, colours (`s1:::hot`), a description under a state, everything else.
- refused with its line: a block with no state.
- refused with their line, since Mermaid keeps them for itself as the name of a state, in any case: its own words, such as `style` and `note`. `end` is read, and so is a name that only begins with one (`styles`); the word stays on the page with `state "note" as n`.
- refused with their line, since Mermaid reads something else: a state with empty words (`state "" as s1`, `state " " as s1`), and a `;` in the label of a transition; a `::` there, or a `:` at its end, which Mermaid does not read.
- refused with their line in the words of a state and in the label of a transition, since Mermaid shows something else, or nothing: the codes, the `<`, the `%%{`, the icons and the formulas refused in a flowchart, every tag, `<br>` too, and `\n`, with a capital letter too, as in `C:\New`.
- in those words a `\` before a sign of punctuation is read as that sign: `state "src/\*\*/\*.mjs" as s` shows `src/**/*.mjs`. It is refused where Mermaid 12 shows it: in an address (`https://x.y/\_a\_`: write `x.y/\_a\_`), and in words that start as a list, a title or a quotation (`1. \*x`, `# \*x`, `> \*x`: write `1\. \*x`) or are struck out (`~\*x~`).
- refused there too, with the same words written with the `\` they need, is a sign with no `\` that opens Markdown in Mermaid 12 or 13: a backtick with another further on, or two backticks alone; a `*` or a `_` stuck to what follows it, with another further on (`src/**/*.mjs`, `_x_`; `a_b_c` and `a * b * c` are read); a `[` with a `](` further on; a `- ` or a `* ` at the start. A state with no words shows its name, so `__init__` is refused too: write `state "\_\_init\_\_" as __init__`.
