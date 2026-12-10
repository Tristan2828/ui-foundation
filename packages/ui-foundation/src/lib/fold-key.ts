// The key a record's long text is folded under (src/hooks/fold-store.ts):
// the app, the record, and which of its texts. <Markdown>, RichTextEditor
// and NotesOutline given the same key share what's folded, so a view, its
// editor and its outline all build it here and always agree.

/**
 * The `foldKey` for one of a record's texts: `foldKeyFor('my-app', 'task', 84, 'notes')`
 * is `"my-app:task:84:notes"`. Without `field`, the record's one text
 * (`"my-app:task:84"`). Name the app so two apps on one site (or a
 * template's demo beside the app) never share a fold.
 */
export function foldKeyFor(app: string, entity: string, id: string | number, field?: string): string {
  return [app, entity, String(id), ...(field === undefined ? [] : [field])].join(':')
}
