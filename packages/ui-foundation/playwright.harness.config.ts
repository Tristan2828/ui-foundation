import { defineConfig, devices } from '@playwright/test'

// This repo's own browser tests, run against the fixtures harness (e2e/harness/): e2e/fixtures-visual.spec.ts and the
// per-component specs beside it. Kept out of the shipped playwright.config.ts so consuming apps don't need the harness;
// `npm run verify` runs both configs.
// The editor's specs, run on the phone project too.
const RICH_TEXT_SPECS = ['rich-text-editor.spec.ts', 'rich-text-tools.spec.ts', 'rich-text-inline.spec.ts', 'rich-text-tables.spec.ts', 'rich-text-table-widths.spec.ts', 'rich-text-phone.spec.ts', 'rich-text-code.spec.ts', 'rich-text-image-width.spec.ts', 'rich-text-copy.spec.ts']
// The phone project's: the editor's, and AppShell's touch targets.
const PHONE_SPECS = [...RICH_TEXT_SPECS, 'app-shell-phone-back.spec.ts']

export default defineConfig({
  testDir: './e2e',
  testMatch: ['fixtures-visual.spec.ts', 'rich-text-editor.spec.ts', 'rich-text-perf.spec.ts', 'rich-text-tools.spec.ts', 'rich-text-inline.spec.ts', 'entity-view.spec.ts', 'entity-view-width.spec.ts', 'data-table.spec.ts', 'app-shell.spec.ts', 'scales.spec.ts', 'date-field.spec.ts', 'date-choices.spec.ts', 'emoji-field.spec.ts', 'emoji.spec.ts', 'icon-field.spec.ts', 'pill-filter.spec.ts', 'session-view.spec.ts', 'editable-list.spec.ts', 'edit-in-place-presets.spec.ts', 'multi-pick.spec.ts', 'images.spec.ts', 'image-shrink.spec.ts', 'module-card.spec.ts', 'list-editor.spec.ts', 'widget-card.spec.ts', 'line-chart.spec.ts', 'stacked-area-chart.spec.ts', 'app-shell-bottom-bar.spec.ts', 'app-shell-bar-search.spec.ts', 'app-shell-standard.spec.ts', 'board.spec.ts', 'data-table-layouts.spec.ts', 'spin-wheel.spec.ts', 'fill-in-queue.spec.ts', 'widget-hub.spec.ts', 'data-table-grouping.spec.ts', 'folding.spec.ts', 'record-dialog.spec.ts', 'markdown-tasks.spec.ts', 'markdown-inline.spec.ts', 'entity-view-print.spec.ts', 'print-notes.spec.ts', 'rich-text-tables.spec.ts', 'rich-text-table-widths.spec.ts', 'palettes.spec.ts', 'a11y-suite.spec.ts', 'page-links.spec.ts', 'entity-view-tabs.spec.ts', 'month-day-field.spec.ts', 'entity-view-standard.spec.ts', 'dialog.spec.ts', 'form-dialog.spec.ts', 'new-parts.spec.ts', 'overview-page.spec.ts', 'entity-form.spec.ts', 'data-table-tools.spec.ts', 'app-shell-trail-search.spec.ts', 'form-controls.spec.ts', 'feedback.spec.ts', 'equal-items.spec.ts', 'recurrence-field.spec.ts', 'record-standard.spec.ts', 'app-shell-tiles.spec.ts', 'app-shell-phone-counts.spec.ts', 'data-table-framed.spec.ts', 'record-tabs.spec.ts', 'editable-value.spec.ts', 'edit-in-place-scope.spec.ts', 'review-looks.spec.ts', 'data-table-views.spec.ts', 'data-table-view-counts.spec.ts', 'data-table-more-views.spec.ts', 'data-table-view-groups.spec.ts', 'facts-rail.spec.ts', 'list-header-width.spec.ts', 'error-state.spec.ts', 'date-filter.spec.ts', 'page-tabs-status.spec.ts', 'fact-list.spec.ts', 'facts-rail-status.spec.ts', 'facts-rail-rating.spec.ts', 'rating-input.spec.ts', 'list-header-secondary.spec.ts', 'record-extras.spec.ts', 'list-header-description.spec.ts', 'overview-links.spec.ts', 'page-gaps.spec.ts', 'color-field.spec.ts', 'rich-text-phone.spec.ts', 'fact-badge-tones.spec.ts', 'form-conflict.spec.ts', 'step-track.spec.ts', 'marked-scale.spec.ts', 'notify-open.spec.ts', 'image-viewer.spec.ts', 'quick-add-input.spec.ts', 'month-calendar.spec.ts', 'marked-not-by-colour.spec.ts', 'density.spec.ts', 'settings-page.spec.ts', 'notification-settings.spec.ts', 'week-start.spec.ts', 'facts-rail-long.spec.ts', 'facts-rail-scrollbar.spec.ts', 'app-shell-phone-back.spec.ts', 'app-shell-bare.spec.ts', 'dev-console.spec.ts', 'rich-text-code.spec.ts', 'change-history.spec.ts', 'entity-view-tab-fade.spec.ts', 'app-shell-page-padding.spec.ts', 'controls.spec.ts', 'edit-and-tables.spec.ts', 'list-header-count.spec.ts', 'status-mark.spec.ts', 'markdown-ranges.spec.ts', 'markdown-app-links.spec.ts', 'table-url-search.spec.ts', 'timeline.spec.ts', 'delete-action-facts.spec.ts', 'count-link.spec.ts', 'list-states.spec.ts', 'form-field.spec.ts', 'row-edit-cells.spec.ts', 'photo-tile.spec.ts', 'related-table.spec.ts', 'table-url-wiring.spec.ts', 'query-states.spec.ts', 'table-url-state.spec.ts', 'grid-focus.spec.ts', 'filter-chips.spec.ts', 'rich-text-image-width.spec.ts', 'data-table-side-scroll.spec.ts', 'related-table-widths.spec.ts', 'guide-page.spec.ts', 'facts-rail-arrives.spec.ts', 'notes-outline-sheet.spec.ts', 'stepper-scale-phone.spec.ts', 'rich-text-copy.spec.ts', 'data-table-search-keys.spec.ts', 'data-table-title-line.spec.ts', 'data-table-key-open.spec.ts', 'data-table-phone-fill.spec.ts', 'toggle-group.spec.ts', 'save-on-pick.spec.ts', 'safe-area.spec.ts', 'tv-focus.spec.ts', 'tv-screens.spec.ts', 'tv-overlays.spec.ts', 'tv-typing.spec.ts', 'tv-player.spec.ts', 'tv-additions.spec.ts', 'sign-in-ended.spec.ts', 'chart-lanes.spec.ts', 'tv-app.spec.ts', 'tv-accent.spec.ts', 'tv-remote.spec.ts', 'tv-card-sizes.spec.ts'],
  fullyParallel: true,
  // PW_WORKERS=1 (or 50%) runs the suite with fewer workers on a machine
  // short of memory; unset, Playwright picks its default.
  workers: process.env.PW_WORKERS ? Number(process.env.PW_WORKERS) || process.env.PW_WORKERS : undefined,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: { trace: 'on-first-retry' },
  projects: [
    { name: 'chromium', testIgnore: 'rich-text-perf.spec.ts', use: { ...devices['Desktop Chrome'] } },
    // The rich-text editor on a phone: a touch screen, where its toolbar is
    // the bar pinned to the keyboard and its small controls take a 40px
    // tap; and AppShell's back arrow, a 44px tap. A laptop-only test skips
    // itself here (`isMobile`).
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: PHONE_SPECS },
    // The typing budget (CPU throttled) runs alone, once the rest are done:
    // other specs on the machine's CPU would be measured with it. No
    // retries: a budget that passes one run in three isn't met.
    { name: 'perf', testMatch: 'rich-text-perf.spec.ts', dependencies: ['chromium', 'phone'], fullyParallel: false, retries: 0, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    // A static build, not the dev server: on-demand compilation races
    // Playwright's parallel first loads.
    command: 'npm run build-harness && npm run preview-harness',
    url: 'http://localhost:6180',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
