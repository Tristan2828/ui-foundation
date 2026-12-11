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
  {
    // A spec waits on what's on screen, never a bare sleep: a sleep is slow,
    // flakes on a busy machine, and passes when the thing waited for never
    // happens. A wait with nothing to wait on (a check that something does
    // NOT happen) says why on its own eslint-disable line.
    files: ['e2e/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { property: 'waitForTimeout', message: "Wait on what's on screen (expect(...).toBeVisible(), toHaveText, waitForResponse, expect.poll). A wait with nothing to wait on says why on an eslint-disable line." },
      ],
    },
  },
]
