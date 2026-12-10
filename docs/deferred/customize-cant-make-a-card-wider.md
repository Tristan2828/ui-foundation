# Customize can't make a card wider

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Customize can't make a card wider** (the WidgetCard and OverviewPage review I8). `SavedWidgetLayout` holds `order` and `hidden` only, so every hub card is one grid column

**Revisit when:** A hub card holds a chart or a table that wants two columns. Then a span (one or two columns) per card in the saved layout, merged as `order` and `hidden` are, chosen in `WidgetLayoutSheet`, drawn by the hub's grid (#557); needs a look
