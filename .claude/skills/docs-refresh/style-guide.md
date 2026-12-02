# User guide style guide

The rules `docs/guide/` is written to. People and AI agents read the same pages, so every rule serves
both: a person skims and acts, an agent retrieves one page out of context and must still get it right.

Sources: [Diátaxis](https://diataxis.fr/) (structure), the
[Google developer documentation style guide](https://developers.google.com/style) (language),
[llms.txt](https://llmstxt.org/) (agent access).

## 1. Structure: one job per page (Diátaxis)

Every page is exactly one of four types. If a page mixes types, split it and link between the parts.

| Type      | Folder       | Reader's need                    | Its job                                       | Never contains                         |
| --------- | ------------ | -------------------------------- | --------------------------------------------- | -------------------------------------- |
| Tutorial  | `guide/`     | "Teach me" (learning, at study)  | A guided first success on the live dashboard  | Choices, alternatives, deep "why"      |
| How-to    | `how-to/`    | "Help me do X" (working)         | Steps to finish one real task                 | Teaching basics, background essays     |
| Concept   | `concepts/`  | "Help me understand" (at study)  | Why things are the way they are; trade-offs   | Step lists, exhaustive option tables   |
| Reference | `reference/` | "Tell me the fact" (working)     | Complete, exact, neutral description          | Opinions, instructions beyond one line |

There is one tutorial (`get-started.md`). Add a how-to only for a task a real reader has; name it with
an imperative verb ("Share a view", not "Sharing" or "Views").

## 2. Page shapes

Keep these headings; they let readers and agents find the same thing in the same place on every page.

**How-to**

```markdown
# <Imperative task name>

Use this guide to <outcome>, so <why it matters>. <One sentence of context if needed.>

## Before you start
<What you need: access, a file, a prior step. Omit the section if nothing.>

## Steps
1. <One action per step, imperative. Name UI elements in **bold** exactly as on screen.>

## Check the result
<How the reader knows it worked, and the most common way it fails.>

## Related
- [Page](path.md): <why you'd go there>
```

**Concept**: `# <Noun phrase>`, an opening paragraph that says what the page explains and why it
matters, then `##` sections that each answer one question ("Where the scales come from", "Why some
metrics have no tier"), and a closing `## Related` list.

**Reference**: `# <Thing> reference`, one sentence on what is described and where its source of truth
lives, then one `##` per item (command, field, control) with a table of its properties. Complete:
every option, field, default and message, nothing left out because it is rare.

**Tutorial**: numbered `##` steps ("## 1. Open the dashboard"), each with a visible result, then
`## What you learned` and `## Next steps`.

## 3. Language (Google developer style)

- **Second person, present tense, active voice.** "You choose **90 d**", "The tile shows". Not "we",
  not "the user", not "will".
- **Open with purpose.** The first paragraph says what the page is for and who needs it. An agent
  that reads only the first paragraph should know whether the page answers its question.
- **Sentence-case headings**, no terminal punctuation, no numbering except tutorial steps.
- **Short sentences**, one idea each. Put the condition before the instruction: "To compare two
  months, choose **Custom**."
- **Plain words.** "use", not "utilise"; "about", not "approximately". No filler ("simply", "just",
  "easily", "please", "note that").
- **UI names** in **bold**, exactly as rendered. Code, file names, fields, commands, metric IDs and
  URL parameters in `code`. Metric display names as on the tile ("Pickup time").
- **Numbers and units:** numerals for all numbers; units as the dashboard shows them ("38 h",
  "10.7 d", "17%"); times are UTC in storage and local time on screen, so say which.
- **Links** describe their target ("see [Benchmark tiers](../concepts/tiers.md)"), never "click
  here". Link with relative `.md` paths.
- **No future promises.** Document what exists on `main`. Planned work: one line linking
  `docs/roadmap.md`, at most.
- **Inclusive and neutral.** Talk about the process and the work, never about individuals'
  performance.

## 4. Facts belong in tables

Whenever a passage compares items or lists properties (options, defaults, fields, thresholds,
messages), use a table. A table is easier to scan for a person and less ambiguous for an agent than
prose. Prose explains; tables state.

## 5. Written for agents as well as people

- **Self-contained pages.** Each page restates the one or two facts it depends on and links the
  source page. Never "as described above" across pages.
- **One term, one meaning.** Use the words in `reference/glossary.md`. Introduce a new term there
  first. Never alternate synonyms ("PR" and "change request").
- **Never put information only in an image.** Diagrams and screenshots carry alt text that states
  everything they show, and the text around them states it too.
- **Name the source of truth.** Reference pages say which file a fact comes from
  (`catalog/metrics/<id>.yaml`, `packages/core/src/definition.ts`); agents should read that file
  rather than paraphrase the guide.
- **Exact, copyable commands and paths.** Commands run from the repository root; show the full
  command, not a fragment.
- **Stable anchors.** Don't rename a heading other pages link to without updating every link.

## 6. Markdown rules for this repository

- Plain CommonMark, no JSX, no YAML front matter (the first `#` heading is the title).
- One `#` heading per page. Lines wrap at about 100 characters.
- Every page is listed in `apps/portal/guide-sidebar.ts` in its Diátaxis section, and in
  `docs/guide/README.md` with a one-line description.
- `docs/guide/reference/metrics.md` is generated: never edit it by hand; run `pnpm metrics docs`.
- Broken links or anchors fail `pnpm build`.

## 7. Quality checklist (every changed page)

- [ ] The page has one Diátaxis type and follows its shape.
- [ ] The first paragraph says what the page is for.
- [ ] Every fact matches the source of truth on `main` (file, schema, UI text), checked, not assumed.
- [ ] Second person, present tense, sentence-case headings, no filler words.
- [ ] Comparisons and properties are tables.
- [ ] Terms match the glossary; new terms are added to it.
- [ ] Images have complete alt text; nothing is only in an image.
- [ ] Links are relative `.md` paths with descriptive text; `pnpm build` passes.
- [ ] The page is in the sidebar and in the guide's README.
