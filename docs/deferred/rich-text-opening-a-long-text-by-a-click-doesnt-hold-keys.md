# Rich text: opening a long text by a click doesn't hold keys while the editor loads

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rich text: opening a long text by a click doesn't hold keys while the editor loads** (4.152 holds them for `autoFocus` only). EditableValue opens a `long-text` field and focuses its control; if the editor's code isn't loaded yet there's nothing to focus until it is, and keys typed in that moment are lost

**Revisit when:** It's seen in an app that doesn't preload the editor. Then EditableValue passes `autoFocus` to a long-text control it opens, so the held textarea takes the keys
