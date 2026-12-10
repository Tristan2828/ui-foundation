# Some of the foundation's own specs still click a paragraph's middle, then press `End`

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Some of the foundation's own specs still click a paragraph's middle, then press `End`** (`e2e/entity-view.spec.ts`, `e2e/rich-text-inline.spec.ts`'s `typeInFirst`). Since prosemirror-view 1.43 a click on a wrapped paragraph's exact middle lands on the upper line, so `End` stops mid sentence (4.130.1 fixed the template's copy with `clickParagraphEnd`). Their paragraphs fit on one line at every width they run at, so they pass

**Revisit when:** One of them fails with text typed mid sentence, or their fixtures' text grows. Then click the paragraph's last line's end as the template does, or a `/testing` helper if apps want one too
