# The foundation's own e2e specs still build `AxeBuilder` in default mode

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The foundation's own e2e specs still build `AxeBuilder` in default mode.** `expectNoAxeViolations` scans in legacy mode since 4.129.2 (axe runs in the page and opens no blank page to finish), which stopped scans stalling past 30 s when several browsers start at once. About forty specs in `packages/ui-foundation/e2e/` call `new AxeBuilder({ page })` directly and still open a page per scan

**Revisit when:** One of them times out inside `AxeBuilder.analyze` on CI or under local load. Then move them onto `expectNoAxeViolations`, or add `.setLegacyMode(true)` where a spec needs its own builder
