# WidgetCard's `to` and `link` can both be passed

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**WidgetCard's `to` and `link` can both be passed** (the WidgetCard and OverviewPage review I6). Its docs say `to` is used in place of `link`, not beside it, but the type allows both; no app passes both today (homebase's hub uses `link` only)

**Revisit when:** The next major, for another reason. Then a discriminated union, with the type's message naming the overview standard's one link
