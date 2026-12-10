# Switching density from the UI

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Switching density from the UI.** `data-density` (3.28: `compact`, `comfortable`, `large`; 4.139: `extra-large`) is a CSS choice an app makes in its own markup; there's no setting, toggle or remembered preference for it. A control for it would be structure (a prop, a hook, somewhere to keep the choice)

**Revisit when:** An app wants people to switch density themselves, e.g. one screen used both at a desk and from the couch. Build it against that screen
