# The merge fixtures' `editorWrites` are captured by hand

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The merge fixtures' `editorWrites` are captured by hand** (the RichTextEditor review's F26). `rich-text-editor.fixtures.ts` holds what the editor serializes each fixture to when nothing is edited, copied from the real editor. Recording them needs the real Milkdown editor, which runs only in the Playwright harness: vitest runs in node with no DOM, and the harness can't read the serializer's raw output without a new seam in the editor (an attribute or a test-only callback), so no helper was added. Last checked against 7.26.1, by a build that kept each baseline on `window`: one fixture of 28 had drifted (`shortTableRow`)

**Revisit when:** Milkdown is upgraded and the fixtures need recapturing, or one drifts from what the editor writes. Then a harness story that serializes each fixture through the editor's own plugin list, and a Playwright spec that compares it with `editorWrites` and rewrites them under a record flag
