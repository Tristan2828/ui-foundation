// TanStack Query hooks for the Widgets resource. Consumes src/api/gateway/
// only — nothing here sees a wire-shaped response or calls fetch directly.
// See AGENTS.md's "NEVER fetch in useEffect" rule (this is the TanStack
// Query alternative). Widgets is the standard shape, so entityQueries
// makes the hooks (docs/foundation/add-an-entity.md step 6); the names
// below are the ones the routes import.
import { entityQueries } from '@tristan2828/ui-foundation'
import {
  createWidget,
  deleteWidget,
  restoreWidget,
  getWidget,
  listWidgets,
  updateWidget,
} from '@/api/gateway/widgets'
import type { components } from '@/api/schema'

type Widget = components['schemas']['Widget']
type WidgetUpdate = components['schemas']['WidgetUpdate']

// Each save says which version of the widget it was built on (its
// updatedAt, from the widget this tab last had from the server): if another
// tab, a phone or an AI chat saved since, the server refuses it (a 409, an
// AppError of kind `conflict`), nothing is written, and the widget is
// fetched again. A quick action's toast says so; a field edited in place
// asks "This changed elsewhere" (docs/foundation/add-an-entity.md "Saves
// that don't overwrite"). The edit form sends it too (useFormVersion in
// widget-form.tsx), from the widget it was opened with.
export const withVersion = (update: WidgetUpdate, widget: Widget): WidgetUpdate => ({
  ...update,
  baseUpdatedAt: widget.updatedAt,
})

const widgets = entityQueries({
  key: 'widgets',
  gateway: {
    list: listWidgets,
    get: getWidget,
    create: createWidget,
    update: updateWidget,
    remove: deleteWidget,
    restore: restoreWidget,
  },
  name: (widget) => widget.name,
  withVersion,
})

// The list keeps the previous page's rows on screen while a new page, sort
// or filter loads; the skeleton is the first load's (the "loading" test in
// e2e/widgets-table.spec.ts).
export const useWidgetsQuery = widgets.useList
export const useWidgetQuery = widgets.useOne
// Create and restore land on the widget's view, so the saved widget goes
// straight into its detail cache; delete drops it, so a view still on
// screen doesn't flash "Not found" while it leaves.
export const useCreateWidgetMutation = widgets.useCreate
export const useDeleteWidgetMutation = widgets.useDelete
export const useRestoreWidgetMutation = widgets.useRestore
// One widget's fields saved on their own, without the form: the table
// row's In Stock switch and the view's quick actions (status, In Stock,
// ticking checklist items). Optimistic, rolled back with a toast if it's
// refused. Call it once per control: `isPending` is that control's own save.
export const useSaveWidgetField = widgets.useSaveField
// One widget field edited in place on the view: not optimistic, no toast
// (a refusal comes back to the field). `mutateAsync` resolves once the view
// holds the widget the server returned.
export const useEditWidgetField = widgets.useEditField
