# The limit's message on Change Password says "sign-in attempts"

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The limit's message on Change Password says "sign-in attempts".** A wrong current password counts against the sign-in limits (6.2), so the 429 reads "Too many sign-in attempts. Try again in N minutes." on the Change Password screen too

**Revisit when:** Someone finds the wording confusing there. Then `refuse_if_limited` takes the wording from its caller
