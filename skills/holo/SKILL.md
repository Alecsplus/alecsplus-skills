---
name: holo
description: Draw a hand-drawn schema (Excalidraw style, dark theme) that explains a piece of code, a document, an architecture, the conversation or a sentence, so a human understands it at a glance; the drawing is written as a text (markdown with a Mermaid block) that Claude reads back later to find its way in the project. Use when the user runs it, asks for a schema, a diagram, a map or a drawing of something, wants an existing holo changed ("move this card", "add a step"), or says "holo".
---

# Holo

"Help me, Obi-Wan." A holo is a drawing that appears in the middle of the table and makes a thing understood at a glance. It is two files of the same thing: a text, `<topic>.holo.md`, written for Claude, with one Mermaid block that says what is drawn; and the drawing, `<topic>.svg`, that `draw.mjs` makes from the text, for the person to look at. The person looks at the drawing and asks for changes; Claude changes the text and draws it again; when a job on the project comes, Claude reads only the text and knows where things are. Whoever changes a holo changes the text, never the drawing.

## Steps

1. **Read the principles** in `THE-WAY.md`, next to this file. They decide every choice below; cite them by name when they do.
2. **Find the reader's question**, read from the request itself; ask only if the request does not say it. Say it in one sentence, as what the reader must do after looking, for someone who meets the thing for the first time (FORM_FOLLOWS_GOAL, PADAWAN). Then pick one real thing and write one sentence, with its name, of what happens to it from one end of the drawing to the other ("the Patatine are one row in MySQL, two documents on Mongo, two prices in the store's init"), and beside it where the source says so: a file and line, a command's output (SAID_FIRST). That sentence and its sources are what this step produces: they are the head of the text. The path of that one thing is drawn first, the rest grows around it (ONE_CASE); what the sentence does not say is not drawn, and never the pieces of the system in place of the thing that goes through them, unless the question is about the pieces. If no sentence comes, or no source, ask the user that one thing, once. The words for the cards are the project's own: look for them where it already says them, in its code, its documents, how people call things, and invent none (THEIR_WORDS). Then the form is the one from the table below that answers the question. Two questions are two holos, one file each (ONE_HOLO).
3. **Choose where it lands**: next to what it explains, as `<topic>.holo.md` (for `checkout.ts`, in the same folder, as `checkout.holo.md`; for a whole repository, in its root). If it explains the conversation or nothing that lives in the repository, ask the place once, then never again in the session.
4. **Write the text** as in "The text" below: the sentence and its sources in the head, prose for Claude, one Mermaid block. The block says what is drawn and what is inside what; the prose says what the block cannot (why a thing is where it is, what to open in the code, what the reader does with it). Words are the reader's, and few: the drawing must work with them covered (AT_A_GLANCE).
5. **Draw it**: `node ${CLAUDE_PLUGIN_ROOT}/skills/holo/draw.mjs <topic>.holo.md`. The first drawing is laid out by the helper, which bends round the cards the arrows that pass over a thing, puts each arrow's label on the side where it covers nothing, turns an arrow that still passes over a label round it, and tells, by name, what it cannot clear (`crosses:`). Then look at the PNG once with the Read tool and retouch with `--move` and `--bend` (see "Drawing") until it is looked at, not read: position first, then everything else, means something (EVERYTHING_MEANS). From then on every change is a change to the text and one command: the positions live inside the SVG and come back by name, a new thing lands beside what ties it, a thing whose words grew makes room, and the command says each one by name. A small correction never stops the command; what a hand puts (a `--move`, a `--bend`) that breaks a measure is refused with the name of what to fix.
6. **Check before you hand it over.** The helper measures and refuses what a machine can see: a word wider than its card, cards overlapping, a card half in a fence, an arrow pointing at nothing, a thing the text puts in a fence that stands outside it, an arrow passed over a thing that a `--move` or a `--bend` of this command brought it to. A refusal is fixed in the text or in the move, never worked around (MEASURED). Eyes do the rest: the covered-words test (hide every word in your mind: does the drawing still say its thing?); the table test (if the cards stand in rows and columns and the only other marks are arrows between them, it is a table: go back to step 2 and find the one case); and arrows, each carrying one verb in one direction ("reads and writes" is two arrows). Two passes are normal (NEVER_FINAL, READER_DECIDES).
7. **Hand it over** with the sentence `draw.mjs` printed, word for word, not a new one (SAID_FIRST), the paths of the `.holo.md` and the `.svg`, and one question: "does it get looked at, or read?". The reader decides whether it works, not you: expect to redo it. The PNG was for looking: delete it unless the user wants it. The text stays beside the drawing so anyone changes it, by editing the text or by asking you; the Mermaid block pasted on mermaid.live shows the same things, plainer.

## Forms

First the reader's question, then the form: the form answers the question.

| The reader's question | The form | How it is drawn |
| --- | --- | --- |
| What is it, what is it made of? | Portrait: the thing with its parts | The thing in the middle, its parts around or inside it, each named once. |
| Where does it live, whose is it? | Map and fences | Every piece inside the fence of whoever holds it; the meaning is in the position, inside or outside; colour confirms it; outside every fence means nobody's. |
| When, what comes first? | Timeline | One row per moment, left to right. |
| How is it done, what happens step by step? | Flow with its forks | Steps in order, a fork where a choice is made, each branch labelled with the condition. |
| How are they connected? | Network: boxes and arrows | Few boxes, arrows each carrying a verb, boundaries. |
| What is the difference? | Variants side by side | The same scene repeated, the same pieces in the same place in every variant, so only what differs differs. Before and after is two variants: the side left behind dimmed (`classDef dim opacity:0.45`). A grid of cards with words in them is a table: HTML makes tables, a holo does not. |
| At what height am I looking? | Levels of zoom | One holo per level, the same thing from the whole picture down to the detail; a request for "everything" is this: one file per level. |
| Why does it happen? | Cause and effect | What provokes what, the mechanism in between, arrows carrying the verb. |

## Marks with a fixed meaning

Offer them as a vocabulary; a reader learns them once.

- **Card** = a thing, named with the project's words; a final `<small>…</small>` in its label is its small corner word: when, or how often (`every time`, `written once`, `16 Sep`).
- **Diamond** (`name{"words"}`, or `name@{ shape: diam, label: "words" }`) = a choice: a question the thing waits on, with the ways out as arrows.
- **Cylinder** (`name[("words")]`, or `name@{ shape: cyl, label: "words" }`) = where the data stands.
- **Dashed box** (`:::slot`) = appears by itself when needed (a standby, one more machine in the peak).
- **Person figure** (`:::persona`) = a human who has to be there, with when beside it ("at night: nobody"). Never a human for a program.
- **Claude's logo** (`:::claude`) = Claude, where it reads, writes or decides; an arrow lands on it as on a person.
- **Fence** (`subgraph`) = who hosts or keeps alive: low-opacity fill plus border, label top left. Outside every fence = nobody's.
- **Free text** (`:::text`) = a note or a title, not a thing: no arrow lands on it.
- **Legend entry** (`:::legend`) = a sample of a colour with its sentence, drawn at the top, before the drawing; never inside a fence.
- **Arrow** = goes from where the thing starts to where it arrives; whoever reads or looks stands at the tip. **Dotted** (`-.->`) = becomes, reads; **solid** (`-->`) = moves, sends. **Open link** (`---`) = two things that stand together, no head; **both ways** (`<-->`) = a head at each end, use it only when the one verb really goes both ways; **cross** (`--x`) = the arrow stops here, a cross where it arrives; **thick** (`==>`) = a heavier stroke, with no fixed meaning: it means what the reason for the drawing makes it mean. Keep to `-->` and `-.->` where they say it; a link with two heads is rare. Arrows carry one verb as their label, are rare (inside a column the rows already order things), and can take a bend (`--bend`) to go round a card.

## Colour

Colour says one thing per drawing, and only one: who (two parties: neutral colours, say blue and ochre), or a judgement (good, bad, risk: green and red), or a state. Never two: if colour says who, red cannot also say danger. Pick the meaning from the form, and when it is not obvious from the drawing itself, say it in a legend at the top (`:::legend` entries). When colour is only the identity of a row, no legend.

Starting values on `#121212`: cards `#2b3340` slate (the default), `#5e2a4b` plum, `#0f3f1b` green, `#5a4512` olive, `#5a1f1f` wine; fences `#1f4e8c` blue (the default) and `#8a5a0a` ochre; words white. Colours are given in the block's own words: `classDef mine fill:#5e2a4b` and `thing:::mine`, or `style repo fill:#8a5a0a` on a fence; `opacity:0.45` dims what is left behind.

## The text

`<topic>.holo.md` is markdown. Its head carries the sentence and its sources, in these words; the prose around the block is for Claude and is not drawn; the one ```mermaid block is a top-to-bottom flowchart, and only the part of Mermaid a holo draws is read: every other line of the block is refused with its line number, so nothing is drawn by half.

```markdown
# the balancer

Says: by day one person reads through the entry and balancer the provider keeps alive; in a peak one more appears by itself
Sources:
- infra/balancer.tf:12
- infra/autoscaling.tf:8 (max_size = 2)

The provider keeps the entry alive (the blue fence); the one more machine is a standby, so it is a dashed box. Whoever
changes the balancer opens `infra/balancer.tf`.

```mermaid
flowchart TB
  k1["blue fence: the provider keeps it alive"]:::legend
  subgraph provider["the provider keeps alive"]
    entry["entry and balancer<small>always on</small>"]
    more["one more, by itself"]:::slot
  end
  person["one person, by day"]:::persona
  entry -.->|reads| person
  classDef legend fill:#1f4e8c
```
```

What the block can say, one statement per line: `name["words"]`, optionally `:::slot`, `:::persona`, `:::claude`, `:::text` or `:::legend` (`<br>` breaks a line); a card can take a shape: `name{"words"}` (diamond), `name[("words")]` (cylinder), or `name@{ shape: doc, label: "words" }` (document) and `@{ shape: cloud, … }` (cloud), written with the short name Mermaid gives (`diam`, `cyl`, `doc`, `cloud`; a longer alias such as `database` is refused and the short name said); `@{ shape: person, label: "…" }` and `@{ shape: text, label: "…" }` are the same as `:::persona` and `:::text`; a corner word `<small>` goes only on a card with no shape; every other shape of Mermaid (circle, stadium, hexagon, …) is refused with its name; every other link of Mermaid (`--o`, `~~~`, `o--o`, `x--x`, `-.-`, `===`, `<==>`, the longer ones) is refused with the link as written; `subgraph name["label"] … end` for a fence, with only things inside; `a --> b`, `a -.-> b`, `a --- b`, `a <--> b`, `a --x b` or `a ==> b`, with `|label|` or the label written in line (`a -- reads --> b`, `a -. reads .-> b`, `a == reads ==> b`, `a -- reads --- b`, `a <-- reads --> b`, `a -- reads --x b`; both on one link is refused), between two declared names; a chain `a --> b --> c` and a group `a & b --> c & d` read as the separate lines they stand for, left to right, and every name must be declared (a name declared in the line, `a --> b["x"]`, is refused); `classDef`, `class`, `style`, `linkStyle` for colours, opacity and text size; `%%` comments. A name declared twice, an arrow to a name the text does not have, an arrow to a legend entry, a legend entry in a fence, a class without its `classDef` are refused with their line.

## Drawing

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/holo/draw.mjs <topic>.holo.md [--no-png] [--excalidraw] \
  [--move <name> <x> <y> [<width> [<height>]]]... [--bend <from> <to> [<label>] [<x>,<y> ...]]...
```

It writes `<topic>.svg` beside the text, carrying inside it the name and box of every thing, and `<topic>.png` for Claude to look at when it finds Chrome or Chromium in the PATH or in `HOLO_BROWSER` (`--no-png` skips it); `--excalidraw` also writes `<topic>.excalidraw`, with the same boxes, to open at excalidraw.com. It prints `says:` and each `source:`, then one line per thing it decided for you: `new: <name>, in a provisional place beside <what ties it>` (or `at the bottom`), `wider:`/`taller: <name>, <px> so its words fit`, `moved: <name>, …` when a grown thing had to stand elsewhere, and `crosses: arrow <from> → <to> over <thing>` for every arrow that passes over a thing it does not join, `crosses: arrow <from> → <to> over label "<words>" of <from> → <to>` for one that passes over a label, its own too, `crosses: label "<words>" of <from> → <to> over label "<words>" of <from> → <to>` for a label over another, `crosses: label "<words>" of <from> → <to> over <thing>` for a label over a thing, one its own arrow joins too, `crosses: label "<words>" of <from> → <to> over the border of <fence>` for a label across the border of a fence, wholly neither inside nor outside it, and `crosses: arrow <from> → <to> over the name of <fence>` or `crosses: label "<words>" of <from> → <to> over the name of <fence>` for an arrow or a label over the name of a fence, any arrow, also one that joins the fence or goes into it (a label is named with its arrow, since two arrows can carry the same words; these are said at every drawing and never refused), `dropped bends: arrow <from> → <to>` for a bend that no arrow of the text takes any more, and, for a character no font file has, one line on stderr (`render.mjs: no font file has "😀" (U+1F600), in the text "ciao 😀"`): the drawing is written all the same.

- **The first drawing** has no SVG beside the text: the helper lays it out (a column of what the arrows chain, the rest at its sides, people on the left) and turns the arrows that pass over a card round it with a bend, without moving anything; each label goes on the side of its arrow where it covers no thing, no other label, no name of a fence and no line, and stands across the border of no fence, when one side is free (when neither is, it slides along the arrow to the first free place, never in the fifth of the stretch near an end; with no free place it stands where only lines cover it, the border of a fence or a line of an arrow, rather than over a word, a thing or another label, and with no such place either it stands beside the middle of the stretch, in the first place), and an arrow that still passes over a label or the name of a fence is turned round it when that leaves the rest of the drawing as it was, never at the cost of passing over a card. It can take a while and is never refused for an arrow over a thing: the ones it cannot turn are said with `crosses:`; look, then retouch.
- **Drawing again** reads every position back from the SVG by name: what the text still has stays where it stood (also when its words changed: the card widens, what stands under it slides down), what the text dropped disappears, what is new lands beside what ties it, inside its fence, and the fence grows. A small correction (a card, a line, a word, an arrow, a label) is one command, well under a second, and never stops: a crossing it creates is said, not refused.
- **`--move <name> <x> <y> [<width> [<height>]]`** puts one thing where you say and draws again; the rest does not move. A fence takes what it holds along. The width given to a card stays (columns aligned by hand keep their widths); a fence or a dashed box takes width and height. `--move` and `--bend` can be given more than once in one command: they apply in the order given, the last of the same thing (or arrow) wins, and the drawing is judged once, with all of them; a refusal names, for each thing, the `--move` that put it where it stands.
- **`--bend <from> <to> [<label>] <x>,<y> ...`** makes that arrow pass through the points, to go round a card; the label tells which arrow when two go between the same things; with no points the arrow loses its bends. Bends stay in later drawings and follow their ends.
- **Refused**, with every problem listed and nothing written: a text holo does not read; a drawing that fails a measure (a word wider than its card, cards overlapping, a card half in a fence, an arrow pointing at nothing, a thing outside the fence the text puts it in, an arrow over a thing that a `--move` or a `--bend` of this command brought it to; one that already passed over it without them is only said); an SVG beside the text that `draw.mjs` did not write (one of `render.mjs`, or of someone else): it is not overwritten, move it away first. The refusal names where to fix it: the text with its line, or the `--move`/`--bend` to change.

The earlier road, a script `<topic>.holo.mjs` on `holo.mjs` that writes an `.excalidraw` file which `node ${CLAUDE_PLUGIN_ROOT}/skills/holo/render.mjs <file>` draws, still works and is still used by older holos; new holos are texts.
