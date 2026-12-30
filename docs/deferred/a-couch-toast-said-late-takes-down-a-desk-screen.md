# A couch toast said late takes down a desk screen

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A couch toast said late takes down a desk screen.** `TvToaster` takes its toasts with it as it unmounts, but `tvNotify` called once a desk screen is up (a request, or an Undo that fails, ending after the move) is still drawn by the desk's `Toaster`, which throws "A couch part needs a <FocusProvider>". `docs/foundation/tv.md` says to call it on couch screens only. A fix picks what happens to the words: dropped, or shown as a desk toast

**Revisit when:** An app with couch and desk screens says something when a request ends, or a desk screen goes down this way
