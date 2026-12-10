# The template's mock validates far less than the backend

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The template's mock validates far less than the backend** (the December 2026 review, read at `57760ee`, low, R). The MSW handlers accept values the template's FastAPI backend refuses with a 422 (lengths, bounds, enums), so a form tested on the mocks can pass and then fail against the real API. Step 14 added the new bounds (price digits, id range, NUL) to the mock, not the rest.

**Revisit when:** Next work on the template's mock or its conformance tests. Then drive the mock's checks from the same contract (`openapi.yaml`'s constraints) the backend enforces, and add a conformance case per refusal.
