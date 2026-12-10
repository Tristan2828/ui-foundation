# A hub's card order follows the device, not the person

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A hub's card order follows the device, not the person** (4.45, #263). `useWidgetLayout` keeps it in localStorage; its `store` option takes a `WidgetLayoutStore` over an app's backend, but no app or template endpoint has one (WidgetCardGroup's open card, not remembered at all, is #556)

**Revisit when:** Someone sets their order on a phone and misses it on the desktop. Then a `PUT /me/layouts/{page}` in the template's contract and backend, a store over it in the gateway, and its spec
