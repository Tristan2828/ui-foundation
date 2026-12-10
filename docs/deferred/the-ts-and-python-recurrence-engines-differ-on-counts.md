# The TS and Python recurrence engines differ on `COUNT`'s digits and the `times` cap

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The TS and Python recurrence engines differ on `COUNT`'s digits and the `times` cap** (found in plan step 15 of the December 2026 review). How many digits a rule's `COUNT` may have and how many times a walk returns aren't the same rule in `lib/recurrence.ts` and `foundation_backend.recurrence`. Left: it's a decision on one rule for both, in both packages.

**Revisit when:** A rule is accepted by one engine and refused by the other, or the next work on recurrence
