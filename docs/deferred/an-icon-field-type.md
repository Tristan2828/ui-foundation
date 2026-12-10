# An `icon` field type

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

An **`icon` field type**: a single choice whose values are icon names from a fixed set of Lucide icons. Its control shipped in 4.144: `IconField` (a 6-across grid in a popup, a sheet on a phone, a line naming the icon under the pointer or focus). Still to ship: the plan template's `icon` type, an `add-an-entity.md` step (the enum in `openapi.yaml`, the value → Lucide component map in one file, `IconField` on the form, a migration with a CHECK on the values, a backfilled default for existing rows and a `COMMENT ON COLUMN` naming the set), and an icon on the template's WidgetCategory as the worked example (which would also make Widget's Extra Categories the worked example of cell pattern 4's multi-value variant). One app built this for itself (3.14 shipped how such icons display: pattern 4's variant)

**Revisit when:** A second app plans an icon field. Build it from that plan, with the first app's map and migration to compare against
