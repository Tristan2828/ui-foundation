# Tests that fail only in a cloud session, and two flaky on CI's phone run

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Tests that fail only in a cloud session, and two flaky on CI's phone run** (seen 2026-11-18, at 4.127.0 and 4.128.0). In a Claude Code cloud session the template's Playwright run has failures that CI doesn't: `widget-view.spec.ts` "success: the whole widget…" on both projects (its link to example.com opens a tab the sandbox's network refuses, `chrome-error://`), and `widget-edit-in-place.spec.ts` "Show Saved" on mobile-chrome (the row on the two-writers specs above). On CI, `rich-text-editor.spec.ts`'s phone "a pasted image…" and "typing goes on while it uploads…" failed once and passed on retry (the image landed mid-word, "h![](blob:…)ere"). Causes not investigated

**Revisit when:** A session can't tell these from its own failures, or the phone image-upload tests fail CI on every retry. Then route the example.com link through a mock page, and pin the caret before the paste
