# @hookform/resolvers 7

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**@hookform/resolvers 7** (7.0.0 out 2026-10-31, 6.0.0 2026-10-19; the repo is on 5.9.2). A dependency of the package (`^5.9.2`) and of the template. Per the [release notes](https://github.com/react-hook-form/resolvers/releases), the only breaks are in resolvers this repo doesn't use: 6.0 moved the effect-ts resolver to `effect@^4`, 7.0 moved the typebox one to `typebox` ^1 and dropped the `@sinclair/typebox` and `@typeschema/main` peers. `zodResolver` is unchanged and both lines declare `zod ^3.25 || ^4` and `react-hook-form ^7.55`. One thing to check: 7.0.7 picks Zod 4's overload for a generic Zod 4 schema, which can change inferred form types. Used by `zodResolver` in `login.tsx`, `register.tsx`, `change-password.tsx`, two fixtures and the template's `widget-form.tsx`

**Revisit when:** next taking majors, or a fix an app needs lands only on 7.x. Likely a plain bump of both `package.json` files, with `tsc -b` in the package, the template and an app as the gate. If the inferred types don't move, it isn't a breaking change for apps
