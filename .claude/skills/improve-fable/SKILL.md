---
name: improve-fable
description: Fable improvement review of an area of the foundation (tables, the rich-text editor, sign-in, the entity playbook), the whole package, the design language, or an open question ("what would make a new app take a day instead of a week?"). It judges what would make the foundation more useful to the apps built on it and the agents that build them, in what order, and why. It writes a doc in docs/reviews/ and turns the ideas the developer picks into issues or DEFERRED.md rows. Use when the developer types /improve-fable <target>. For one component, composite or hook, /improve (Opus) is enough.
argument-hint: <area, question, or an earlier improvement review to take further>
disable-model-invocation: true
model: fable
effort: high
---

# Improvement Review (Fable)

Judge it as the owner of a library that several apps and their agents use
every day: what would make the foundation more useful, and in what order to
build it. The target is this skill's argument. It may be an area, the whole
package, the design language, a question ("what do apps still build for
themselves?", "where does a fresh agent go wrong?"), or an earlier
improvement review the developer wasn't happy with. Read that one as the
thinking so far, and take it further.

This is not a hunt for faults. A fault you find on the way gets one line in
"How This Was Done" and a mention in your closing message, not an idea.

This skill is written for Fable 5.2 at high effort. The frontmatter pins only
this first turn: if the session isn't on Fable, say so in your first message
and ask the developer to switch it. Stay at high: above it, the gain is small
and the cost is two to three times.

## What the Review Must Answer

- What the apps built on the foundation do with this part of it, and what
  they still build for themselves, work around, or leave out.
- Where an agent building an app from the playbook goes wrong or has to
  guess, and what it writes by hand each time.
- What would make it more useful: new variations and composites, better
  defaults, design language, guardrails, backend help, what's needed on the
  phone. A new composite where one is truly needed.
- Which ideas are worth the most for the effort, in what order to build
  them, and why that order, kept to the two tracks
  ([`docs/DEFERRED.md`](../../../docs/DEFERRED.md) "Direction"): design
  language may go first; structure waits for an app's screen that needs it.
- What is the developer's to decide, put as questions with your
  recommendation.

The review is done when its doc is written in the format of
[`docs/reviews/README.md`](../../../docs/reviews/README.md) "Improvement
Reviews", the developer has picked which ideas go in the queue and they are
there, and its PR is open. Work through ordinary obstacles (a port that's
taken, a page that times out, an empty search) rather than stopping. Stop
early only for something that needs the developer.

## How It Works Here

- **You change nothing while reviewing:** no code, settings or other docs.
  Writing the review doc, the picked ideas' issues and `DEFERRED.md` rows,
  and the PR is part of the review and needs no go-ahead.
- **These need no approval:** reading anything in this repo or the apps'
  repos, running the harness and the template, web searches and pages about
  similar libraries, Context7 docs, screenshots, and retrying any read or
  page load.
- **Report every idea,** each with its value, effort, confidence and track.
  Say how sure you are instead of leaving one out; the developer picks.
- **Keep the rules in [`docs/reviews/README.md`](../../../docs/reviews/README.md)
  "Rules Every Review Keeps":** the repo is public (no app's personal data),
  every idea names its track, nothing already in `DEFERRED.md`, an open
  issue or an earlier review's "Not now" is proposed again unless something
  has changed (say what), and similar libraries are for ideas only.
- **How it's really used comes from the apps.** The apps are the repos whose
  `package.json` depends on `@tristan2828/ui-foundation`: checkouts on this
  machine, or found with `gh search code '"@tristan2828/ui-foundation"'
  --filename package.json`. Read them for patterns: which exports they
  import and how often, props never passed, wrappers and local components
  that do a package component's job or fork it, workarounds in `className`,
  CSS and comments, and what their own blockers, deferred lists and roadmaps
  ask of the foundation. Counts and patterns in the doc, never an app's
  records or personal subjects.
- **Everything the package exports is a contract.** Say for each idea
  whether it is additive or breaking; a breaking one is a question for the
  developer as well as an idea.
- **A look is not chosen here.** An idea that needs a new look says so; the
  developer picks it on an options page when it's built.
- **Subagents cost money,** and a subagent with no model runs on Fable.
  Start one only for reading or sweeping that would fill this conversation,
  and name its model: `sonnet` for reading, sweeps across the apps,
  similar-library research and screenshots, `opus` when it must judge.
  Never a Fable subagent, and never one to re-judge your own ideas: put your
  confidence on the idea instead. Brief each with what to look at and what
  to bring back.
- **What you can draw on:** `docs/ARCHITECTURE.md`, `docs/DEFERRED.md`,
  `CHANGELOG.md`, the header comments of `packages/ui-foundation/src/`, the
  conventions apps follow (`packages/ui-foundation/conventions/`: the
  playbook, design language, cell patterns, controls), the issues (`gh`),
  earlier improvement reviews in `docs/reviews/`, the harness's fixtures
  (`npm run harness`, :6180, or another port if a session holds it) and the
  template (`npm run dev`, :5180, on the mocks) at laptop and phone width in
  both themes and several palettes, the apps' repos, and the Fresh UI Build
  (`scripts/consume-test.sh <Entity>`, `docs/ARCHITECTURE.md`
  "Verification") when the question is how a fresh agent fares: ask the
  developer before running it, since it starts an agent of its own.

## Picking With the Developer

Once the doc is written, ask which ideas go in the queue: AskUserQuestion,
multi-select, up to four ideas per question, in your recommended order, each
option giving the idea's value, effort and track. Turn each picked idea into
an issue or a `DEFERRED.md` row as
[`docs/reviews/README.md`](../../../docs/reviews/README.md) "Ideas Into the
Queue" says, and mark each idea in the doc with its outcome. Open the PR
(docs only, from a branch off `origin/main`); merge it only when the
developer says to.

## The Report

The doc's summary and your last message are read by someone who saw none of
the work. Open with the verdict: what would make the biggest difference and
why. Then the ideas in your recommended order, in plain words and full
sentences, with no names you made up along the way. End with any fault found
on the way, the questions waiting on the developer, the issues and rows
added, and the PR.
