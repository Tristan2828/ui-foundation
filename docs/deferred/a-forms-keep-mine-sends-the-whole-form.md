# A form's Keep Mine sends the whole form

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

A form's Keep Mine sends the whole form (`useFormVersion`): after a conflict, a field the other writer changed and this form didn't goes back to the form's value. Edit in place keeps both where it can (`rebaseMarkdown`); a form doesn't, and the Notice says Keep Mine saves "this form as it is"

**Revisit when:** Someone loses a change made elsewhere through a form's Keep Mine. Then send only the fields the form changed (react-hook-form's `dirtyFields`) on Keep Mine, or lay them onto the newer record before saving
