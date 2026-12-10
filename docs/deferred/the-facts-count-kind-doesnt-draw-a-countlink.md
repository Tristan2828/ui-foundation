# The facts' `count` kind doesn't draw a CountLink

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The facts' `count` kind doesn't draw a CountLink** ([CountLink review](../reviews/2026-12-09-count-link-improvements.md) I5). Cell pattern 20 says a record's view shows "the same `CountLink` beside its label", but `entity-view-facts.tsx` draws its own link: underlined only on hover, named by the bare number, and a zero with `to` still a link. No app has a `count` fact yet

**Revisit when:** A record's view shows a related count in its facts. Then the `count` kind renders CountLink, with an optional `label` defaulting to the fact's label, so the rail and the table read the same
