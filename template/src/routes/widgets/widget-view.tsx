// The widget view (/widgets/:id): one widget laid out to read, opened from
// the table by clicking its name. A thin consumer of the foundation's
// EntityView composite, which owns the loading, not-found and error
// states; this file owns what each section shows. Delete lives in its
// header; there's no Edit, since every field is edited where it's shown. Table, view and form are the copy-this-file reference for
// the entity playbook (docs/foundation/add-an-entity.md).
//
// Every value renders the way the table's cell renders it (the shared
// lookups are in widget-format.ts), and every optional one passes its
// empty value through as it is: EntityView shows the plan's "not set"
// label for it, never a blank.
//
// The record standard: no right rail. Details, the short
// label/value section, is placed `rail`: it's the facts, which EntityView's
// `tabs` layout (the default) shows as the record's last tab, Details,
// when the record has tabs, and here, with none, first in the one column,
// its labels beside their values. Description, Checklist and Pairings,
// the long ones, follow it.
//
// Every value is edited where it's shown, as the plan names:
// - Editing in place (cell pattern 18): every field but the checklist's
//   ticks and In Stock turns into the form's own control
//   (widget-fields.tsx) where it's shown, and saves when you leave it (a
//   pick saves at once). Not optimistic: "Saving…" until the server agrees;
//   a refusal stays open with its reason. Description is edited where it's
//   read (`inline`, Notion-style, the default for notes): the editor drawn
//   as the text, no click to open, saved a pause after typing stops,
//   editable while it saves. Available From is the `inPlace.date` preset
//   with the form's quick picks, its rule and save from the form.
// - The checklist, a list edited in place (editInPlace's `list` kind): an
//   item is added at the end (Enter adds the next), its text edited where
//   it's shown, moved and removed with the form's own buttons. Each change
//   saves the whole list, built on the latest one.
// - The pairings, a list whose items hold a reference, edited in place
//   the same way: each row is the form's (a category combobox and a
//   note), and each item reads as its category's name and its note.
// - Quick actions (widget-quick-actions.tsx, cell pattern 17): In Stock
//   flips from the header and checklist items tick in place.
import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  EditableValue,
  EntityView,
  Markdown,
  editInPlace,
  formEdits,
  inPlace,
  useListReturnPath,
  type EditInPlace,
  type EditInPlaceList,
  type EntityViewSection,
} from '@tristan2828/ui-foundation'
import { Badge } from '@tristan2828/ui-foundation/ui/badge'
import type { components } from '@/api/schema'
import { CategoryName } from './category-names'
import { CategoryNamesContext } from './category-names-context'
import { DeleteWidgetAction } from './delete-widget-action'
import { useWidgetCategoriesByIdsQuery, widgetCategoryNames } from './use-widget-categories'
import { useEditWidgetField, useWidgetQuery } from './use-widgets'
import {
  WidgetAssigneeInput,
  WidgetCategoryCombobox,
  WidgetChecklistItemFields,
  WidgetDescriptionEditor,
  WidgetExtraCategoriesPicker,
  WidgetNameInput,
  WidgetPairingItemFields,
  WidgetPriceInput,
  WidgetStatusChoice,
  WidgetTagsPicker,
} from './widget-fields'
import { CHECKLIST_STATE_BADGE_VARIANT, WIDGET_STATUS, dateFormatter, priceFormatter } from './widget-format'
import { ChecklistDoneCount, ChecklistItem, WidgetInStockSwitch } from './widget-quick-actions'
import {
  CHECKLIST_STATE_LABELS,
  availableFromToDay,
  WIDGET_TAG_LABELS,
  formValuesToWidgetUpdate,
  widgetFormSchema,
  widgetToFormValues,
} from './widget-schema'

type Widget = components['schemas']['Widget']
type WidgetUpdate = components['schemas']['WidgetUpdate']

type WidgetEdits = Record<
  'name' | 'categoryId' | 'status' | 'availableFrom' | 'price' | 'assigneeEmail' | 'description' | 'tags' | 'extraCategoryIds',
  EditInPlace
> & {
  checklist: EditInPlaceList
  pairings: EditInPlaceList
}
type ChecklistItemValue = Widget['checklist'][number]
type PairingValue = Widget['pairings'][number]

// How a pairing reads, as an item on the view: the referenced record's
// name, from the view's lookup by id (CategoryName), then its note.
// WidgetCategory has no view of its own, so the name is plain text; a
// referenced entity with one links to it, as a top-level reference does:
// <Link to={`/<other>/${item.<other>Id}`}><OtherName id={...} /></Link>.
function PairingShown({ item }: { item: PairingValue }) {
  return (
    <span>
      <CategoryName id={item.categoryId} />
      {item.note && <span className="text-muted-foreground"> · {item.note}</span>}
    </span>
  )
}

// The description's folds, remembered per widget: the reader and the editor share them.
const descriptionFoldKey = (id: number) => `ui-foundation-template:widget:${id}:description`

const sameIds = (a: number[], b: number[]) => [...a].sort().join() === [...b].sort().join()

// The plan's "Edit in place" fields: each one's form control
// (widget-fields.tsx), its rule from the form's schema, and the save, a
// PATCH of that one field. A list's save takes a change and applies it to
// the latest list (`saveChange`), so it builds on a tick still saving.
function widgetEdits(
  widget: Widget,
  save: (update: WidgetUpdate) => Promise<unknown>,
  saveChange: (change: (widget: Widget) => WidgetUpdate) => Promise<unknown>,
): WidgetEdits {
  // Each field's value, rule and save come from the form (formEdits): its
  // values, its schema, its conversion to the update, so the view and the
  // form can't drift apart. A save sends only the keys that changed.
  const form = formEdits({
    values: widgetToFormValues(widget),
    schema: widgetFormSchema,
    toWire: formValuesToWidgetUpdate,
    save: (update) => save(update as WidgetUpdate),
  })
  const rules = widgetFormSchema.shape
  return {
    name: form.edit('name', {
      kind: 'text',
      control: (props) => (
        <WidgetNameInput
          id={props.id}
          value={props.value}
          onChange={props.onChange}
          invalid={props.invalid}
          readOnly={props.disabled}
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    }),
    // A choice of three, as on the form: a press saves.
    status: form.edit('status', {
      kind: 'choice',
      control: (props) => (
        <WidgetStatusChoice
          id={props.id}
          value={props.value}
          onChange={(status) => props.commit(status)}
          invalid={props.invalid}
          readOnly={props.disabled}
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    }),
    // A single reference: its list opens with the field, and a pick saves.
    categoryId: form.edit('categoryId', {
      kind: 'choice',
      control: (props) => (
        <WidgetCategoryCombobox
          id={props.id}
          value={props.value ?? null}
          onChange={(categoryId) => props.commit(categoryId)}
          invalid={props.invalid}
          readOnly={props.disabled}
          defaultOpen
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    }),
    // A day: the package's date preset, with the form's quick picks; its
    // rule and save are the form's. A day picked saves; a typed one saves
    // on Enter or leaving it.
    availableFrom: form.preset(
      'availableFrom',
      inPlace.date({ value: availableFromToDay(widget.availableFrom), required: true, quickPicks: true, save: async () => {} }),
    ),
    assigneeEmail: form.edit('assigneeEmail', {
      kind: 'text',
      control: (props) => (
        <WidgetAssigneeInput
          id={props.id}
          value={props.value}
          onChange={props.onChange}
          invalid={props.invalid}
          readOnly={props.disabled}
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    }),
    // Several picks from a fixed list: leaving saves.
    tags: form.edit('tags', {
      kind: 'multi',
      control: (props) => (
        <WidgetTagsPicker id={props.id} value={props.value} onChange={props.onChange} invalid={props.invalid} aria-label={props.label} />
      ),
    }),
    price: form.edit('price', {
      kind: 'text',
      control: (props) => (
        <WidgetPriceInput
          id={props.id}
          value={props.value}
          onChange={props.onChange}
          invalid={props.invalid}
          readOnly={props.disabled}
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    }),
    // Notes, as rich text, edited where they're read (`inline`): no click
    // to open, the caret goes where you click, and it saves as it's typed
    // (a pause after typing stops). Ctrl/Cmd+Enter or Esc saves now; Enter
    // is a new line. Notes are inline by default.
    description: form.edit('description', {
      kind: 'long-text',
      inline: true,
      control: (props) => (
        <WidgetDescriptionEditor
          id={props.id}
          value={props.value}
          onChange={props.onChange}
          onProblem={props.onProblem}
          invalid={props.invalid}
          readOnly={props.disabled}
          inline={props.inline}
          foldKey={descriptionFoldKey(widget.id)}
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    }),
    // Several picks: Enter picks, leaving saves. The server keeps ids in
    // ascending order, so order alone isn't a change.
    extraCategoryIds: form.edit('extraCategoryIds', {
      kind: 'multi',
      isEqual: sameIds,
      control: (props) => (
        <WidgetExtraCategoriesPicker
          id={props.id}
          value={props.value}
          onChange={props.onChange}
          invalid={props.invalid}
          readOnly={props.disabled}
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    }),
    // Sub-records: the form's own row for each item (and the one being
    // added), the form's rules for the list, ticking still a quick action.
    checklist: editInPlace<ChecklistItemValue>({
      kind: 'list',
      value: widget.checklist,
      schema: rules.checklist,
      save: (change) => saveChange((current) => ({ checklist: change(current.checklist) })),
      newItem: () => ({ text: '', done: false }),
      itemName: (index) => `item ${index + 1}`,
      addLabel: 'Add Item',
      renderShown: (_item, index) => <ChecklistItem widget={widget} index={index} />,
      renderItem: (props) => (
        <WidgetChecklistItemFields
          index={props.index}
          done={props.value.done}
          onDoneChange={(done) => props.onChange({ ...props.value, done })}
          invalid={props.invalid}
          readOnly={props.disabled}
          textProps={{
            id: props.id,
            value: props.value.text,
            onChange: (event) => props.onChange({ ...props.value, text: event.target.value }),
            'aria-describedby': props.describedBy,
          }}
        />
      ),
    }),
    // Sub-records with a reference: the same list kind, the form's row
    // (WidgetPairingItemFields) as each item's fields. A pick from the
    // combobox changes the draft; Enter or leaving the row saves it. The
    // new item starts with no category, which the schema refuses, so a
    // blank pairing is never sent.
    pairings: editInPlace<PairingValue>({
      kind: 'list',
      value: widget.pairings,
      schema: rules.pairings,
      save: (change) => saveChange((current) => ({ pairings: change(current.pairings) })),
      newItem: () => ({ categoryId: undefined as unknown as number, note: '' }),
      itemName: (index) => `pairing ${index + 1}`,
      addLabel: 'Add Pairing',
      renderShown: (item) => <PairingShown item={item} />,
      renderItem: (props) => (
        <WidgetPairingItemFields
          id={props.id}
          index={props.index}
          value={props.value}
          onCategoryChange={(categoryId) => props.onChange({ ...props.value, categoryId })}
          categoryInvalid={props.invalid}
          readOnly={props.disabled}
          describedBy={props.describedBy}
          noteProps={{
            value: props.value.note,
            onChange: (event) => props.onChange({ ...props.value, note: event.target.value }),
          }}
        />
      ),
    }),
  }
}

// The plan's "View screen" section, in order. Labels match the form's.
function widgetSections(widget: Widget, edits: WidgetEdits): EntityViewSection[] {
  return [
    {
      title: 'Details',
      placement: 'rail',
      fields: [
        // A reference shows the linked record's name. WidgetCategory has no
        // view of its own, so it's plain text; a referenced entity that has
        // one links to it: <Link to={`/<other>/${id}`}>.
        { label: 'Category', edit: edits.categoryId, value: <CategoryName id={widget.categoryId} /> },
        {
          label: 'Extra Categories',
          emptyLabel: 'No extra categories',
          edit: edits.extraCategoryIds,
          value: widget.extraCategoryIds.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {widget.extraCategoryIds.map((id) => (
                <Badge key={id} variant="outline">
                  <CategoryName id={id} />
                </Badge>
              ))}
            </div>
          ),
        },
        {
          label: 'Tags',
          emptyLabel: 'Untagged',
          edit: edits.tags,
          value: widget.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {widget.tags.map((tag) => (
                <Badge key={tag} variant="outline">
                  {WIDGET_TAG_LABELS[tag]}
                </Badge>
              ))}
            </div>
          ),
        },
        {
          label: 'Available From',
          edit: edits.availableFrom,
          value: dateFormatter.format(new Date(widget.availableFrom)),
        },
        {
          label: 'Price',
          edit: edits.price,
          value: <span className="tabular-nums">{priceFormatter.format(Number(widget.price))}</span>,
        },
        { label: 'Assignee Email', emptyLabel: 'Unassigned', edit: edits.assigneeEmail, value: widget.assigneeEmail },
      ],
    },
    {
      // Long text the author writes as Markdown, rendered to read, and
      // edited in place as rich text. Written as the playbook writes notes
      // (add-an-entity.md "The view: long text and notes"):
      // - foldKey: its toggle headings fold, remembered per widget, shared
      //   by the reader and the editor.
      // Text pasted from another tool that starts at `##` still sits under
      // the section's heading, and its task boxes (`- [ ] item`) tick where
      // they're read through the section's own save: both with no prop.
      title: 'Description',
      content: (
        <Markdown foldKey={descriptionFoldKey(widget.id)}>
          {widget.description}
        </Markdown>
      ),
      edit: edits.description,
    },
    {
      title: 'Checklist',
      emptyLabel: 'No items',
      // Edited in place as a list; the done-count above it follows every
      // tick (each item's box, a quick action).
      content: widget.checklist.length > 0 && <ChecklistDoneCount widget={widget} />,
      edit: edits.checklist,
    },
    {
      title: 'Pairings',
      emptyLabel: 'No pairings',
      // Edited in place as a list; each item reads as PairingShown.
      content: null,
      edit: edits.pairings,
    },
  ]
}

export function WidgetViewRoute() {
  const params = useParams<{ id: string }>()
  const navigate = useNavigate()
  const widgetId = Number(params.id)
  const widgetQuery = useWidgetQuery(widgetId)
  const widget = widgetQuery.data
  // The list as it was left in this tab (its search, filters, sort and
  // page), for the back arrow and after a delete; '/widgets' when it
  // hasn't been shown.
  const listPath = useListReturnPath('/widgets')

  // Names for every category this widget links to, in one lookup by id:
  // its own references and every pairing's.
  const categoryIds = widget
    ? [widget.categoryId, ...widget.extraCategoryIds, ...widget.pairings.map((pairing) => pairing.categoryId)]
    : []
  const categoriesQuery = useWidgetCategoriesByIdsQuery(categoryIds)
  const names = useMemo(() => widgetCategoryNames(categoriesQuery.data), [categoriesQuery.data])

  const editField = useEditWidgetField(widgetId)
  const edits =
    widget &&
    widgetEdits(
      widget,
      (update) => editField.mutateAsync(update),
      (change) => editField.mutateAsync(change),
    )

  return (
    <CategoryNamesContext.Provider value={names}>
      <EntityView
        isLoading={widgetQuery.isLoading}
        error={widgetQuery.error}
        onRetry={() => widgetQuery.refetch()}
        back={{ to: listPath, label: 'Widgets' }}
        title={widget?.name}
        titleEdit={edits && { label: 'Name', ...edits.name }}
        badges={
          widget &&
          edits && (
            <>
              {/* Edited in place: the badge turns into the form's Status buttons. */}
              <EditableValue label="Status" edit={edits.status} layout="inline">
                {WIDGET_STATUS.mark(widget.status)}
              </EditableValue>
              {/* Computed by the server, so it follows a tick once the save answers. */}
              <Badge variant={CHECKLIST_STATE_BADGE_VARIANT[widget.checklistState]}>
                {CHECKLIST_STATE_LABELS[widget.checklistState]}
              </Badge>
              {/* A quick action: flips and saves at once. */}
              <WidgetInStockSwitch widget={widget} />
            </>
          )
        }
        actions={
          widget && (
            <>
              <DeleteWidgetAction widget={widget} onDeleted={() => navigate(listPath)} />
            </>
          )
        }
        sections={widget && edits ? widgetSections(widget, edits) : []}
      />
    </CategoryNamesContext.Provider>
  )
}
