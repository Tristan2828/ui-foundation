# @types/node 26

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**@types/node 26** (latest 26.6.12; the repo is on 22.20.8, the major of the Node CI runs on, and Dependabot ignores its majors). `@types/node` follows Node's majors, and 26 describes Node 26 (out 2026-05-05, LTS from October 2026): its types would offer APIs (Temporal on by default, `node:ffi`) that CI's Node 22 and the Node apps run on don't have, and it drops the legacy `_stream_*` modules and `http.Server.prototype.writeHeader`. A devDependency only, of the package and the template, so nothing an app must do. Stays on the major of the Node line the repo is built and tested on

**Revisit when:** CI and `docs/create-an-app.md` move to a newer Node (setup-node's `node-version: 22` in `.github/actions/setup-frontend` and the release workflows). Then move `@types/node` to that major in both `package.json` files, not past it
