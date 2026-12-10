# EntityView: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Drawn from the
package's code (`entity-view.tsx`, `entity-view-facts.tsx`), the
conventions (`add-an-entity.md` "The record view" and "View: long text,
quick actions, editing in place", `cell-patterns.md` §17–§18,
`design-language.md`), the fixtures harness running, the three apps' code
and the template, and similar apps (Linear, Notion, Airtable).

## Summary

EntityView is homebase's only record page: 48 of 48. None of its record
pages wraps or forks it. Most of what an app writes around it is
already queued from the other reviews of this round:
- the query's four states (`DEFERRED.md` "Only WidgetCard takes a query");
- the strip's edit and loading (#537, #538);
- Not Found (#545);
- the status maps (#540).

What's left is mostly at the next major. The rail layout's own revisit
condition has come (no app passes `layout="rail"`), and `factsRail` is
passed bare on 42 of 48 pages, so it should be the default (Q1). The new
ideas are small: moving to the previous or next record without going back
to the list (I1), a status fact drawn as its icon (I2), and a check for
two sections with one title, which today collide as React keys (I3).

## Ideas

### I1. Previous and Next Record From the Record Page

- **Value:** medium. **Effort:** medium. **Confidence:** low. Nobody has
  asked for it. An app whose person works down a filtered list, one
  record at a time, would settle it.
- **Track:** structure. No app yet. It would come on when an app's
  person reviews records in a row (an inbox, a triage list).
- **What it would do:** for the person, two arrows (and two keys) in the
  record's header step to the previous and next record of the list it
  was opened from, in that list's order and filters, as similar apps do
  from an issue page.
- **Evidence:** a record page opened from a filtered list in homebase
  can only go back to the list. The DataTable review's #600 gives the
  record page the list's address, which this would build on.
- **Where:** EntityView's header, with the list's order kept by the URL
  hook.
- **Contract:** additive.
- **Direction:** the arrows appear only when the page was opened from a
  list. Needs a look.
- **Outcome:** `DEFERRED.md`, "No previous or next record from a record page".

### I2. A Status Fact Drawn as Its Icon

- **Value:** low. **Effort:** small. **Confidence:** medium.
- **Track:** design language.
- **What it would do:** a rail `status` fact can show its kind's icon
  alone, with the word as its accessible name and tooltip, for a status
  whose word adds nothing ("Owned").
- **Evidence:** homebase's media docs record "an icon-only status fact
  would be a foundation request". The comic page shows "Owned" in words
  because a status fact takes a string. #541 (a status kind's icon alone
  from one export) and #544 (a status as its icon in a narrow column)
  give the icon to tables, not to facts.
- **Where:** `entity-view-facts.tsx`.
- **Contract:** additive (an optional look on the status fact).
- **Direction:** the same icon-only look #544 builds, used in the rail.
- **Outcome:** #636.

### I3. Two Sections With One Title Are Caught

- **Value:** low. **Effort:** small. **Confidence:** medium.
- **Track:** structure (a guardrail).
- **What it would do:** for the agent, a development-time error when two
  of a view's sections share a title. A section's title is its React key
  (`entity-view.tsx`, every `ViewSection key={section.title}`). Two
  "Notes" sections would mix their state, such as an open editor or a
  folded group. The rule "unique on the page" lives in a type's comment
  only.
- **Evidence:** homebase titles a `FormSection` "Notes" 15 times across
  forms, so a view with two "Notes" sections is plausible. No view has
  one today.
- **Where:** EntityView (a dev-only check), or a key from `title` and
  `tab` together.
- **Contract:** additive.
- **Direction:** keying by tab and title removes most collisions. Warn
  in development for the rest.
- **Outcome:** #637.

### Already Queued, Left Out

- **The query's four states:** every homebase view passes `isLoading`,
  `error` and `onRetry` from one query. This is `DEFERRED.md`, "Only
  WidgetCard takes a query", which names EntityView.
- **The strip's figures edited in place (#537) and kept while loading
  (#538):** 41 views pass `strip`.
- **Not Found with a way back:** #545.
- **A status declared once:** #540.
- **Facts holding an action or a tooltip:** homebase's tasks docs say
  the record's Close/Reopen button and tooltip "wait on the foundation".
  Facts have had `action` and `hint` since, so that app note is out of
  date.

## Questions for the Developer

### Q1. EntityView at the Next Major

Two changes are breaking, so they wait for a major:

- **The rail layout's condition has come.** The `DEFERRED.md` row
  "`EntityView layout="rail"` is kept beside the new default" waits for
  "no app passes `layout="rail"` any more". homebase passes `layout` on
  none of its 48 views, and quick-jot and palm-datebook have no record
  page. Its removal takes `mobileOrder`, `railLabel` and `railFields`
  (never passed) with it.
- **`factsRail` on by default.** 42 of 48 homebase views pass a bare
  `factsRail`, and none passes it false.

**Recommendation:** update the `DEFERRED.md` row to say its condition
has come and add the `factsRail` default to it, so both go out in the
next major with upgrade steps. Don't make a major for them alone.
**Fable · high.** **Outcome:** the `DEFERRED.md` row "`EntityView
layout="rail"` is kept beside the new default", updated.

## How This Was Done

- **Harness** (`npm run harness` on :6185):
  - `app/EntityView` Record standard, at 1366px and 375px, light and dark,
    on the Silver palette, with the keyboard through its actions, facts
    and "Empty" folds.
  - The fixture list was read for every layout and state.
- **Apps:**
  - homebase: 48 EntityViews in 47 files, every prop counted. Never
    passed: `layout`, `documentTitle`, `cardStrip`, `detailsTab`,
    `tabsStickyTop`, `mobileOrder`, `printLabel`, `printLook`,
    `railLabel`, `factsRailLabel`, `railFields` and `emptyText`. Also
    read: its `record-edits` builders and its module docs' notes on
    record pages.
  - quick-jot: its note page draws its own header.
  - palm-datebook has no record page.
- **Template:** `widget-view.tsx`, read.
- **Similar apps** (ideas only): Linear's previous and next from an
  issue, Notion's page properties, Airtable's expanded record.
- **Faults found:** none in the package. Homebase's tasks docs carry a
  stale note (facts can't hold an action), named above.
