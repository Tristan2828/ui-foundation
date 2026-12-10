# `EntityForm` doesn't name the browser tab

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`EntityForm` doesn't name the browser tab.** `EntityView` names it after the record (4.21, #186); a form page keeps the nav's ("Widgets · <app>") unless the screen calls `useDocumentTitle('New Widget')` itself, and the template's form doesn't

**Revisit when:** Someone finds two form tabs they can't tell apart, or a playbook run is asked for it. Then a `documentTitle` on `EntityForm` (defaulting to its `title`), as `EntityView` has
