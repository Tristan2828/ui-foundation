# No brand tokens in the package

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**No brand tokens in the package** (#211). Brand colours are each app's `--brand-<name>` tokens, for marks only (`design-language.md` "Logos and brand marks"), and no check knows them

**Revisit when:** Two apps define the same service's colour, or a brand token turns up on text or a surface. Then ship that set in the package, or a lint rule keeping `*-brand-*` classes to `fill`/`stroke`
