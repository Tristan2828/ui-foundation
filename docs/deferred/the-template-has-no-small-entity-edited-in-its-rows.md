# The template has no small entity edited in its rows

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The template has no small entity edited in its rows** (3.26). The pattern and its code are in cell pattern 18 ("In a table's rows") and the fixtures' `app/DataTable`, but the playbook has no reference file to copy for `Screens: list, edited in the row`, and nothing exercises it against a real backend. A WidgetCategories screen would be the natural one, but it needs POST/PATCH/DELETE `/widget-categories` in the contract, mocks and backend

**Revisit when:** The first app builds a small entity this way, or a playbook run on such a plan goes wrong. Then add the template's own example (contract, backend, table, specs) and a reference-files row
