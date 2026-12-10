# Rich text: a large paste of tight lists that came out loose wasn't reproduced

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rich text: a large paste of tight lists that came out loose wasn't reproduced** (the Quick Jot app, 4.153.0). Pasted as Markdown text, tight lists with a nested item stay tight (`e2e/rich-text-editor.spec.ts` "tight lists pasted"). Lists typed in the editor were loose underneath until 4.154.0 (`data-spread="true"` on each item), so a paste of a list copied from a note may have been it

**Revisit when:** It's seen again. Then capture the paste's clipboard (HTML and text) and add it to the paste specs
