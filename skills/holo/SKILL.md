---
name: holo
description: Draw a hand-drawn schema (Excalidraw style, dark theme) that explains a piece of code, a document, an architecture, a flow, who talks to whom, a timeline, a few numbers, the states of a thing, the conversation or a sentence, so a human understands it at a glance; the drawing is written as a text (markdown with one or more Mermaid blocks) that Claude reads back later to find its way in the project. Use when the user runs it, asks for a schema, a diagram, a map, a chart, a sequence, a timeline or a drawing of something, pastes a Mermaid block, wants an existing holo changed ("move this card", "add a step", "it crosses"), opens a .holo.md, or says "holo".
---

# Holo

"Help me, Obi-Wan." A holo is a drawing that appears in the middle of the table and makes a thing understood at a glance. It is one text, `<topic>.holo.md`, seen twice: Claude reads the text, the human looks at the drawing `draw.mjs` makes from it, `<topic>.svg` (TWO_LANGUAGES). The text says one sentence and shows it in one or more Mermaid blocks, each of a type holo draws by hand. The human looks and asks for changes; Claude changes the text and draws it again; when a job on the project comes, Claude reads only the text and knows where things stand. Whoever changes a holo changes the text, never the drawing (TWO_LANGUAGES). Written against Mermaid 12.4.1: every form this file names is proved on that version by the tests of holo; check the version now and then.

## Steps

1. **Read the principles** in `THE-WAY.md`, next to this file. They decide every choice below; cite them by name when they do.
2. **Open what is there first.** When the request is about a holo that exists, run `node ${CLAUDE_PLUGIN_ROOT}/skills/holo/draw.mjs <topic>.holo.md --no-png` before reading it. It answers in one of three ways: `unchanged: <topic>.svg`, the drawing is the text and nothing is written; `the text had changed since <topic>.svg was drawn: drawn again`, and it redraws; or `<topic>.svg` with `moved:`, `wider:` or `taller:` lines under it, the text is the same but holo now makes room the drawing did not have, and it redraws. Each time, what you read is what the human sees (TWO_LANGUAGES). Then read the text, its zone included: it is the whole holo.
3. **Find the reader's question and the reader.** The question is read from the request; say it in one sentence, as what the reader must do after looking (FORM_FOLLOWS_GOAL). The reader is who the request names or lets you guess; with no clue, draw for whoever meets the thing for the first time and say so in the hand-over ("drawn for whoever does not know X"): never ask that (PADAWAN, OBVIOUS). Then pick one real thing and write one sentence, with its name, of what happens to it from one end of the drawing to the other ("the Patatine are one row in MySQL, two documents on Mongo, two prices in the store's init"), and beside it where the source says so: a file and line, a command's output (SAID_FIRST). That sentence and its sources are the head of the text. The path of that one thing is drawn first, the rest grows around it (ONE_CASE); what the sentence does not say is not drawn. The words on the cards are the project's own, found where it already says them, and none invented (THEIR_WORDS). Then the form is the row of "Forms" that answers the question; two questions are two holos (ONE_HOLO).
   **Ask once, only when it is needed**: when the request does not say the question, or two rows answer it. One question, about the goal, never about the form, in the shape of grilling: the reader's goals that remain after discarding the ones that do not fit, four at most, one line each said as what the reader would see ("the steps of the ticket in a row, with the fork at the review" / "refiner, programmer and reviewer in columns, who sends what to whom, in order"), the Mermaid type that follows in brackets, the recommended one first with why. "You choose", or an answer about something else, means the recommended one: draw it, say so in the hand-over, and do not ask again (READER_DECIDES).
   **A Mermaid written by someone else** is not drawn as it is: ask, in that same shape and with the same thrift, what fits it to holo (the reader's goal if the block does not say it, the row that follows, how to rewrite it; which marks of the block holo has no meaning for), keep the received block whole in the text with its source, and draw the rewritten one.
4. **Choose where it lands**: next to what it explains, as `<topic>.holo.md` (for `checkout.ts`, in the same folder, as `checkout.holo.md`; for a whole repository, in its root). If it explains the conversation or nothing that lives in the repository, ask the place once, then never again in the session.
5. **Write the text** as in "The text" below: the sentence and its sources in the head, prose for Claude, the blocks. A block says what is drawn and what is inside what; the prose says what a block cannot (why a thing is where it is, what to open in the code, what the reader does with it) and is never drawn. Words are the reader's, and few: the drawing must work with them covered (AT_A_GLANCE). Whoever has the conversation in front of them writes the text: the question, the sentence and the form are the sense of the holo, and they are not handed to anyone.
6. **Draw it**, with the drawing loop given to an agent on Haiku (FAST): give it the path of the text and this file, and it runs `draw.mjs`, reads what comes back (`new:`, `wider:`, `taller:`, `moved:`, `crosses:`, a refusal), fixes a refusal in the text only when it names a line of the block and the fix is one word, else reports it, and moves and bends with `--move` and `--bend` (see "Drawing") until the command says nothing more to clear or what is left is said; it reports the last lines of the command and the path of the PNG. The first drawing is laid out by the helper, which bends round the cards the arrows that pass over a thing, puts each label where it covers nothing, and says by name what it cannot clear. Then look at the PNG once with the Read tool, you who wrote the text: it is looked at, not read, when position first, then everything else, means something (EVERYTHING_MEANS). From then on every change is a change to the text and one command: the positions live in the zone of the text and come back by name, a new thing lands beside what ties it, a thing whose words grew makes room, and the command says each one.
7. **Check before you hand it over.** The helper measures and refuses what a machine can see; a refusal is fixed in the text or in the move, never worked around (MEASURED). Eyes do the rest: the covered-words test (hide every word in your mind: does the drawing still say its thing?); the table test (cards in rows and columns with only arrows between them is a table: back to step 3, find the one case); arrows, each carrying one verb in one direction ("reads and writes" is two arrows). Two passes are normal (NEVER_FINAL, READER_DECIDES).
8. **Hand it over** with the sentence `draw.mjs` printed, word for word, not a new one (SAID_FIRST), the paths of the `.holo.md` and the `.svg`, who it was drawn for when you guessed, which marks of the drawing are outside the vocabulary when a received Mermaid asked for them, and one question: "does it get looked at, or read?". The reader decides whether it works, not you. The PNG was for looking: delete it unless the user wants it. A block pasted on mermaid.live shows the same things, plainer.

## Forms

First the reader's question, then the form: one question per row, the Mermaid type that answers it and the shades between neighbours. Holo draws by hand the types marked **drawn**; the others are named so you know what Mermaid offers, but a block of theirs is refused with its line (VISIBLE): until a holo asks for one, write the nearest drawn type.

| The reader's question | What is drawn | Mermaid |
| --- | --- | --- |
| What is it, what is it made of? | The thing with its parts inside its fence, each named once. | **flowchart** with fences (drawn); mindmap for a tree of ideas, classDiagram or erDiagram for data with a shape |
| Where does it live, whose is it? | Every piece inside the fence of whoever holds it; the meaning is in the position; outside every fence means nobody's. | **flowchart** with fences (drawn); architecture for machines and services |
| When, what comes first? | Moments on one line, left to right, each with what happened in it, grouped in sections. | **timeline** (drawn); gantt when real durations count; gitGraph for a story of branches |
| How is it done, step by step, with its forks? | Steps in order along the direction written, a choice written as a card like the others, each way out labelled with its condition. | **flowchart** (drawn) |
| Who talks to whom, in what order? | The parties side by side, a lifeline under each, the messages one under the other in time order, each with its verb. | **sequenceDiagram** (drawn) |
| In what state is it, what states can it be in? | The states as cards, the transitions as arrows with what causes them, one start, one end. | **stateDiagram-v2** (drawn); kanban for where each one stands now |
| How are they connected? | Few boxes, arrows each carrying a verb, boundaries; a use case is a flowchart with the persons outside the fence. | **flowchart** (drawn); classDiagram, erDiagram, C4 when the links have a fixed type |
| What is the difference? | Two blocks of the same type side by side, the same pieces in the same place, the side left behind dimmed (`classDef dim opacity:0.45`). A grid of cards is a table: HTML makes tables, a holo does not. | two **drawn** blocks on one page |
| Where does it stand on two criteria? | A quadrant. | quadrantChart |
| How much, how many? | By goal: bars to compare and to see a trend, with the value above each bar. | **xychart** (drawn) to compare; pie for parts of a whole; sankey for where a quantity goes |
| At what height am I looking? | One block per level, the same type, from the whole picture down to the detail; "everything" is this. | **drawn** blocks, one per level; C4 Context, Container, Component for a software architecture |
| Why does it happen? | What provokes what, the mechanism in between, arrows carrying the verb. | **flowchart** (drawn); ishikawa when one effect has many causes |

Distribution, correlation and geography have no Mermaid: say so and do not draw them.

## Marks with a fixed meaning

The reader chooses the marks (step 3). For whoever meets the thing for the first time, a salesperson, only these, and a reader learns them once:

- **Card** = a thing, named with the project's words; a final `<small>…</small>` in its label is its small corner word: when, or how often (`every time`, `written once`, `16 Sep`).
- **Fence** (`subgraph`) = these things stand together; whose they are is its label, top left. Outside every fence = nobody's.
- **Person figure** (`:::persona`, or `@{ shape: person }`) = a human who has to be there, with when beside it ("at night: nobody"). Never a human for a program.
- **Claude's logo** (`:::claude`) = Claude, where it reads, writes or decides; an arrow lands on it as on a person.
- **Arrow** (`-->`) = goes from where the thing starts to where it arrives, its verb written on it; whoever reads or looks stands at the tip. **Dotted** (`-.->`) = a weaker tie: it happens sometimes, or it is only reading (today: becomes, reads).
- **Dimmed card** (`opacity:0.45`) = left behind. **Dashed box** (`:::slot`) = not always there: appears by itself when needed.
- **Segment** (`name[" "]`, a card with no words) = a stretch of a bar, how much is done and how much is left: thin, in the colour of its class, as wide and as tall as `--move` makes it; several stand in a row, touching or a few px apart.
- **Colour and the thick arrow** (`==>`) = one thing per drawing, the one the reason for the drawing makes them mean, said by the legend or by the sentence; never two.

For a reader who already knows them, a developer, four more shapes: **diamond** (`name{"words"}`) = a choice, written only when whoever asks for the drawing asks for a diamond in so many words: it stands out of the style of the rest, so a choice is a card with its ways out labelled; **cylinder** (`name[("words")]`) = where the data stands; **document** (`@{ shape: doc }`) and **cloud** (`@{ shape: cloud }`). Three more links, rare: **open link** (`---`) = stand together, no head; **both ways** (`<-->`) = they talk in both directions, only when one verb really goes both ways; **cross** (`--x`) = it stops here, does not pass. The rest of Mermaid's catalogue (circles, stadium, hexagon, trapezia, `[[ ]]`, `--o`, `~~~`, icons, images) says nothing to anyone and is not written. **Free text** (`:::text`) is a note or a title, not a thing: no arrow lands on it; a **legend entry** (`:::legend`) is a sample of a colour with its sentence, at the top, never inside a fence.

**Direction** is a position and is chosen by whoever writes: `flowchart TB`, `LR`, `BT`, `RL`, and `direction` inside a fence, are drawn in the direction written; persons stand at the start across the column (the left of one that goes up or down, the top of one that goes sideways). A sequence puts its parties in the order of the text; a timeline runs left to right.

## Colour

Colour says one thing per drawing, and only one: who (two parties: neutral colours, say blue and ochre), or a judgement (good, bad, risk: green and red), or a state. Pick the meaning from the form, and when it is not obvious from the drawing itself, say it in a legend at the top (`:::legend` entries). When colour is only the identity of a row, no legend.

Starting values on `#121212`: cards `#2b3340` slate (the default), `#5e2a4b` plum, `#0f3f1b` green, `#5a4512` olive, `#5a1f1f` wine; fences `#1f4e8c` blue (the default) and `#8a5a0a` ochre; words white, the label of an arrow light grey unless `linkStyle` gives its arrow a colour. Colours are given in the block's own words: `classDef mine fill:#5e2a4b` and `thing:::mine`, or `style repo fill:#8a5a0a` on a fence; `opacity:0.45` dims what is left behind.

## The text

`<topic>.holo.md` is markdown: a head with one `Says:` and its `Sources:`, prose for Claude, one or more ```mermaid blocks, and at the end the zone of holo. Only the part of Mermaid holo draws is read, listed in `references/mermaid.md`: every other line of a block is refused with its line number, so nothing is drawn by half.

- **One `Says:` per page**, shown by every block in its way: a block the sentence says nothing of is not drawn (SAID_FIRST).
- **Blocks**: each of one type, valid on its own, drawn one under the other in the order of the text; side by side only in the forms that want it (the difference, the levels). A Mermaid arrow never leaves its block; the tie between two blocks is the same words, the same colour said by the legend, the position.
- **The title of a block** is its `title:` in the frontmatter that opens the block (`---` / `title: the road` / `---`, which mermaid.live shows too), drawn large above it: the name a `--move` of the whole block says, and the prefix of its things (`the road.tu`). With one block it is not needed; with two, a missing or repeated title is refused with its line.
- **The zone of holo** is the HTML comment at the end, written and rewritten by `draw.mjs`, never outside holo: the fingerprints of the text and of the SVG it drew, and one line per thing with where it stands. The human does not see it in the rendered markdown; you read it with the same Read as the text, so "put X to the right of Y" costs one reading. It outlives a deleted SVG.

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

<!-- holo: written by draw.mjs, do not edit
{"drawn":"…","svg":"…"}
{"name":"entry","kind":"card","x":40,"y":94,"width":210,"height":58}
-->
```

A page of two blocks, the flow above and the numbers below, each with its title: see `.scratch/holo-testo/tre-strade.holo.md` of this repository while it lives there.

## Drawing

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/holo/draw.mjs <topic>.holo.md [--no-png] [--excalidraw] \
  [--move <name> <x> <y> [<width> [<height>]]]... [--bend <from> <to> [<label>] [<x>,<y> ...]]...
```

It writes `<topic>.svg` beside the text and the zone at the end of the text, and `<topic>.png` for Claude to look at when it finds Chrome or Chromium in the PATH or in `HOLO_BROWSER` (`--no-png` skips it, and is the first thing to run when you open a holo); `--excalidraw` also writes `<topic>.excalidraw`, to open at excalidraw.com. It prints `says:` and each `source:`, then one line per thing it decided for you:

- **Before anything**, whether the drawing was the text: `unchanged: <topic>.svg` (nothing written) when the zone is of the text as it is, the SVG is there, no `--move` or `--bend` is given and holo would move or widen nothing; when it would (a drawing made before, with a thing under the name of its fence or a fence narrower than its name), it draws, writes and says it as below; when the text changed, `the text had changed since <topic>.svg was drawn: drawn again`, and then the lines below.
- **The first drawing** has no zone: the helper lays each block out (a flowchart as a column of what the arrows chain, the rest at its sides; a sequence as columns; a timeline as a row; a chart on its axes; a state diagram as a flowchart), turns round the cards the arrows that pass over a thing, puts each label where it covers no thing, no label, no name of a fence and no line, and says with `crosses:` what it could not clear: it is never refused for that; look, then retouch.
- **Drawing again** reads every position back from the zone by name: what the text still has stays where it stood (its words grew: the card widens, `wider:`, or takes more lines, `taller:`, the fence around it grows, said the same way, and what stands under it slides down, `moved:`; a card with no room where it stood goes elsewhere, `moved:`; a fence whose name no longer fits widens too, `wider:`, and what stands beside it moves aside; when the name of a fence covers something the fence holds, all it holds comes down together below the name, also what the command put there, the fence grows when it must, `taller:`, and what stands below makes room, each thing said with `moved:` (a fence that moves is said once, for all it holds, and with it each thing it holds that has a `--move` in the same command; what stands exactly where its `--move` put it is not said, but for a size its words made larger); a block of the page over which the one before it in the text grew moves aside or comes down whole, said once by its title, `moved: <title>`; a column of a sequence or a timeline makes room the same way; a section of a timeline whose name no longer fits widens to the right, `wider:`, its moments stay and what comes after moves; a moment taken out of a section leaves the others where they stood, the fence follows them, and if its name then reaches further right, what comes after moves, each moment said with `moved:`; drawing again after such a correction is not refused), what the text dropped disappears, what is new lands beside what ties it, inside its fence, said with `new:`; a renamed title is a new block. A small correction is one command, well under a second, and never stops.
- **`--move <name> <x> <y> [<width> [<height>]]`** puts one thing where you say and draws again; the rest does not move, unless words that grew or the name of a fence need room (see "Drawing again"). A fence, a participant of a sequence, a moment of a timeline, a whole block named by its title, take what they hold along. The width given to a card stays, and the height of a diamond follows it; a fence, a dashed box or a segment takes width and height; a fence given narrower than its name is drawn as wide as the name needs, from the left edge given, said with `wider:`, and what stands at its right moves aside, said with `moved:`. On a page of more blocks a name is `<title>.<name>`, or the name alone when one block alone has it. `--move` and `--bend` can be given more than once: they apply in order, the last of the same thing wins, the drawing is judged once with all of them, and a refusal names the `--move` or `--bend` to change.
- **`--bend <from> <to> [<label>] <x>,<y> ...`** makes that arrow pass through the points, to go round a card; the label tells which arrow when two go between the same things; with no points the arrow loses its bends. Bends stay in later drawings and follow their ends.
- **Refused**, with every problem listed and nothing written: a text holo does not read (the line and why); a drawing that fails a measure (a word wider than its card, cards overlapping, a thing half in a fence (a card, a segment, a slot, a text, a person, Claude, the start or the end of a state), an arrow pointing at nothing, a thing outside the fence the text puts it in, a title covered, an arrow over a thing that a `--move` or a `--bend` of this command brought it to: one that already passed over it without them, or that the room for the name of a fence brought there, is only said); an SVG beside the text that was changed outside holo (its fingerprint is not the zone's): `holo did not draw over <topic>.svg: it was changed outside holo, so nothing done there is lost. Move the file away (or delete it) and draw again`. The refusal names where to fix it: the text with its line, or the `--move`/`--bend` to change.
