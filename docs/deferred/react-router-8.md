# React Router 8

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**React Router 8** (8.0.0 out 2026-06-17, latest 8.5.4; the repo is on 7.18.8). A peer of the package (`^7.18.4`) and a dependency of every app, so moving it is a major of ours with upgrade steps. From the [v7 upgrade guide](https://reactrouter.com/upgrading/v7) and the [changelog](https://github.com/remix-run/react-router/blob/main/CHANGELOG.md#v800), what touches a library-mode app here:
- Node `>=22.22.0` and React `>=19.2.7` (the package's React peer is already `^19.3.0`); ESM-only.
- `react-router-dom` is gone (nothing here imports it); `RouterProvider` comes from `react-router/dom`.
- Middleware is always on (the `v8_middleware` future flag on v7's `createBrowserRouter`); a loader's or action's `context` is a `RouterContextProvider`. Nothing here uses loaders or actions yet.
- `matches[i].data` in `useMatches()` is gone (use `loaderData`): `useRoutePattern` reads only `pathname`/`params`.
- `hasErrorBoundary` is no longer accepted on route objects (not used here).
- No listed change to `useNavigate`, `useParams`, `useSearchParams`, `Link`, `NavLink`, `useBlocker`, `Outlet`.
- 7.18.x has every advisory fixed from 7.18.5 on, so staying on 7 is not a security risk as long as apps are on 7.18.5 or later (see the BLOCKERS note on the peer floor).

**Revisit when:** an app needs an 8.x feature, or 7.x stops getting fixes. Then one PR: switch `RouterProvider` imports to `react-router/dom`, try `v8_middleware` on 7 first, then the peer to `^8`, the CI Node floor checked, and upgrade steps
