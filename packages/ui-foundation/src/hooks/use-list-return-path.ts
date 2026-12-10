// Where a record's back arrow returns to: its list as it was left, with
// the search, filters, sort and page it had, as a record dialog opened
// over a list already returns. useTableUrlState remembers each list's last
// address under its path while it's on screen; a record's page reads it
// for `back.to` and `onDeleted`. The memory is this tab's, for as long as
// the app runs: never stored, so a fresh tab returns to the plain list.

const remembered = new Map<string, string>()

/** Remembers a list's address, its query string with it (`?status=active&page=2`). */
export function rememberListAddress(pathname: string, search: string) {
  if (search && search !== '?') remembered.set(pathname, `${pathname}${search.startsWith('?') ? search : `?${search}`}`)
  else remembered.delete(pathname)
}

/**
 * The list at `listPath` as it was last left in this tab (its filters,
 * sort and page), or `listPath` itself when it hasn't been shown:
 * `back={{ to: useListReturnPath('/plants'), label: 'Plants' }}`.
 */
export function useListReturnPath(listPath: string): string {
  return remembered.get(listPath) ?? listPath
}
