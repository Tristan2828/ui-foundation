# Rich text: Tab and Shift+Tab inside a list item and a code block

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

Rich text: inside a list item and a code block, Tab and Shift+Tab are the text's (4.126: they indent and outdent, and stay in the text where the item can't move), so from there the keyboard leaves the text only once the caret is out of the list or the code (or with Esc, editing in place). An editor that is the page takes `tabStaysInText` (4.152): Tab on a plain line stays too, and Esc, then Tab, moves on, told through the field's description and shown the first time; without it, Tab on a plain line leaves the text as the page's usual Tab does

**Revisit when:** A keyboard user still finds the default a trap, or an app wants Esc-then-Tab on every editor. Then make Esc, then Tab, the way out of a list or code block in every editor too
