# Phone width is asserted, not designed

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Phone width is asserted, not designed.** The `mobile-chrome` project proves the app works at 393px, but that is inherited from shadcn, not chosen. 3.22 eased the worst of it (less-used filters behind `SecondaryFilters`, a pinned first column capped at 45% of the screen), and a list can opt into a row list under 48rem (`phoneRow`) and a Columns menu (`columnsMenu`), but a plain table still leaves every column past the second off-screen

**Revisit when:** An app is genuinely used on a phone and someone complains. Decide first between "usable at 393px" (today) and "designed for 393px" (column priority, density; 4.40's card layouts, `DataTable` `layouts`, already give a list a phone-sized grid)
