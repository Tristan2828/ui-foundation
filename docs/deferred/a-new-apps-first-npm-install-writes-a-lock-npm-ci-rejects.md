# A new app's first `npm install` writes a lock `npm ci` rejects

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A new app's first `npm install` writes a lock `npm ci` rejects.** `create-app.sh` repairs it (3.9.0: `npm ci`, then one more `npm install`), but the cause is upstream and still there at 3.16.0, on npm 10.9.4 and 11.7.0. The first install hoists eslint's `ajv` 6 and `ajv-formats` 3 to the root, which breaks `@hookform/resolvers`' *optional* peers (`ajv ^8`, `ajv-formats ^2.1.1`). `npm install` accepts that and `npm ci` rejects it; the second install hoists `ajv` 8 and nests eslint's copy. Inferred to be npm's handling of optional peers, not this repo's. No small fix here: `ajv` can't be overridden globally (eslint needs 6), and a lockfile shipped with the template wouldn't match the version `create-app.sh` writes

**Revisit when:** The guard's second `npm install` also fails, an app's own later `npm install` writes a lock `npm ci` rejects, or an npm release changes this (check: drop the repair step locally and run `scripts/consume-test.sh --install-only`)
