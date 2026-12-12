# `entityGateway`'s types derived from `paths`

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`entityGateway`'s types derived from `paths`.** An app passes the record, create and update types explicitly (`entityGateway<Widget, WidgetCreate, WidgetUpdate, true>({ path: "/widgets" })`), so a path paired with another entity's types is no type error: no worse than the hand-written gateway's `res.body as Widget`, and the spec-derived gateway tests and the mocks' conformance test catch it at run time. A version that reads the types from the generated `paths` and the path string (`entityGateway<paths, "/widgets">`) would catch it at compile time, but it needs deep conditional types over openapi-typescript's output, which break when that output's shape changes and give an app unreadable errors. Planned and deferred in `docs/plans/entity-scaffolding.md` (Piece 2, "Typing through codegen").

**Revisit when:** an app pairs a path with the wrong schema types in an `entityGateway` call and it reaches review or production before a test catches it.
