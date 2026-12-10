# A click-to-open value that unmounts with a changed draft drops it

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A click-to-open value that unmounts with a changed draft drops it** (seen beside 4.151.0's `staysOnPage`). An `EditableValue` opened by a click (not `autosave`, not always editable) whose host unmounts while its draft differs from the value (a tab closed, a route left past the guard) saves nothing and says nothing: the draft is gone with no toast, where an autosaving one saves or toasts "wasn't saved and is no longer on the page"

**Revisit when:** Someone loses a draft this way. Then the open value saves on unmount as an autosaving one does, or toasts with Copy Text
