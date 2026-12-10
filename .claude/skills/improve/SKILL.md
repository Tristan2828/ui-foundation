---
name: improve
description: Opus improvement review of one part of the foundation (a component, composite, hook, convention doc or backend module). It looks for what would make that part more useful to the apps built on it and the agents that build them (what's missing, what takes too many steps or props, what apps keep building for themselves), not for what is broken. It writes a doc in docs/reviews/ and turns the ideas the developer picks into issues or DEFERRED.md rows. Use when the developer types /improve <target>. For an area, the whole package, the design language or an open question, use /improve-fable instead.
argument-hint: <component, composite, hook, convention doc or backend module>
disable-model-invocation: true
model: opus
effort: high
---

# Improvement Review (Opus)

Look at one part of the foundation the way an app and its agent use it, and
write what would make it better: what it lacks, what takes an app too many
steps or props, what apps keep building around it, and where its look could
go further. This is not a hunt for faults. A fault you find on the way gets
one line in "How This Was Done" and a mention in your closing message, not an
idea. The target is this skill's argument; if there is none, ask for one
before anything else.

This skill is written for Opus 5.5 at high effort. The frontmatter pins only
this first turn: if the session isn't on Opus, say so in your first message
and ask the developer to switch it with the model picker.

## Rules for This Review

- **Change no code, settings or other docs.** Your only writes are the review
  doc, the issues and `DEFERRED.md` rows for the ideas the developer picks,
  and the PR that carries them.
- **These need no approval:** reading this repo and the apps' repos, running
  the harness and the template, web searches and pages about similar
  libraries, Context7 docs, screenshots, and retrying a read or a page load
  that timed out.
- **Report every idea,** each with its value, effort and confidence. Don't
  leave out small or uncertain ones: the developer picks.
- **Keep the rules in [`docs/reviews/README.md`](../../../docs/reviews/README.md)
  "Rules Every Review Keeps":** the repo is public (no app's personal data),
  every idea names its track, nothing already queued is proposed again, and
  similar libraries are for ideas only.
- **Everything the package exports is a contract.** Say for each idea
  whether it is additive or breaking (`AGENTS.md` "The rules").
- **A look is not chosen here.** An idea that needs a new look says so; the
  developer picks it on an options page when it's built.
- **Stop and hand over** when an idea needs a call beyond the target: a new
  composite, a change across several, a breaking change, a new dependency.
  Write it as a question (`Q<n>`) with what you saw, mark its idea Fable ·
  high, and carry on.

## Steps

1. **Check the size.** If the target is an area, the whole package, the
   design language or an open question, tell the developer it is an
   `/improve-fable` review and ask before going on.
2. **Learn what it is for.** Read, in this order:
   - the header comment of its file under `packages/ui-foundation/src/` (or
     its module's docstring under `packages/backend-foundation/`), and the
     section of `docs/ARCHITECTURE.md` that covers it;
   - how an app is told to use it: `packages/ui-foundation/conventions/`
     (`AGENTS.md`, and `docs/`: the playbook, design language, cell
     patterns, controls), read through each long doc's index;
   - its fixtures in `packages/ui-foundation/src/fixtures/` and its specs;
   - its rows in `docs/DEFERRED.md`, its open and recent issues
     (`gh issue list --search "<name>" --state all`), its `CHANGELOG.md`
     entries, and earlier improvement reviews of it in `docs/reviews/` with
     the ideas they marked "Not now".

   When this means reading more than about ten files, start a Sonnet
   Explore subagent (`model: "sonnet"`) for the read and ask it for the
   facts you need, with file and line.
3. **See how the apps really use it.** The apps are the repos whose
   `package.json` depends on `@tristan2828/ui-foundation`: checkouts on this
   machine, or found with `gh search code '"@tristan2828/ui-foundation"'
   --filename package.json`. The template counts as one, but only as the
   demo. In each, look for patterns, not content:
   - how many files import it, and which props they pass and never pass;
   - wrappers they built around it, and components of their own that do its
     job or fork it (the strongest sign of a missing variation);
   - `className` overrides, CSS and comments that work around it;
   - their own `docs/BLOCKERS.md`, `docs/DEFERRED.md` or roadmap items that
     ask the foundation for something about it.

   A sweep across several apps is a Sonnet subagent's job: give it the
   target's name and exports and ask for counts, file paths and the
   patterns above. Put counts and patterns in the doc, never an app's
   records or personal subjects.
4. **Use it.** Run the harness (`npm run harness`, its fixtures on :6180; if
   another session holds that port, run it on another one) and the template
   (`npm run dev`, :5180, on the mocks). Do the jobs the target is for at
   laptop and phone width, in light and dark, and on at least two palettes.
   Use the keyboard as well as the mouse. Note each place that takes extra
   steps, looks unfinished, or that an app would have to build itself.
5. **Try building with it.** Read the playbook's steps for a field, column
   or screen that uses the target, as a fresh agent would, and note where
   the doc and the demo disagree, where an agent would have to guess, and
   what an app writes by hand each time that the package could do.
6. **Look at similar libraries.** Pick two to four well-known ones that have
   the same kind of part (shadcn/ui and its blocks, MUI, Mantine, Radix
   Themes, Ant Design, TanStack Table's examples; for a whole screen, an app
   like Notion, Linear or Airtable). Search with WebSearch in standard
   mode, and read their docs (Context7 where it has them). Note what they
   offer that the apps' screens would use, and leave out what they wouldn't.
7. **List the ideas.** Go through each of these for the target:
   - **For the agent building an app:** the same result in fewer props,
     lines or playbook steps; a default that's right more often; a type or
     a lint rule that catches a mistake the docs only warn about.
   - **Missing variations:** what apps built around it or forked.
   - **For the person using an app:** fewer clicks, the keyboard, the phone,
     empty, loading and error states.
   - **Design language:** tones, variants, density, typography, motion, and
     how it reads in both themes and every palette.
   - **Guardrails:** a rule that lives only in prose and could have a
     check.
   - **Backend and AI chats:** what `foundation_backend` or the MCP tools
     could do for it.
8. **Write the doc** in the format of
   [`docs/reviews/README.md`](../../../docs/reviews/README.md) "Improvement
   Reviews".
9. **Ask which ideas go in the queue.** Use AskUserQuestion, multi-select, up
   to four ideas per question, highest value first, each option giving the
   idea's value, effort and track in its description. Turn each picked idea
   into an issue or a `DEFERRED.md` row as "Ideas Into the Queue" says, and
   mark each idea in the doc with its outcome.
10. **Open the PR** (docs only, from a branch off `origin/main`). Merge it
    only when the developer says to.
11. **Close** with a short message for a reader who saw none of the work: the
    three ideas worth the most and why, the issues and rows added, any fault
    found on the way, the questions waiting on the developer, and the PR.
