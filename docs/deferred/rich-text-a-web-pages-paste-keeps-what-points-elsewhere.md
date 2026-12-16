# Rich text: a web page's paste keeps what points elsewhere

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rich text: a web page's paste keeps what points elsewhere.** Its images stay hotlinked to the other site (and their alt text is copied into the title), and its relative links (`/about`) are kept, so they then point into the app. Its pictures at a relative address (`/logo.png`) are left out and counted (6.54.0), as a copy's carried pictures are what the paste now relies on

**Revisit when:** Someone pastes from a page and finds a broken image or a link into the app. Then `cleanPasted` drops (or uploads, with `upload`) remote images, and resolves or drops relative links against the page's address when the clipboard says it
