# A labelled deployment

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A labelled deployment** (a staging copy that should say "Staging data"). `APP_ENV=production` refuses to start with `DATA_LABEL` set (3.19), so today a label only exists off production settings

**Revisit when:** An app deploys a second, non-production copy. Then decide between a deploy check that accepts a label when it's an explicit non-production one, and staging running without `APP_ENV=production`
