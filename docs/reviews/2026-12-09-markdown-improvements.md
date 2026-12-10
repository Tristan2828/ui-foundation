# Markdown: Improvements

**Status:** `/improve` (Opus · high), on `@tristan2828/ui-foundation` 6.22.1.
The read-only renderer (`markdown.tsx`), not the rich-text editor. Drawn
from the package's code and specs, the harness running, the conventions,
the apps' code (homebase's `main`, quick-jot, palm-datebook, the template),
and similar renderers (GitHub's, react-markdown's own docs, Notion).

## Summary

Markdown is the package's most used part: 53 places in homebase, 3 in
quick-jot, 1 in the template, and no app renders Markdown any other way.
It's well built; what would help most is in its defaults and in what it's
wired to. Nearly every block use passes `headingFrom="text"` (40 of 46; no
one ever passes the default), so the default is the wrong one for notes
(I1). Every link that isn't a page link opens in a new tab with the
external-link icon, a link into the app (`/tasks/3`) included (I2). And
ticking a task where it's read is wired in 2 of the 17 sections that edit
notes in homebase, though its own writing guide promises it (I3). The rest
are small: a fold-key helper apps already wrote, ranges that don't break
at their dash, tildes that strike through, and the demo.

## Ideas

### I1. `headingFrom="text"` the default

- **Value:** high. **Effort:** small. **Confidence:** medium (would be
  settled by listing the uses that don't pass it and checking that none
  relies on `#` being the top level when the text starts lower).
- **Track:** structure (a default). The screens: every notes section in
  homebase and quick-jot.
- **What it would do:** for the agent, the right outline without a prop:
  the text's own highest heading takes `headingLevel`, so notes that start
  at `##` (a paste, an import, an AI chat's text) never skip a level. For
  text that starts at `#`, nothing changes.
- **Evidence:** homebase passes `headingFrom="text"` at 37 of its 42 block
  uses (the other 11 are `inline`), quick-jot at 3 of 3, the template at
  none of 1; `headingFrom="hash"` is passed nowhere. Several
  homebase uses without it hold notes of the same kind as uses with it.
  The doc tells apps to add it for pasted text, so an agent who forgets
  gets a heading-order gap only axe catches, and only on a record whose
  notes start at `##`.
- **Where:** `markdown.tsx`, `design-language.md` "Written text",
  `add-an-entity.md`.
- **Contract:** a changed default. The look of each heading stays (it
  follows its Markdown level); only the element changes, for text that
  starts below `#`. Q1 asks whether that's a major.
- **Direction:** flip the default, keep `'hash'` for the rare text whose
  `#` is a fixed place in an outline, and drop the "add it for pasted
  text" step from the docs.
- **Outcome:** #579

### I2. Links into the app stay in the app

- **Value:** medium. **Effort:** small. **Confidence:** medium (how often
  notes hold links into the app isn't readable from code; would be
  settled by counting `](/` in one app's stored notes, by the app itself).
- **Track:** structure. The screens: homebase's and quick-jot's notes,
  where a person can link to another record by its address.
- **What it would do:** for the person, a link to an address on the app's
  own site (a path, `/tasks/3`, or the app's own origin) opens in this tab
  through the router, without the external-link icon or "(opens in a new
  tab)"; a link out of the app keeps today's new tab. `pageLink` still
  wins for pages the app names.
- **Evidence:** `MarkdownLink` gives every address that isn't a page link
  `target="_blank"` and the external icon, so a link to another record in
  the same app opens a second copy of the app. The `list` fact already
  draws `to` in this tab and `href` in a new one; the editor's paste keeps
  relative links (`DEFERRED.md`, "a web page's paste keeps what points
  elsewhere"), so they do end up in notes. GitHub opens a link to its own
  pages in the same tab; react-markdown's docs show swapping its link for
  a router link by address.
- **Where:** `markdown.tsx` (`MarkdownLink`, `InlineLink`).
- **Contract:** changes what a relative link does; additive if it's a
  prop (`appLinks`) instead of the default.
- **Direction:** a path or same-origin address goes through the router's
  `Link` (a `<Markdown>` outside a router keeps a plain link), its click
  still stopped from reaching a row in `inline`. The urlTransform is
  unchanged.
- **Outcome:** #580

### I3. Tasks tick wherever the notes can be edited

- **Value:** medium. **Effort:** medium. **Confidence:** medium (would be
  settled by the developer: is ticking on by default what a notes section
  wants?).
- **Track:** structure. The screens: homebase's notes sections (17
  `edit.markdown` editors, ticking wired at 2), quick-jot's notes page.
- **What it would do:** for the person, `- [ ]` boxes tick on any notes
  they can edit, not only on the two views where an agent remembered
  `onTasksChange`. For the agent, one wiring instead of a second save path.
- **Evidence:** homebase's writing guide tells authors task lists "can be
  ticked while reading", yet only its two newest views pass
  `onTasksChange`, both handing it the same save as the section's editor.
  Every section that edits notes has that save already.
- **Where:** EntityView's section with an `edit.markdown` editor and
  `EditableValue` (they own the save), or a `tasks` handler that
  `edit.markdown` returns. EntityView is reviewed apart; this is the
  Markdown side of it.
- **Contract:** additive (opt-out where a section shouldn't tick).
- **Direction:** the section that holds both the editor and the
  `<Markdown>` passes the editor's save as `onTasksChange`, unless the
  app says not to; the reader's conflict rules (a tick on stale text) are
  the editor's.
- **Outcome:** #581

### I4. A fold key helper

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screen: homebase's notes (37 uses).
- **What it would do:** for the agent, `foldKeyFor(app, entity, id,
  field?)` gives the key the docs describe ("name it for the app and the
  record"), so the reader, the editor and NotesOutline always agree, and
  no app writes its own.
- **Evidence:** homebase wrote `notesFoldKey(entity, id, field)` and uses
  it at 28 of the 37 `foldKey`s on `<Markdown>` directly, and on the editors
  and outlines beside them; the naming rule lives in the prop's
  doc only.
- **Where:** `src/lib/` beside the fold store, exported.
- **Contract:** additive.
- **Direction:** one function and the docs' examples moved onto it.
- **Outcome:** #582

### I5. A range never breaks at its dash

- **Value:** low. **Effort:** small. **Confidence:** medium (would be
  settled by a phone-width look at a cell with a range in it).
- **Track:** design language (typography).
- **What it would do:** for the person, `2–3×/day` or `10–12` never wraps
  after the dash, in `inline` and block text alike, without the app
  changing its text.
- **Evidence:** homebase draws doses through a `keepRanges` helper (8
  uses) that puts a word joiner after a dash between two non-spaces before
  handing the text to `<Markdown inline>`, "for the screen only".
- **Where:** a rehype step in `markdown.tsx` (text nodes only, never
  code), `design-language.md`'s typography.
- **Contract:** additive.
- **Direction:** the same rule in the renderer; the stored text is never
  changed.
- **Outcome:** #583

### I6. Only `~~` strikes through

- **Value:** low. **Effort:** small. **Confidence:** medium (would be
  settled by what the editor parses and writes: the two must agree).
- **Track:** structure (what the renderer reads).
- **What it would do:** for the person, `2~3 to 5~6 times` reads as
  written. Today remark-gfm's single-tilde strikethrough is on, so the
  words between the two tildes are struck through ("3 to 5").
- **Evidence:** checked with the package's own remark-gfm: `From 2~3 to
  5~6 times.` parses as text, a `delete`, text. A single `~` is a common
  way to write "about" or a range.
- **Where:** `markdown.tsx`'s `remarkGfm` options, and the editor's, so
  they agree.
- **Contract:** changes rendering of text with two single tildes; `~~`
  keeps striking.
- **Direction:** `singleTilde: false` in both, a round-trip test with the
  editor, and a note in the writing docs.
- **Outcome:** #584

### I7. The template's demo uses the props the playbook teaches

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** structure (the template).
- **What it would do:** for the agent copying the demo, the widget's
  description shows a notes section as the playbook writes one: a
  `foldKey`, ticking (I3, or `onTasksChange`), and `headingFrom` while it
  isn't the default.
- **Evidence:** the template's one `<Markdown>` passes no props, while
  `add-an-entity.md` walks through `headingLevel`, `foldKey`,
  `onTasksChange` and `pageLink`. An agent copies the demo first.
- **Where:** `template/src/routes/widgets/widget-view.tsx`.
- **Contract:** none (the template only).
- **Direction:** after I1 and I3 are decided, so the demo shows the
  final shape.
- **Outcome:** #585

### I8. A copy button on a code block

- **Value:** low. **Effort:** small. **Confidence:** low (no app asks;
  would be settled by a notes or snippets screen where people copy code).
- **Track:** structure, no app yet. Revisit when an app's notes hold
  commands or code people copy out (quick-jot's snippets are the likely
  one).
- **What it would do:** a Copy button at a fenced block's top right,
  beside its language's name, that copies the code and says so.
- **Evidence:** GitHub and most documentation sites have one; quick-jot's
  snippet page renders its body through `<Markdown>` with none.
- **Where:** `code-block.tsx`, shared with the editor.
- **Contract:** additive.
- **Direction:** a small ghost button, its result announced, hidden in
  print.
- **Outcome:** Not now

### I9. Plain long text through `whitespace-pre-line`

- **Value:** low. **Effort:** small. **Confidence:** low (these fields
  may be plain text on purpose; would be settled by the app's plans for
  those fields).
- **Track:** design language (the conventions).
- **What it would do:** for the agent, the conventions say which long
  text is Markdown and which is plain, and how plain long text is drawn,
  so it isn't nine hand-written `whitespace-pre-line` spans.
- **Evidence:** homebase draws nine long text values with
  `whitespace-pre-line` and no `<Markdown>`; the playbook only says long
  Markdown text goes through `<Markdown>`.
- **Where:** `add-an-entity.md`.
- **Contract:** additive (docs).
- **Direction:** a line in the playbook: long text is Markdown unless the
  plan says otherwise, and plain text's one recipe.
- **Outcome:** Not now

### I10. A task tick an AI chat can make

- **Value:** low. **Effort:** medium. **Confidence:** low (no app's MCP
  tools edit notes yet).
- **Track:** structure, no app yet. Revisit when an app's MCP tools let a
  chat tick off items in a record's notes.
- **What it would do:** `foundation_backend` gets the same "flip this
  item's box and nothing else" that `toggleTaskAt` does, so a chat ticks a
  task without rewriting the notes.
- **Evidence:** `src/lib/markdown-tasks.ts` does it in the browser only.
- **Where:** `packages/backend-foundation/`.
- **Contract:** additive.
- **Direction:** a port with the package's test cases shared as fixtures.
- **Outcome:** Not now

## Questions for the Developer

- **Q1. Is I1 a major?** Flipping `headingFrom`'s default changes the
  HTML element of headings in text that starts below `#`, never their
  look. **Recommendation:** a minor with a CHANGELOG line, since the
  outline only gets more correct and nothing visible moves; a major if
  you count any changed element as breaking.

## How This Was Done

- **Harness** on :6184: `app-markdown--default` at 800px and 1440px,
  light and dark (no palette); `app-markdown--inline` and the editor's
  stand-ins were left to the specs. Links, task glyphs, the table and the
  callouts read as designed in both themes.
- **Package:** `markdown.tsx`'s header and props, `MarkdownLink`,
  `InlineLink`, the task wiring; the specs listed in `folding.spec.ts`,
  `markdown-tasks.spec.ts`, `markdown-inline.spec.ts`; a remark-gfm parse
  of single tildes run with the package's own dependencies.
- **Conventions:** `design-language.md` "Written text", cell pattern 1,
  `add-an-entity.md`'s long text and fold sections.
- **Apps:** homebase's `main` (props at all 53 uses, its `notesFoldKey`
  and `keepRanges` helpers, its writing guide), quick-jot (3 uses), the
  template (1). No app renders Markdown any other way; none styles its
  internals.
- **Libraries:** GitHub's rendering (links into the site, copy on code),
  react-markdown's docs (a router link by address), Notion (a page link
  in the same tab). Ideas only.
- **Queue checked:** the December review's step 9 (the merge) and the
  Markdown rows in `DEFERRED.md` (Safari find, a folded table's axe, a
  renamed page's link words, blank lines) are left out.
- **Fault found on the way:** none confirmed. I6 is GFM's own rule, so
  it's an idea, not a fault.
