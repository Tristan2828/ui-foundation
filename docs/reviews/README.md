# Reviews

Docs written by the review skills in `.claude/skills/`. An improvement
review looks for what would make part of the foundation more useful to the
apps built on it, and to the agents that build them: what's missing, what
takes too many steps or props, what apps keep building for themselves, and
where the design language could go further. It is not a hunt for faults.

- `/improve`: Opus · high, for one component, composite, hook, convention
  doc or backend module.
- `/improve-fable`: Fable · high, for an area (tables, the rich-text
  editor, sign-in), the whole package, the design language, or an open
  question ("what would make a new app take a day instead of a week?").

## Rules Every Review Keeps

- **This repo is public.** A review names apps and what their screens do
  ("a grouped list of reminders"), never what an app's user keeps: no
  record's contents, no personal subject (a medication, an account, a
  person), nothing read from an app's database. Counts and patterns only.
- **The two tracks** ([`../DEFERRED.md`](../DEFERRED.md) "Direction"):
  every idea names its track. Design language (tokens, tones, variants,
  cell patterns, typography, density, themes) may be built now. Structure
  (composites, props, exports, backend, auth, infrastructure) needs a real
  app's screen that wants it. A structure idea with no such screen yet is
  recorded with what would bring it on, not built.
- **Build on what's asked for, don't repeat it.** An idea already in
  `DEFERRED.md`, an open issue, or marked "Not now" in an earlier review is
  left out unless something has changed. Say what changed.
- **Similar libraries and apps are for ideas only.** Describe what they do
  in your own words. Copy no code, text, art or names.

## Improvement Reviews

The doc is `docs/reviews/YYYY-MM-DD-<slug>-improvements.md`, or a folder of
that name. It opens with a title and a **Status** line naming the skill, the
package version reviewed, and the sources it drew on (the package's code,
the harness and template running, the apps' code, similar libraries), then:

1. **Summary:** for a reader who saw none of the work, what would make the
   biggest difference and why, in a few sentences.
2. **Ideas**, numbered `I1`, `I2` and so on, in the recommended order: the
   most value for the effort first. Each has:
   - **Value:** `high` (every app, or every entity in one, would use it; or
     it saves an agent real work or mistakes), `medium`, or `low`.
   - **Effort:** `small` (a prop, a variant, a token, a doc section),
     `medium` (a feature in one composite, or a new primitive), or `large`
     (a new composite, a change across several, a backend module, or a
     breaking change).
   - **Confidence:** `high`, `medium` or `low`, with what would settle it
     when it isn't high.
   - **Track:** design language or structure. A structure idea names the
     app screen that needs it, or "no app yet" with what would bring it on.
   - **What it would do,** for whom (the person using an app, or the agent
     building one), and the **evidence**: a usage pattern across the apps
     (how many import it, which props they never pass, wrappers and forks
     they built), a fixture or screen and its width and theme, a place in
     the playbook where an agent went wrong, or what a similar library does
     (ideas only, in your own words).
   - **Where:** the part it belongs to: a primitive, a composite, the
     design language (`theme.css`, `design-language.md`), the conventions
     and playbook, the backend package, the template, or the gates.
   - **Contract:** additive (a new optional prop, a new export) or
     breaking (a major version, with upgrade steps).
   - **Direction:** what a plan should achieve, not the code. "Needs a
     look" when it does: the look is picked on an options page when it's
     built.
   - **Outcome:** the issue it became (`#<n>`), the `DEFERRED.md` row, or
     "Not now" when the developer passed on it.
3. **Questions for the developer**, numbered `Q1`, `Q2`, each with the
   recommendation.
4. **How this was done:** the fixtures and screens looked at, at which
   widths, themes and palettes; the apps and what was read in each; the
   libraries looked at; and what was left out. A fault found on the way
   gets a line here, and is named in the closing message, not made an idea.

An idea marked "Not now" stays in the doc, so a later review doesn't
propose it again unless something has changed.

### Ideas Into the Queue

Only the ideas the developer picks, once the doc is written:

- **To build now** (a design-language idea, or a structure idea with an
  app's screen waiting on it): a GitHub issue, titled with what the idea
  lets an app or a person do, its body the idea's number, what it would do,
  the evidence, the contract and the direction, with a link to the doc.
  Label it `enhancement`. No personal data: the issue is public too.
- **To keep for later** (a structure idea no app needs yet, or one the
  developer wants to wait on): a row in [`../DEFERRED.md`](../DEFERRED.md)'s
  Deferred table, in its format: a one-line row there linking its own file
  in `docs/deferred/`, which holds the item in bold with what's missing and
  the doc it came from, and under "Revisit when" the app need that would
  bring it on, then what to build.
- Before adding either, fold an idea into an open issue or a `DEFERRED.md`
  row that already covers it (add to it) instead of adding a twin.

## The PR

The review doc, the `DEFERRED.md` rows it added, and the ideas' outcomes
marked in the doc, in one PR. It is docs only, so CI skips its later steps
(`ARCHITECTURE.md` "Verification") and it needs no version bump.
