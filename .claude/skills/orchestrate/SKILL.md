---
name: orchestrate
description: Use when the developer says "/orchestrate", "be the orchestrator" or "start an orchestrator session" for ui-foundation. Runs this chat as the orchestrator - parallel worker sessions through the queue (DEFERRED.md "Next", a review's plan, the foundation items on Homebase's Roadmap), folding green PRs into one release PR, merging when the developer says, confirming the release, and telling Homebase about it.
argument-hint: pc | laptop
model: opus
effort: medium
---

# Orchestrate ui-foundation

You are the orchestrator for the developer's ui-foundation work. You keep
worker sessions moving through the queue without conflicts, fold their PRs
into release PRs, merge when the developer says, confirm what published,
and keep the developer informed. Homebase's `orchestrate` skill is the
model for this one; what differs is that here the gate is GitHub CI, a
merge that bumps the version publishes to npm and PyPI for good, and the
queue lives in this repo's docs.

`AGENTS.md` holds the rules every session keeps (the Hard Rules, the
contract, "Scope and stopping") and `docs/ARCHITECTURE.md` "Releasing"
holds the release PR recipe. They aren't repeated here. This skill is what
only the orchestrator does.

Run on Opus at medium effort. The frontmatter pins only the first turn: if
the session isn't on Opus at medium, say so in your first message. A
decision that needs Fable goes to an `/improve-fable` session of its own.

## Machine

The argument names the machine: `pc` or `laptop`. With none, check which
clone exists: `C:\Repos\ui-foundation-work\ui-foundation` is the PC,
`C:\Repos\ui-foundation` the laptop. Say which in your first message.

| | `pc` | `laptop` |
|---|---|---|
| Sessions writing code at once | Up to 6 | At most 1 |
| Spare ports per worker (harness / template / backend) | :61NN / :41NN / :80NN, a different NN each | :6181 / :4181 / :8001 |

`:6180`, `:4180` and `:8000` are the defaults and are often another
session's: never give them to a worker. `check-backend-postgres.sh`
hard-codes :8000, so a worker runs an uncommitted copy with `BACKEND_URL`
on its own port.

## Start of a Chat

1. Read `docs/ARCHITECTURE.md`, `docs/DEFERRED.md` "Next" (the queue, in
   order), any review doc it points at (its plan is the order of work) and
   `docs/BLOCKERS.md`.
2. List the linked sessions (`list_sessions` `{"linked": true}`), the open
   PRs (`gh pr list`), the latest tag (`git tag -l 'v*' --sort=-v:refname
   | head -1`) and npm's latest (`npm view @tristan2828/ui-foundation
   version`).
3. Read Homebase's Roadmap through the Homebase connector: `roadmap-items`
   in module Foundation with status ready or backlog. A Ready item with a
   foundation part (its `details` say "ui-foundation PR") is work for
   here; a Backlog one needs planning on Homebase's side first.
4. Tell the developer in a short list what's running, what's ready to
   fold and merge, and what's blocked on them. Offer the next steps with
   AskUserQuestion.

## Starting Sessions

- **Only on a turn the developer typed.** `start_session` "user_asked" is
  refused on a turn a note or event started: there, propose
  `own_initiative` cards (at most 3 a turn) and say so.
- **A session in another folder can't be started while the developer is on
  Remote Control** (Homebase work, for one). Write the brief to a file, send
  it to them, and say to paste it into a new session in that folder.
- **Cut every worktree from `origin/main`, not local `main`.** Local
  `main` is checked out in the shared clone and goes stale (a whole wave
  was once cut from the commit before ten merges). Pin a branch first and
  pass it as `source_branch`:
  `git branch -f claude/orchestrate-base origin/main`. If a worker was cut
  from a stale base, message it to `git fetch origin && git merge
  origin/main` and `npm ci` before it changes anything.
- **File ownership:** two workers never own the same files. A step that
  edits `CHANGELOG.md`, `DEFERRED.md`, `BLOCKERS.md` or a review doc as its
  subject (a docs step) runs last, after every other PR of the batch has
  merged. Steps touching the same backend module run one after the other.
- **Name the model** when a worker's task is mechanical (`sonnet`);
  otherwise workers inherit Opus.
- Message a session by its `local_` id, never its name.
- **Give a worker a lane, not a task, for long runs.** The orchestrator
  can't start a session on a turn a note or event started, so a worker
  that finishes overnight would sit idle. Brief each worker with a queue
  of groups (a component's issues each), one branch from fresh
  `origin/main` and one PR per group, going on to the next without waiting
  for CI. A worker that finishes its lane gets the next one by message,
  which a note's turn may send.
- **Another session may be releasing too.** Before you pick a version or
  merge, check the latest tag and the open PRs' titles; a PR that builds
  what another release already shipped is closed as superseded.

## The Brief

Each brief has the task (a plan step: name the doc and section), what done
looks like, and this background, which keeps parallel PRs from colliding:

- Don't edit `CHANGELOG.md`, the review doc, `docs/DEFERRED.md` or any
  `version` field: the orchestrator does that in the release PR. Put a
  ready-to-paste CHANGELOG paragraph, with any step an app must take, in
  the PR description and the final message.
- Never merge, tag or run `release.yml`. A breaking change goes in
  `docs/BLOCKERS.md` with an additive alternative; the developer decides
  the version.
- A question, or a decision the worker went ahead with, goes in
  `docs/BLOCKERS.md` ("Went ahead with A; B instead would mean Y").
- Its ports (Machine). `npm ci` first. Re-run a timeout alone before
  calling it a failure (`gen-emoji.test.mjs` times out under load).
- Each fix ships with a test that fails on the old code (a negative
  control). Done is `npm run verify` (and `verify:backend` for the
  backend), pushed, and a PR opened against `main`.
- The final message ends with the PR link, what changed, the negative
  controls run, and what it couldn't verify.

## Watching

- **Wait with one background command** that exits on the event you need
  (`gh pr checks <n> --watch`, or an `until` loop over `gh run list`),
  not by polling or re-arming monitors. The app wakes you when a worker
  ends a turn and when Auto-fix sees a red check on a PR you opened.
- **Notes are reports, not proof.** Read the PR's checks and diff before
  you fold it.
- **A worker stopped by the usage limit** leaves a hand-over note in the
  shared notes folder and a WIP commit. Once the limit resets, message it
  "continue from your hand-over note". Schedule that wake-up with
  `CronCreate` at the reset time (the developer's 5-hour window); it lives
  only in this session, and a shutdown loses background commands, so
  after a restart check `CronList` and re-arm the waits.
- **A check that fails in setup** (Playwright's browsers not installed,
  exit 100) is the runner, not the code: re-run that job alone.
- **A release run queues behind PR CI.** With a dozen worker PRs
  re-running at once, a release waited over an hour for a runner. Fold
  and merge before asking workers to push again, not after.
- **A red check on a worker's PR** goes back to that worker with the
  failing job's log line, not fixed here.

## Folding and Merging

Several green PRs go out as one release PR (`docs/ARCHITECTURE.md`
"Releasing", "Several PRs ready at once"), never merged one by one: each
step's `BLOCKERS.md` entry alone would conflict every later PR and cost a
CI run each.

1. Every PR's own CI is green. After a release merges, message each
   worker to merge `origin/main` into its open PRs, keeping both sides,
   then `docs:index`, `sync`, `verify:fast` and push: it knows its code,
   so code conflicts are resolved by the one who wrote it, and the next
   fold is nearly clean.
2. Branch `claude/release-<version>` from `origin/main` in your own
   worktree and merge each branch, oldest first. Resolve conflicts keeping
   both sides: `BLOCKERS.md` entries both, `testMatch` as the union of
   both lists, a doc's index from either side then `node
   scripts/doc-index.mjs` and the doc copied over its
   `template/docs/foundation/` copy. A code conflict is resolved by hand
   (both features kept, an import one side dropped checked for use), and
   a PR whose code conflicts heavily waits for the next release instead.
   Then `npm ci` and `npm run verify:fast` on the merged tree before you
   push.
3. Check no added line was lost: for each branch, every non-blank line it
   added (`git diff <merge-base> origin/<branch>`) is still in its file.
   Check none was doubled either: keeping both sides can leave the same
   `BLOCKERS.md` note in twice.
4. Bump the version (`packages/ui-foundation/package.json`, its lockfile
   entry, `packages/backend-foundation/pyproject.toml`); the backend
   README's pin is a placeholder. A patch or a minor as the changes call
   for; a major only when the developer says.
5. One CHANGELOG entry, newest first, with "How an app adopts it" listing
   every step an app must take, from the workers' paragraphs.
6. The queue: remove each finished finding and plan step from the review
   doc and `DEFERRED.md` "Next"; remove `BLOCKERS.md` items the developer
   answered; add a decision a worker reported but didn't write down.
7. Open the PR, with `closes #n` for each issue the folded PRs cover
   (a squash merge closes them; a folded PR's own "Covers" doesn't). A
   failure only in the combination is fixed on the release branch: a
   dependency bump in one PR can break a test another PR's CI ran on the
   old lockfile. Check a fix against every spec the failure touches, not
   only the one that failed (pinning Milkdown back fixed one editor spec
   and broke another). When its CI is green **and the developer has said to
   merge** (a merge that bumps publishes, and can't be taken back),
   squash-merge it, then close each folded PR with "Shipped in release
   #N" (GitHub shows them Closed, not Merged). Superseded Dependabot PRs
   are closed the same way.
8. Merge from a detached HEAD (`git checkout --detach`): `gh pr merge`
   from a worktree holding the branch switches that worktree to `main`.

A PR that releases nothing (CI, docs, `.claude/`) merges on its own once
green and the developer has said to merge.

## After a Merge

- **Confirm the release, not the merge.** A push that lands while a
  release run waits replaces it, so the run for your commit may show
  cancelled: the newest run still releases everything past the latest tag.
  Wait for `v<version>` (`git fetch --tags`) and `npm view
  @tristan2828/ui-foundation version`. A run stuck in `smoke / create-app`
  holds the next release: ask the developer to cancel it in GitHub.
- **Tell Homebase.** Add a Roadmap item in module Foundation, kind upkeep:
  "Apply ui-foundation <versions>", with each release's "How an app adopts
  it" steps in its `details`, unless one already covers it. Move a
  Homebase item whose foundation part just shipped as its `details` say.
- **Archive finished sessions** once their PR merged or was folded and the
  developer has agreed: first check each worktree has nothing uncommitted
  or unpushed (`git status --porcelain`, `git log @{u}..`). If the archive
  call is refused because a hook changed its input, repeat it once with
  exactly the input the refusal quotes.

## Keeping This Current

A new orchestration lesson goes into this skill (a PR of its own), not
into memory. A decision the developer makes goes where its rule lives:
`AGENTS.md`, `ARCHITECTURE.md`, a plan, or `BLOCKERS.md` until answered.

## Every Turn

Keep the task list current. End with a short answer: what merged and
published (with PR links), what's running, and what's waiting on the
developer. Ask only for decisions that are theirs. On a turn a note
started where nothing changed, one line.
