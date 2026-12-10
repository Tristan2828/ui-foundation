# EntityView's tabs hold a name and a count only

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**EntityView's tabs hold a name and a count only** (4.76, #303; `tabCounts`, 4.101): no icon or badge on a tab, and a hidden tab's text isn't found by the browser's find in page (its panel is `hidden`). Print notes prints every marked section, whatever tab it's under

**Revisit when:** A record's tab needs an icon or a badge, or someone can't find text in another tab. Then a `tabs` prop on EntityView naming each tab's extras, and `hidden="until-found"` on the panels with a `beforematch` that selects the tab
