---
name: the-way-setup
description: Set up, or check, a project's principles. Puts THE-WAY.md and THE-WAY-USAGE.md in the repo root and the two import lines at the top of CLAUDE.md. Use when the user wants principles in a project, wants to move an existing principles file to THE-WAY.md, or wants to check that the setup is still right.
---

# The way: setup

Give the project one file of principles, `THE-WAY.md` in the repo root, and one file with the instructions on how to use it, `THE-WAY-USAGE.md`, next to it. The project's `CLAUDE.md` imports both with two lines. Everything lives in the project, so it works for anyone who opens it, with or without this plugin.

The fixed texts to write are at the end of this file, under "Fixed texts". They exist only in English: write them in the language of the project (see step 1).

## For every step

- **Ask before writing.** Say exactly which files you will create or change, then wait for a yes. Always, also on a new project. When another `the-way-` skill called you, do the same: it did not ask anything, it leaves the check and the yes to you. If everything is in order, say nothing and hand back.
- **Never invent principles.** The file you create has no principle in it. Finding them is `the-way-discover`.
- **Say what is wrong.** If something is missing or off, say it in plain words; never skip it silently.
- Do not commit. Do not touch anything but `THE-WAY.md`, `THE-WAY-USAGE.md`, `CLAUDE.md`, and the file you are renaming.
- `THE-WAY-USAGE.md` is always rewritten whole, never edited by hand. `CLAUDE.md` gets no markers: only the two import lines.

## 1. Look

In the repo root of the project you are in:

- Is there a `THE-WAY.md`? A `THE-WAY-USAGE.md`? What does its first line say?
- Is there a file that holds principles in another form or under another name (`PRINCIPI.md`, `PRINCIPLES.md`, a constitution file imported by `CLAUDE.md`)? If unsure which file it is, ask.
- Does `CLAUDE.md` exist? Does it have the lines `@THE-WAY.md` and `@THE-WAY-USAGE.md`? Does it have an old block between `<!-- the-way:start` and `<!-- the-way:end -->` (written by setup 0.1.1)?
- Which language does the project use? Read the existing `CLAUDE.md`, README and docs. The fixed texts are in English: translate them faithfully into the project's language, English included as is.
- The version of this plugin is **1.4.1**. It is written here because reading the plugin's own files can be refused; it must always equal `version` in `.claude-plugin/plugin.json`, so both change together at every release.

## 2. Pick the case

**A. The project has no principles.** Ask permission to create `THE-WAY.md` (empty: opening line and the two sections, Result and Work, with their fixed lines and nothing under them), to create `THE-WAY-USAGE.md`, and to put the two import lines at the top of `CLAUDE.md` (creating the file if needed). Name the language you will use. After the yes, write all.

**B. The project has principles in another form or file.** Ask permission to: rename the file to `THE-WAY.md` (`git mv` if it is tracked); bring it to the single form; update every `@old-name` import in `CLAUDE.md` files; create `THE-WAY-USAGE.md` and add its import line. The single form:
- opening: the fixed title and line of the fixed texts below;
- `## Result` always (fixed line), `## Work` only if the project has principles of how it works (fixed line); if the file has primary and secondary principles, divide them as in the migration of step 2C;
- each principle on one line: `**NAME** — sentence`, NAME in uppercase letters, with `_` for spaces; no number, no origin sentence or date;
- other free paragraphs may stay.

The words of a principle change only with the yes of whoever leads the project. Removing numbers and origin sentences is allowed; if bringing a principle to the form would change its words, show the change and ask. Then list the other places that still mention the old file name (grep the repo). For each, propose one of two fixes: a line that only tells the reader to read the principles file (or repeats what `THE-WAY.md` already says) is now a copy of the import, so propose removing it; any other line, propose updating the name. Apply only after a yes: the user decides.

**C. The setup already exists.** Check, and report each point as ok or not ok:
1. `THE-WAY.md` exists and has the opening, the sections and the one-line form;
2. `CLAUDE.md` has the lines `@THE-WAY.md` and `@THE-WAY-USAGE.md`;
3. `THE-WAY-USAGE.md` exists and its first line carries the version of this plugin. Compare only that number: same version → ok; older version, or no version line → not ok, propose rewriting the whole file with the current text; do not compare the rest of the text. After that rewrite, the plugin has changed since the principles were written. If `THE-WAY.md` still has the old sections `## Primary` and `## Secondary` (before 1.1.0), first divide the whole file in one go: read every principle, ask the two questions of `the-way-new` ("Result or Work") of each, and show one proposal as a table with four columns: name, the sentence as it is in the file (whole, never left out: the leader decides on the sentence, not on the name), list, doubt. The new file has `## Result` and `## Work` with their fixed lines, the sentences unchanged, the order kept. One yes covers all. Ask a question only about a principle in doubt. When the answer is "both", do as `the-way-new` says under "Result or Work": one name in both lists, one sentence per list, the sentence at hand kept whole, split or completed as it allows, the missing side left to be written later if the leader says so. In the same proposal, name the lines of `CLAUDE.md`, or of other files of the project, that say the principles do not cover how we work, and offer to adjust them with the same yes. Then pass every principle of `THE-WAY.md` to `the-way-new` (call the `Skill` tool with `alecsplus-skills:the-way-new`), one at a time, in the order of the file, to read it again against its criterion. A principle that passes is not mentioned; for one that fails a point, `the-way-new` proposes the fixed line and asks its yes. This happens by itself, no yes asked for it, also when another `the-way-` skill called you: it comes before the work that skill was asked;
4. `CLAUDE.md` has no old block between `<!-- the-way:start` and `<!-- the-way:end -->`. If it has one (setup 0.1.1), say so and propose: take the whole block out, from the start marker to the end marker included, put in its place the two import lines (keep `@THE-WAY.md`, which was inside the block), and write `THE-WAY-USAGE.md`.

If all is right, say so in one line ("in order", in the project's language); if another `the-way-` skill called you, say nothing and hand back. For whatever is not, say what differs and propose the fix; apply it only after a yes. Do not touch the principles themselves.

## 3. Close

Say in two lines what was written and where. Then, in every case, if `THE-WAY.md` has no principle yet, add one line suggesting the next step. If the project already has some substance (a `CLAUDE.md` with more than the import lines, docs, or a git history beyond a few commits), suggest first `/alecsplus-skills:the-way-discover`, which finds the principles the project already follows, and as the alternative `/alecsplus-skills:the-way-new`, which writes one. If the project is practically empty, suggest them the other way round: `the-way-new` first, `the-way-discover` as the alternative. Nothing more.

## Fixed texts

These texts are the only ones the skill writes into a project. They are written here once, in English. Write them in the language of the project: same meaning, same order, same shape (`**NAME** — sentence`, the import lines). Never add or remove a line when translating. Names of files, commands and the `NAME` of a principle stay as they are.

### THE-WAY.md, empty

```markdown
# Principles

These apply to everything done in this project, including what is not yet named. When a principle guides a choice, cite it by name.

## Result

The principles in this list say the qualities the result will have. A Mandalorian who orders an armour asks for this: that it stops a blaster shot and weighs little. That is why they want it in beskar.

## Work

The principles in this list say how we work to get there. The Armorer works one piece at a time, and nothing leaves the forge that she has not hammered herself: it holds for a helmet and it holds for a ring. This is the forge.
```

### Lines for CLAUDE.md

At the top of the project's `CLAUDE.md`, before any other content. Nothing else in the file is touched. If `CLAUDE.md` does not exist, the file is created with only these two lines. A line already there is not written twice.

```markdown
@THE-WAY.md
@THE-WAY-USAGE.md
```

### THE-WAY-USAGE.md

The whole file, always rewritten whole. The first line carries the plugin version (`<version>`, the version given in step 1) and is translated like the rest.

```markdown
*Written by `/alecsplus-skills:the-way-setup` <version>: rerun it to update.*

## Principles

The project's principles are in THE-WAY.md, imported in CLAUDE.md. They apply to everything done in this project, including how we work.

How to use them:
- Before doing, proposing, answering or asking anything, compare the road with the principles, all of them, and write at the top of the message which ones decided it and how ("Principles: NAME → …"). If one decides, do not ask: do. A message without that comparison is not written: if you cannot name any principle, read the list again.
- Try first: if you already know what the person would answer, a principle has decided. The answer that looks too obvious is the answer.
- Ask only when no principle decides or two pull in opposite directions. Then the question carries its comparison right under it, starting with the words "the principles do not decide:" and saying which two principles pull in opposite directions (X toward B, Y toward A).
- Never go against a principle in silence: if a choice goes against one, say which one and why before doing it, in the same top line, with a red triangle before its name ("🔻 NAME → why").
- When a principle closes a question you were about to ask, say so in the same top line, with a grey question mark before its name ("❔ NAME → what it decided"): no question, no words added.
- The same holds for a "to decide" coming back from a subagent's report: compare first, then ask only if needed.
- End every task you give to a subagent with this line: "In the report, next to each choice, write the principle that decided it." Do not copy any principle into the task.
- A rule said for the whole project is a principle waiting to be named: find what the project wants behind it and propose that, not the rule. A new or changed principle goes through the criterion of the `the-way-new` skill and the yes of whoever leads the project.
- Grilling in this project goes through `/alecsplus-skills:the-way-grilling`: when a skill, a ticket or a map says "grilling", call that one.
```
