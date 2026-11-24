---
name: holo
description: Draw a hand-drawn schema (Excalidraw style, dark theme) that explains a piece of code, a document, an architecture, the conversation or a sentence, so a human understands it at a glance. Use when the user runs it, asks for a schema, a diagram or a drawing of something, or says "holo".
---

# Holo

"Help me, Obi-Wan." A holo is a drawing that appears in the middle of the table and makes a thing understood at a glance. You build it with a short script on the helper module beside this file, which writes an `.excalidraw` file; `render.mjs` draws it with rough.js, in a hand-drawn line and Excalifont letters, and gives you a PNG to look at.

## Steps

1. **Read the principles** in `THE-WAY.md`, next to this file. They decide every choice below; cite them by name when they do.
2. **Find the reader's question**, read from the request itself; ask only if the request does not say it. Say it in one sentence, as what the reader must do after looking, for someone who meets the thing for the first time (FORM_FOLLOWS_GOAL, PADAWAN). Then pick one real thing and write one sentence, with its name, of what happens to it from one end of the drawing to the other ("the Patatine are one row in MySQL, two documents on Mongo, two prices in the store's init"), and beside it where the source says so: a file and line, a command's output (SAID_FIRST). That sentence and its sources are what this step produces, and they are the script's header. The path of that one thing is drawn first, the rest grows around it (ONE_CASE); what the sentence does not say is not drawn, and never the pieces of the system in place of the thing that goes through them, unless the question is about the pieces. If no sentence comes, or no source, ask the user that one thing, once. The words for the cards are the project's own: look for them where it already says them, in its code, its documents, how people call things, and invent none (THEIR_WORDS). Then the form is the one from the table below that answers the question. Two questions are two holos, one file each (ONE_HOLO).
3. **Choose where it lands**: next to what it explains, as `<topic>.excalidraw` (for `checkout.ts`, in the same folder, as `checkout.excalidraw` or `checkout-flow.excalidraw`). If it explains the conversation or nothing that lives in the repository, ask the place once, then never again in the session.
4. **Write the script** (`<topic>.holo.mjs` beside the drawing) with the helper, opening with the sentence and its sources as in "The script", and run it. Place every element by hand: where a thing stands, what is aligned, what is left empty all mean something (EVERYTHING_MEANS). Words are the reader's, and few: the drawing must work with them covered (AT_A_GLANCE).
5. **Check before you hand it over.** The helper measures and `save` refuses what a machine can see: a word wider than its card, cards overlapping, an arrow pointing at nothing, a card half in a fence. A refusal is fixed in the script, never worked around (MEASURED). Eyes do the rest: open the PNG with the Read tool; the covered-words test (hide every word in your mind: does the drawing still say its thing?); the table test (if the cards stand in rows and columns and the only other marks are arrows between them, it is a table: go back to step 2 and find the one case); and arrows, each carrying one verb in one direction ("reads and writes" is two arrows). Two passes are normal (NEVER_FINAL, READER_DECIDES).
6. **Hand it over** with the sentence `save` printed, word for word, not a new one (SAID_FIRST), the paths of the `.excalidraw` and the `.svg`, and one question: "does it get looked at, or read?". The reader decides whether it works, not you: expect to redo it. The PNG was for looking: delete it unless the user wants it. The source stays beside the drawing so anyone changes it, in Excalidraw (open the file at excalidraw.com), by editing the script, or by asking you.

## Forms

First the reader's question, then the form: the form answers the question.

| The reader's question | The form | How it is drawn |
| --- | --- | --- |
| What is it, what is it made of? | Portrait: the thing with its parts | The thing in the middle, its parts around or inside it, each named once. |
| Where does it live, whose is it? | Map and fences | Every piece inside the fence of whoever holds it; the meaning is in the position, inside or outside; colour confirms it; outside every fence means nobody's. |
| When, what comes first? | Timeline | One row per moment, left to right. |
| How is it done, what happens step by step? | Flow with its forks | Steps in order, a fork where a choice is made, each branch labelled with the condition. |
| How are they connected? | Network: boxes and arrows | Few boxes, arrows each carrying a verb, boundaries. |
| What is the difference? | Variants side by side | The same scene repeated, the same pieces in the same place in every variant, so only what differs differs. Before and after is two variants: a thick faint divider, the side left behind dimmed (opacity 55). A grid of cards with words in them is a table: HTML makes tables, a holo does not. |
| At what height am I looking? | Levels of zoom | One holo per level, the same thing from the whole picture down to the detail; a request for "everything" is this: one file per level. |
| Why does it happen? | Cause and effect | What provokes what, the mechanism in between, arrows carrying the verb. |

## Marks with a fixed meaning

Offer them as a vocabulary; a reader learns them once.

- **Dashed box** = appears by itself when needed (a standby, one more machine in the peak).
- **Person figure** = someone who has to be there, with when beside it ("at night: nobody").
- **Fence** = who hosts or keeps alive: low-opacity fill plus border, label top left. Outside every fence = nobody's.
- **Small corner word** on a card = when, or how often (`every time`, `written once`, `16 Sep`).
- **Dotted arrow** = becomes, reads; **solid arrow** = moves, sends. Arrows white, 2 px, rare: inside a column the rows already order things.

## Colour

Colour says one thing per drawing, and only one: who (two parties: neutral colours, say blue and ochre), or a judgement (good, bad, risk: green and red), or a state. Never two: if colour says who, red cannot also say danger. Pick the meaning from the form, and when it is not obvious from the drawing itself, say it in a legend at the top, before the drawing: one sample per colour, dash or figure, with the sentence of what it means. When colour is only the identity of a row, no legend.

Starting values on `#121212`: cards `#5e2a4b` plum, `#0f3f1b` green, `#5a4512` olive, `#2b3340` slate, `#5a1f1f` wine; fences `#1f4e8c` blue and `#8a5a0a` ochre; white `#ffffff` for words in cards, a lighter tint of the card's colour for corner words, `#9a9a9a` for notes. Cards have `strokeColor` equal to `backgroundColor`, no visible border, `roughness` 0: a wobbly edge on a filled card leaves double lines. Text at 18 or more, cards cut to their text, the canvas ends where the content ends.

## The script

```js
import { holo } from '${CLAUDE_PLUGIN_ROOT}/skills/holo/holo.mjs';

const page = holo({
  says: 'by day one person reads through the entry and balancer the provider keeps alive; in a peak one more appears by itself',
  sources: ['infra/balancer.tf:12', 'infra/autoscaling.tf:8 (max_size = 2)'],
  background: '#121212',
});
page.legend(20, 20, [
  { sample: 'fence', color: '#1f4e8c', text: 'blue fence: the provider keeps it alive' },
  { sample: 'dashed', text: 'appears by itself in a peak or a failure' },
]);
page.fence(20, 120, 420, 360, 'the provider keeps alive', { color: '#1f4e8c' });
page.card(50, 170, 360, 'entry and balancer', { color: '#1f4e8c' });
page.slot(50, 240, 360, 50, 'one more, by itself');
page.person(520, 290, 'one person, by day');
page.arrow([440, 300], [520, 300], { dotted: true, label: 'reads' });
page.save('topic.excalidraw', { render: true });       // writes topic.excalidraw, topic.svg, topic.png
```

`save` refuses, listing every problem, if there is no sentence or no source or if the drawing breaks what the helper measures, and when it saves it prints `says:` and each `source:`. `page.measure(text, size)` gives the width and height a text will take (0.55 × size per character, 1.25 × size per line), to size what holds it. `page.card` returns its height, so the next element can sit under it. `page.text`, `page.line` and `page.fence` take `opacity` for what is left behind or dimmed.

## Render by hand

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/holo/render.mjs path/to/topic.excalidraw
```

It writes `topic.svg` (self-contained, fonts embedded; it shows in any Markdown with `![](topic.svg)`) and `topic.png` if it finds Chrome or Chromium in the PATH or in `HOLO_BROWSER`. Without a browser it says so and writes only the SVG: then look at the SVG as text and check positions by the numbers. Nothing is installed and nothing goes over the network: rough.js and the fonts are in `vendor/`.

The `.excalidraw` file is plain Excalidraw JSON (`rectangle`, `ellipse`, `diamond`, `line`, `arrow`, `text`, `freedraw`; `fontFamily` 5 is Excalifont; `points` relative to `x, y`; `roundness {"type": 3}` rounds a rectangle), so a file drawn in Excalidraw renders the same way, and one written by the script opens in Excalidraw; it also carries a `holo` field with the sentence and its sources, which Excalidraw keeps.
