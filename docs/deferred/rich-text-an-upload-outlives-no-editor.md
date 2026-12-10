# Rich text: an upload outlives no editor

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rich text: an upload outlives no editor.** An image still uploading when the editor unmounts (an in-place edit saved and closed meanwhile) is dropped when it lands: the placeholder was never in the text, so there's nowhere to put it

**Revisit when:** Someone loses a picture this way. Then hold the field's save (or its close) while `uploadPlaceholders` isn't empty, as `ImageField`'s `onBusyChange` lets a form do
