# Read-only entity path in the playbook

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

Read-only entity path in the playbook: a list and a view with no create, edit or delete. The view itself shipped in 3.10 (`EntityView`); the playbook still always builds the form and the view's Edit and Delete

**Revisit when:** The first real app needs an entity people only read. Build it against that screen: likely `Screens: list, view` in the plan, dropping the form, its routes and the view's actions
