# Direction and Deferred

The developer's standing decisions about what gets built, and the queue of
what is left. When another doc disagrees with this one, this one wins, and
the other doc is updated to match. Out-of-scope ideas land here, never in
code. A row is **removed when it ships**: this is a queue, not a log (git
history has every removed row).

This file is kept short enough for one read. Each row of "Deferred" is
one line, its name linked to its own file in [`deferred/`](deferred/),
which holds the whole item and its revisit condition. To add a row, add
both; when it ships, delete both. Flake notes and dated observations go
in the row's file, never here.

## Direction

- **Shared code, not a starter kit** (decided 2026-09-28, shipped as 3.0).
  The foundation-owned layer is the npm package
  `@tristan2828/ui-foundation`, and apps upgrade by bumping its version
  ([`ARCHITECTURE.md`](ARCHITECTURE.md) "Why shared code"). Generic changes
  found in an app are raised here and released, not kept as local variants.
- **Two tracks** (decided 2026-09-20, while building the Game List app).
  *Design language* grows freely and does not wait for a second app or a
  second use: tokens, semantic tones, `Badge` and variant styles, cell
  patterns, typography, density, themes. *Structure* stays need-driven,
  built against a real app's actual screen and not in advance: composites,
  new entry points or exports, backend, auth, infrastructure. Why the
  split: design language is cheap to review by looking at results, and it
  is exactly what an app can't get right alone (contrast, both themes,
  consistency). Structure is where "building forever" is the real risk.
- **Configuration grows from real forks.** A new prop or slot on a
  composite is structure: it is added when an app needs the variation, not
  in advance. Every one so far (`AppShell`'s `nav`/`sidebarExtra`/
  `defaultSidebarOpen`, `EntityForm`'s `danger`, `LoginRoute`'s
  `registerPath`) replaced a fork in Game List.
- **Polish is wanted.** The v1 "doesn't need to be good, needs to be
  reusable" stance was a ship guard, not a design position. Now that a real
  app exists, design-language work is not capped.
- **Review model.** The developer reviews *results* (the running app,
  options pages, screenshots), not every line. The mechanical gates are the
  safety net, and the goal is a foundation strong enough that line-by-line
  review isn't needed.
- **Unchanged:** the Hard Rules (semantic tokens only, shadcn before
  hand-rolling, gateway boundaries, the dependency allowlist). Every
  design-language addition ships with axe contrast coverage in both themes.

## Next

Nothing queued from a review. What step 1 of the December 2026 review
still waits on (the `release` environment, protection for admins, a tag
ruleset) is the developer's, in [`BLOCKERS.md`](BLOCKERS.md).

## Deferred

| Item (detail and revisit condition in its file) |
|---|
| [The template's mock validates far less than the backend](deferred/the-template-mock-validates-far-less-than-the-backend.md) |
| [The template's edit form resets a time of day set through the API](deferred/the-template-edit-form-resets-a-time-of-day-set-through-the-api.md) |
| [The template's Compose file publishes Postgres on all interfaces with a default password](deferred/the-templates-compose-file-publishes-postgres-on-all-interfaces.md) |
| [The template's migrations seed demo widgets and a default-password user into every app](deferred/the-templates-migrations-seed-demo-widgets-and-a-default-user.md) |
| [The package's reference migrations aren't a runnable chain](deferred/the-packages-reference-migrations-arent-a-runnable-chain.md) |
| [A crash inside a query function is never reported](deferred/a-crash-inside-a-query-function-is-never-reported.md) |
| [A render error after an MCP write reports it failed, so the chat writes it twice](deferred/a-render-error-after-an-mcp-write-reports-it-failed-so-the.md) |
| [A table inside a record dialog drops the dialog on its first page, sort or filter change](deferred/a-table-inside-a-record-dialog-drops-the-dialog-on-its.md) |
| [The table's search box round-trips through the router, so the caret can jump](deferred/the-tables-search-box-round-trips-through-the-router-so-the.md) |
| [Two URL-state tables on one route share `page` and `sort`](deferred/two-url-state-tables-on-one-route-share-page-and-sort.md) |
| [`data-table.tsx`, `entity-view.tsx` and `milkdown-editor.tsx` are too big to change safely](deferred/data-table-tsx-entity-view-tsx-and-milkdown-editor-tsx-are.md) |
| [`returnPath` accepts `/\evil.com`](deferred/returnpath-accepts-evil-com.md) |
| [`use-push-devices` retries a 401 and a 422](deferred/use-push-devices-retries-a-401-and-a-422.md) |
| [The `'auth'` and `'environment'` query keys aren't namespaced](deferred/the-auth-and-environment-query-keys-arent-namespaced.md) |
| [Mock login can't sign in an account mock register made](deferred/mock-login-cant-sign-in-an-account-mock-register-made.md) |
| [The widget-layout store has no `storage` listener](deferred/the-widget-layout-store-has-no-storage-listener.md) |
| [`useAction`: the first of two overlapping runs to settle clears `pending`](deferred/useaction-the-first-of-two-overlapping-runs-to-settle.md) |
| [The transport has no timeout](deferred/the-transport-has-no-timeout.md) |
| [A missing mock handler shows "Sign-in expired"](deferred/a-missing-mock-handler-shows-sign-in-expired.md) |
| [The emoji field has about 1,900 tab stops](deferred/the-emoji-field-has-about-1-900-tab-stops.md) |
| [A timer on a locked phone can undercount](deferred/a-timer-on-a-locked-phone-can-undercount.md) |
| [localStorage keys aren't per app or per user](deferred/localstorage-keys-arent-per-app-or-per-user.md) |
| [The TS and Python recurrence engines differ on `COUNT`'s digits and the `times` cap](deferred/the-ts-and-python-recurrence-engines-differ-on-counts.md) |
| [No gate checks whole screens in the plain light or dark theme](deferred/no-gate-checks-whole-screens-in-the-plain-light-or-dark.md) |
| [The specs sleep: 153 `waitForTimeout`s in the package, 23 in the template](deferred/the-specs-sleep-153-waitfortimeouts-in-the-package-23-in.md) |
| [Unit tests never run effects](deferred/unit-tests-never-run-effects.md) |
| [Lint covers less than the Hard Rules say](deferred/lint-covers-less-than-the-hard-rules-say.md) |
| [Rules with no enforcer](deferred/rules-with-no-enforcer.md) |
| [Each app reads every release](deferred/each-app-reads-every-release.md) |
| [The published package is 24.6 MB, 20 MB of it emoji SVGs](deferred/the-published-package-is-24-6-mb-20-mb-of-it-emoji-svgs.md) |
| [Issue #462's 0.4 s merge and `ARCHITECTURE.md`'s 10 ms disagree](deferred/issue-462s-0-4-s-merge-and-architecture-mds-10-ms-disagree.md) |
| [The foundation's own e2e specs still build `AxeBuilder` in default mode](deferred/the-foundations-own-e2e-specs-still-build-axebuilder-in.md) |
| [Tags the comment cleanup missed, from before 4.131](deferred/tags-the-comment-cleanup-missed-from-before-4-131.md) |
| [Milkdown 7.24 (held at 7.23.x since 6.8.0; exactly 7.23.0 since 6.27.0)](deferred/milkdown-7-24-held-at-7-23-x-since-6-8-0.md) |
| [A table under a folded heading can fail axe's scrollable-region-focusable](deferred/a-table-under-a-folded-heading-can-fail-axes-scrollable.md) |
| [Nothing stops a spec building axe from `@axe-core/playwright` directly](deferred/nothing-stops-a-spec-building-axe-from-axe-core-playwright.md) |
| [Some of the foundation's own specs still click a paragraph's middle, then press `End`](deferred/some-of-the-foundations-own-specs-still-click-a-paragraphs.md) |
| [The merge fixtures' `editorWrites` are captured by hand](deferred/the-merge-fixtures-editorwrites-are-captured-by-hand.md) |
| [Board's menu has no group section](deferred/boards-menu-has-no-group-section.md) |
| [Board's `onMove` has no save to call](deferred/boards-onmove-has-no-save-to-call.md) |
| [An ordered board's server writes its own ordering](deferred/an-ordered-boards-server-writes-its-own-ordering.md) |
| [No playbook step for a board](deferred/no-playbook-step-for-a-board.md) |
| [A column can't fold](deferred/a-column-cant-fold.md) |
| [The facts' `count` kind doesn't draw a CountLink](deferred/the-facts-count-kind-doesnt-draw-a-countlink.md) |
| [`ColorField` can't be emptied](deferred/colorfield-cant-be-emptied.md) |
| [A start page per device](deferred/a-start-page-per-device.md) |
| [A session shown on another screen](deferred/a-session-shown-on-another-screen.md) |
| [Recurrence labels and phrases in English only](deferred/recurrence-labels-and-phrases-in-english-only.md) |
| [BYSETPOS, BYHOUR and the rest of RFC 5545](deferred/bysetpos-byhour-and-the-rest-of-rfc-5545.md) |
| [A Windows dev venv has no IANA zones](deferred/a-windows-dev-venv-has-no-iana-zones.md) |
| [`remove_user --keep-rows`](deferred/remove-user-keep-rows.md) |
| [A `create_user` script in backend-foundation](deferred/a-create-user-script-in-backend-foundation.md) |
| [Changing a password leaves AI chat connections alone](deferred/changing-a-password-leaves-ai-chat-connections-alone.md) |
| [The limit's message on Change Password says "sign-in attempts"](deferred/the-limits-message-on-change-password-says-sign-in-attempts.md) |
| [Passkeys (WebAuthn) as the second step](deferred/passkeys-webauthn-as-the-second-step.md) |
| [Turning TOTP on from the app](deferred/turning-totp-on-from-the-app.md) |
| [Encrypting the TOTP secret at rest](deferred/encrypting-the-totp-secret-at-rest.md) |
| [Error reporting's duplicate and per-session counts live in each worker's memory](deferred/error-reportings-duplicate-and-per-session-counts-live-in.md) |
| [Error reports carry no breadcrumbs or request context](deferred/error-reports-carry-no-breadcrumbs-or-request-context.md) |
| [Noticing a newer build before anything fails](deferred/noticing-a-newer-build-before-anything-fails.md) |
| [The app's logo on the login screen](deferred/the-apps-logo-on-the-login-screen.md) |
| [No brand tokens in the package](deferred/no-brand-tokens-in-the-package.md) |
| [Find in page doesn't open folded text in Safari](deferred/find-in-page-doesnt-open-folded-text-in-safari.md) |
| [A renamed page's links keep their old words in the editor](deferred/a-renamed-pages-links-keep-their-old-words-in-the-editor.md) |
| [Print notes comes before the record's own commands](deferred/print-notes-comes-before-the-records-own-commands.md) |
| [Nothing checks a label's case](deferred/nothing-checks-a-labels-case.md) |
| [More graphite main colours](deferred/more-graphite-main-colours.md) |
| [Graphite and Silver's gaps](deferred/graphite-and-silvers-gaps.md) |
| [A light palette is never in the picker](deferred/a-light-palette-is-never-in-the-picker.md) |
| [Major versions not taken](deferred/major-versions-not-taken.md) |
| [TypeScript 7 (native compiler)](deferred/typescript-7-native-compiler.md) |
| [No Widget example of a small set (`MultiPick`, 4.19)](deferred/no-widget-example-of-a-small-set-multipick-4-19.md) |
| [The entity playbook and the Widgets demo give different answers in 11 places](deferred/the-entity-playbook-and-the-widgets-demo-give-different.md) |
| [`EditableValue` is `layout="block"` by default, though nearly every use is inline](deferred/editablevalue-is-layout-block-by-default-though-nearly.md) |
| [The `inPlace` presets cover the plain kinds only](deferred/the-inplace-presets-cover-the-plain-kinds-only.md) |
| [A month and day has no Widget example, no backend check and no `FillInField` kind](deferred/a-month-and-day-has-no-widget-example-no-backend-check-and.md) |
| [An item in a grouped list in place changes group only by editing its field](deferred/an-item-in-a-grouped-list-in-place-changes-group-only-by.md) |
| [AI chats print a sub-record item's reference as its id](deferred/ai-chats-print-a-sub-record-items-reference-as-its-id.md) |
| [Reordering columns](deferred/reordering-columns.md) |
| [The framed list is opt-in](deferred/the-framed-list-is-opt-in.md) |
| [The template's Widgets list still draws its own toolbar](deferred/the-templates-widgets-list-still-draws-its-own-toolbar.md) |
| [A list screen is about 200 lines of the same wiring](deferred/a-list-screen-is-about-200-lines-of-the-same-wiring.md) |
| [A record's own rows are drawn in hand-built tables](deferred/a-records-own-rows-are-drawn-in-hand-built-tables.md) |
| [DataTable's groupings group one page's rows](deferred/datatables-groupings-group-one-pages-rows.md) |
| [EntityView's tabs hold a name and a count only](deferred/entityviews-tabs-hold-a-name-and-a-count-only.md) |
| [`stickyGroupHeadings` is the table layout's](deferred/stickygroupheadings-is-the-table-layouts.md) |
| [`opens` is optional, its lint rule opt-in](deferred/opens-is-optional-its-lint-rule-opt-in.md) |
| [No detail panel in a card layout](deferred/no-detail-panel-in-a-card-layout.md) |
| [The template doesn't open a record over its list](deferred/the-template-doesnt-open-a-record-over-its-list.md) |
| [`OfflineNotice` can't tell a dropped connection from a server that's down](deferred/offlinenotice-cant-tell-a-dropped-connection-from-a-server.md) |
| [`DeleteAction reason` is one optional textarea](deferred/deleteaction-reason-is-one-optional-textarea.md) |
| [`EntityView layout="rail"` is kept beside the new default](deferred/entityview-layout-rail-is-kept-beside-the-new-default.md) |
| [No previous or next record from a record page](deferred/no-previous-or-next-record-from-a-record-page.md) |
| [A stuck tab bar shows the record's name only](deferred/a-stuck-tab-bar-shows-the-records-name-only.md) |
| [StatusMark's `icon` prop is kept though the docs say not to use it](deferred/statusmarks-icon-prop-is-kept-though-the-docs-say-not-to.md) |
| [Two choices on a phone fit by the whole field's width](deferred/two-choices-on-a-phone-fit-by-the-whole-fields-width.md) |
| [A card dialog draws a record's sections only as rows](deferred/a-card-dialog-draws-a-records-sections-only-as-rows.md) |
| [A view's `rule` is single-value filters only, and lasts only while its view does](deferred/a-views-rule-is-single-value-filters-only-and-lasts-only.md) |
| [The facts rail doesn't stick, and long text wraps, not refused](deferred/the-facts-rail-doesnt-stick-and-long-text-wraps-not-refused.md) |
| [A fact has one action, and the record's status is a flag on a fact](deferred/a-fact-has-one-action-and-the-records-status-is-a-flag-on-a.md) |
| [`pageHeader` is the framed look's](deferred/pageheader-is-the-framed-looks.md) |
| [`FormSection` doesn't fold](deferred/formsection-doesnt-fold.md) |
| [The template has no Create from a picker](deferred/the-template-has-no-create-from-a-picker.md) |
| [A single picker's failed Create is silent](deferred/a-single-pickers-failed-create-is-silent.md) |
| [Each date control takes its own `weekStart`](deferred/each-date-control-takes-its-own-weekstart.md) |
| [A typed day with no year is this year's](deferred/a-typed-day-with-no-year-is-this-years.md) |
| [An unreadable typed day on a required field can say two things](deferred/an-unreadable-typed-day-on-a-required-field-can-say-two.md) |
| [A phone's chevron is the field rows' only](deferred/a-phones-chevron-is-the-field-rows-only.md) |
| [A reloaded sub-record can leave the tab named after its parent](deferred/a-reloaded-sub-record-can-leave-the-tab-named-after-its.md) |
| [The picked row lives in DataTable's own state](deferred/the-picked-row-lives-in-datatables-own-state.md) |
| [Read-only entity path in the playbook](deferred/read-only-entity-path-in-the-playbook.md) |
| [Rich text: the editor's own Markdown style inside an edited block](deferred/rich-text-the-editors-own-markdown-style-inside-an-edited.md) |
| [Rich text: Tab and Shift+Tab inside a list item and a code block](deferred/rich-text-tab-and-shift-tab-inside-a-list-item-and-a-code.md) |
| [Rich text: blank lines typed for spacing aren't saved](deferred/rich-text-blank-lines-typed-for-spacing-arent-saved.md) |
| [Rich text: one refused edit holds every later one](deferred/rich-text-one-refused-edit-holds-every-later-one.md) |
| [Rich text: opening a long text by a click doesn't hold keys while the editor loads](deferred/rich-text-opening-a-long-text-by-a-click-doesnt-hold-keys.md) |
| [Uploaded pictures nothing points at are kept](deferred/uploaded-pictures-nothing-points-at-are-kept.md) |
| [Server-side thumbnails, re-encoding and HEIC](deferred/server-side-thumbnails-re-encoding-and-heic.md) |
| [Rich text: an upload outlives no editor](deferred/rich-text-an-upload-outlives-no-editor.md) |
| [`ImageField`: no drop target, one image](deferred/imagefield-no-drop-target-one-image.md) |
| [`ImageViewer`: no zoom and no thumbnail strip](deferred/imageviewer-no-zoom-and-no-thumbnail-strip.md) |
| [Rich text: dragging a table's rows and columns](deferred/rich-text-dragging-a-tables-rows-and-columns.md) |
| [Rich text: a callout's own icon or colour](deferred/rich-text-a-callouts-own-icon-or-colour.md) |
| [Rich text: Notion keys with no Markdown behind them](deferred/rich-text-notion-keys-with-no-markdown-behind-them.md) |
| [Rich text: Notion's HTML paste](deferred/rich-text-notions-html-paste.md) |
| [Rich text: a web page's paste keeps what points elsewhere](deferred/rich-text-a-web-pages-paste-keeps-what-points-elsewhere.md) |
| [Rich text: Word's table and bare-address paste](deferred/rich-text-words-table-and-bare-address-paste.md) |
| [Rich text: a large paste of tight lists that came out loose wasn't reproduced](deferred/rich-text-a-large-paste-of-tight-lists-that-came-out-loose.md) |
| [A click-to-open value that unmounts with a changed draft drops it](deferred/a-click-to-open-value-that-unmounts-with-a-changed-draft.md) |
| [An open `Select` or `MultiReference` list was never axe-checked on the form](deferred/an-open-select-or-multireference-list-was-never-axe-checked.md) |
| [Notion API as a data source](deferred/notion-api-as-a-data-source.md) |
| [A yes/no that can also be unset](deferred/a-yes-no-that-can-also-be-unset.md) |
| [An `icon` field type](deferred/an-icon-field-type.md) |
| [A labelled deployment](deferred/a-labelled-deployment.md) |
| [A tick sent while a move of the same list is saving can tick the neighbour](deferred/a-tick-sent-while-a-move-of-the-same-list-is-saving-can.md) |
| [The template has no small entity edited in its rows](deferred/the-template-has-no-small-entity-edited-in-its-rows.md) |
| [A checklist is clicked, not typed](deferred/a-checklist-is-clicked-not-typed.md) |
| [A failed logout doesn't say so](deferred/a-failed-logout-doesnt-say-so.md) |
| [Switching density from the UI](deferred/switching-density-from-the-ui.md) |
| [`large` and `extra-large` don't grow containers or container-query thresholds](deferred/large-and-extra-large-dont-grow-containers-or-container.md) |
| [Hub page composites](deferred/hub-page-composites.md) |
| [A hub's card order follows the device, not the person](deferred/a-hubs-card-order-follows-the-device-not-the-person.md) |
| [Only WidgetCard takes a query](deferred/only-widgetcard-takes-a-query.md) |
| [WidgetCard's `to` and `link` can both be passed](deferred/widgetcards-to-and-link-can-both-be-passed.md) |
| [Customize can't make a card wider](deferred/customize-cant-make-a-card-wider.md) |
| [Signing in from the MCP approval page returns to it](deferred/signing-in-from-the-mcp-approval-page-returns-to-it.md) |
| [Seeing and ending MCP connections in the app](deferred/seeing-and-ending-mcp-connections-in-the-app.md) |
| [MCP tools for bulk changes, and for deleting for good](deferred/mcp-tools-for-bulk-changes-and-for-deleting-for-good.md) |
| [A chat's own record's audit row written in the same transaction as the write](deferred/a-chats-own-records-audit-row-written-in-the-same.md) |
| [Writes by a script or a job in the audit log](deferred/writes-by-a-script-or-a-job-in-the-audit-log.md) |
| [A per-entity reason for a `script_only` refusal](deferred/a-per-entity-reason-for-a-script-only-refusal.md) |
| [A job's schedule after a skip, and a run cut off by a restart](deferred/a-jobs-schedule-after-a-skip-and-a-run-cut-off-by-a-restart.md) |
| [Scheduled jobs have no screen](deferred/scheduled-jobs-have-no-screen.md) |
| [Grouped rows: collapsing a group, grouping by more than one key, a whole group's summary](deferred/grouped-rows-collapsing-a-group-grouping-by-more-than-one.md) |
| [A list-like table can't say which column takes the width](deferred/a-list-like-table-cant-say-which-column-takes-the-width.md) |
| [`AppShell`'s version entry doesn't show the schema](deferred/appshells-version-entry-doesnt-show-the-schema.md) |
| [`images.spec.ts` "the keyboard reaches Replace then Remove, and Enter opens the picker" flakes locally](deferred/images-spec-ts-the-keyboard-reaches-replace-then-remove-and.md) |
| [Package harness specs that have flaked in local runs and pass on CI](deferred/package-harness-specs-that-have-flaked-in-local-runs-and.md) |
| [Full local runs flake under load, and the template's two-writers specs on the phone project](deferred/full-local-runs-flake-under-load-and-the-templates-two.md) |
| [`tests/markdown-merge-budget.test.ts` missed its 200 ms budget in full local runs](deferred/tests-markdown-merge-budget-test-ts-missed-its-200-ms.md) |
| [The step row's keep-in-view math looks off by the row's own offset](deferred/the-step-rows-keep-in-view-math-looks-off-by-the-rows-own.md) |
| [A timed screen's phases are worked out by each screen](deferred/a-timed-screens-phases-are-worked-out-by-each-screen.md) |
| [4.30's interruption recovery and `keepAudioAlive` (#217) are checked against fakes only](deferred/4-30s-interruption-recovery-and-keepaudioalive-217-are.md) |
| [Cloud sessions' `npm install` rewrites `package-lock.json`](deferred/cloud-sessions-npm-install-rewrites-package-lock-json.md) |
| [The template has no reminders screen](deferred/the-template-has-no-reminders-screen.md) |
| [A subscription the browser renews is only noticed on the next send](deferred/a-subscription-the-browser-renews-is-only-noticed-on-the.md) |
| [The reminders job reads every enabled reminder each minute](deferred/the-reminders-job-reads-every-enabled-reminder-each-minute.md) |
| [Generated PNG icons have no letter](deferred/generated-png-icons-have-no-letter.md) |
| [Upstream (MSW): the mocks can't load with storage blocked](deferred/upstream-msw-the-mocks-cant-load-with-storage-blocked.md) |
| [`EntityForm` doesn't name the browser tab](deferred/entityform-doesnt-name-the-browser-tab.md) |
| [A settings card has no heading of its own, and a row no saving state](deferred/a-settings-card-has-no-heading-of-its-own-and-a-row-no.md) |
| [Search's records come from a function only](deferred/searchs-records-come-from-a-function-only.md) |
| [Pad glyphs in two letter sets only](deferred/pad-glyphs-in-two-letter-sets-only.md) |
| [`useControls` is checked in desktop Chrome only](deferred/usecontrols-is-checked-in-desktop-chrome-only.md) |
| [Row virtualization](deferred/row-virtualization.md) |
| [Plain days and month-days are hand-built on `Date` and `Intl`](deferred/plain-days-and-month-days-are-hand-built-on-date-and-intl.md) |
| [`AppError` kind for 403 (`forbidden`)](deferred/apperror-kind-for-403-forbidden.md) |
| [A form's Keep Mine sends the whole form](deferred/a-forms-keep-mine-sends-the-whole-form.md) |
| [The `<nav>` landmark doesn't contain the nav at phone width](deferred/the-nav-landmark-doesnt-contain-the-nav-at-phone-width.md) |
| [A new app's first `npm install` writes a lock `npm ci` rejects](deferred/a-new-apps-first-npm-install-writes-a-lock-npm-ci-rejects.md) |
| [Concurrent `check-backend-postgres.sh` runs share :8000](deferred/concurrent-check-backend-postgres-sh-runs-share-8000.md) |
| [`check-backend-postgres.sh` needs Docker](deferred/check-backend-postgres-sh-needs-docker.md) |
| [Tests that fail only in a cloud session, and two flaky on CI's phone run](deferred/tests-that-fail-only-in-a-cloud-session-and-two-flaky-on.md) |
| [Apps don't get the cloud session hook](deferred/apps-dont-get-the-cloud-session-hook.md) |
| [Phone width is asserted, not designed](deferred/phone-width-is-asserted-not-designed.md) |
| [CI skips only docs-only changes](deferred/ci-skips-only-docs-only-changes.md) |
| [`install-test` isn't run again on `main` before a release](deferred/install-test-isnt-run-again-on-main-before-a-release.md) |
| [The harness's shards split by count, not by time](deferred/the-harnesss-shards-split-by-count-not-by-time.md) |
| [Each harness shard builds the harness itself](deferred/each-harness-shard-builds-the-harness-itself.md) |
| [Not built for CI's speed](deferred/not-built-for-cis-speed.md) |

## Excluded

- **Per-app edits to package components.** Configure through props, build
  on top, or raise the change here (`consuming.md` "Changing the
  foundation").
- **Custom primitives.** shadcn's are the base; the package patches them
  where needed.
- **SSR / SEO tooling.** Irrelevant for personal database applications.
