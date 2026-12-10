import uiFoundation from '@tristan2828/ui-foundation/eslint'

// The foundation's rules (AGENTS.md "Hard Rules"). App-specific additions go
// after the spread; never switch one of the foundation's rules off here.
// The options a new app starts with on:
// - requireTableOpens: every list says how it opens a record (DataTable's
//   `opens`), so a change to how the foundation opens one reaches them all.
// - warnBareLinkLists: a list whose every item is only a link is a
//   FactList, with its empty text and its items' own links.
// - requireStableColumns: a table's `columns` is a module constant or a
//   useMemo result, never built inline in render (it remounts every cell).
// - warnRawDateInputs: a day is the foundation's DateField, never the
//   browser's own date or time input.
export default [
  ...uiFoundation({
    requireTableOpens: true,
    warnBareLinkLists: true,
    requireStableColumns: true,
    warnRawDateInputs: true,
  }),
]
