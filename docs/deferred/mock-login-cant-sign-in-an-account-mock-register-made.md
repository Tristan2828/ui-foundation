# Mock login can't sign in an account mock register made

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Mock login can't sign in an account mock register made** (the December 2026 review, read at `57760ee`, low, R). The mock's register handler doesn't add to the accounts its login handler checks, so a mock-mode demo of sign-up ends at "wrong password".

**Revisit when:** An app demos or tests sign-up against the mocks
