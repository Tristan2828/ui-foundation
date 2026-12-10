# An open `Select` or `MultiReference` list was never axe-checked on the form

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

An open `Select` or `MultiReference` list was never axe-checked on the form. Editing in place checks both open: the in-place Status is non-modal, and a typed combobox hides the page from screen readers by design (the ARIA combobox pattern), which axe reads as hidden focusable content (`e2e/a11y.spec.ts` says why each rule is off)

**Revisit when:** A screen-reader pass on the form, or axe adds a rule the open lists fail
