// The widget form. Handles both create (/widgets/new) and edit
// (/widgets/:id/edit) — a thin consumer of the EntityForm composite. Table,
// view and form are the copy-this-file reference for the entity playbook
// (docs/foundation/add-an-entity.md).
//
// Every way out lands on a view: saving an edit, or cancelling one, goes
// back to the widget's view, and creating opens the new widget's view.
// Cancelling a create, with no widget to show, goes back to the list. Each
// replaces the form's history entry, so Back from the view returns to
// where the user came from, not to the form they just left.
//
// An edit's save says which version of the widget the form was opened
// with (useFormVersion): if another tab, a phone or a chat saved it since,
// the server refuses it (a 409), nothing is written, what was typed stays,
// and the bar asks "Changed elsewhere": Keep Mine or Show Saved
// (docs/foundation/add-an-entity.md "Saves that don't overwrite").
import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarIcon } from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import {
  type AppError,
  EntityForm,
  ErrorState,
  ListEditor,
  MultiChoice,
  useFormVersion,
} from '@tristan2828/ui-foundation'
import { Button } from '@tristan2828/ui-foundation/ui/button'
import { Calendar } from '@tristan2828/ui-foundation/ui/calendar'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@tristan2828/ui-foundation/ui/combobox'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@tristan2828/ui-foundation/ui/field'
import { Input } from '@tristan2828/ui-foundation/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@tristan2828/ui-foundation/ui/popover'
import { Skeleton } from '@tristan2828/ui-foundation/ui/skeleton'
import { Switch } from '@tristan2828/ui-foundation/ui/switch'
import type { components } from '@/api/schema'
import { useWidgetCategoriesByIdsQuery, useWidgetCategoriesQuery, widgetCategoryNames } from './use-widget-categories'
import { useCreateWidgetMutation, useUpdateWidgetMutation, useWidgetQuery, withVersion } from './use-widgets'
import {
  WidgetChecklistItemFields,
  WidgetDescriptionEditor,
  WidgetExtraCategoriesPicker,
  WidgetNameInput,
  WidgetPairingItemFields,
  WidgetPriceInput,
  WidgetStatusSelect,
} from './widget-fields'
import {
  WIDGET_FORM_DEFAULTS,
  WIDGET_TAGS,
  WIDGET_TAG_LABELS,
  formValuesToWidgetCreate,
  formValuesToWidgetUpdate,
  widgetFormSchema,
  widgetToFormValues,
  type WidgetFormValues,
} from './widget-schema'

type Widget = components['schemas']['Widget']

const pickerDateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

function WidgetFormSkeleton() {
  return (
    <div className="flex max-w-xl flex-col gap-6" data-state="loading">
      <Skeleton className="h-6 w-40" />
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  )
}

export function WidgetFormRoute() {
  const params = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const isEdit = params.id !== undefined
  const widgetId = isEdit ? Number(params.id) : Number.NaN

  const widgetQuery = useWidgetQuery(widgetId, { enabled: isEdit })
  const createWidget = useCreateWidgetMutation()
  const updateWidget = useUpdateWidgetMutation(widgetId)
  // The widget the form opened with, and its version for the save: a
  // refetch in the background never resets what's typed.
  const version = useFormVersion({ record: widgetQuery.data, withVersion, refetch: widgetQuery.refetch })

  const [categorySearch, setCategorySearch] = useState('')
  const categoriesQuery = useWidgetCategoriesQuery(categorySearch)

  const [submitError, setSubmitError] = useState<AppError | null>(null)
  const [descriptionProblem, setDescriptionProblem] = useState<string | null>(null)
  const [availableFromOpen, setAvailableFromOpen] = useState(false)

  const form = useForm<WidgetFormValues>({
    resolver: zodResolver(widgetFormSchema),
    defaultValues: WIDGET_FORM_DEFAULTS,
    // RHF's documented alternative to resetting inside a useEffect: `values`
    // re-syncs the form whenever the prop changes: once the edit-mode fetch
    // resolves, and on Show Saved after a conflict. From the widget the
    // form opened with (useFormVersion), not the query's latest.
    values: isEdit && version.record ? widgetToFormValues(version.record) : undefined,
  })

  // Sub-records: the items live in the form's own state and save with the
  // widget. useFieldArray's `fields` carry the stable keys ListEditor needs.
  // The chosen category's name, looked up by its id: a search shows only
  // its first page, so a widget's category may not be among the results,
  // and the box would show nothing for it.
  const categoryId = useWatch({ control: form.control, name: 'categoryId' })
  const chosenCategoryQuery = useWidgetCategoriesByIdsQuery(categoryId == null ? [] : [categoryId])
  const categoryNames = useMemo(
    () => widgetCategoryNames(categoriesQuery.data, chosenCategoryQuery.data),
    [categoriesQuery.data, chosenCategoryQuery.data],
  )

  const checklist = useFieldArray({ control: form.control, name: 'checklist' })
  const pairings = useFieldArray({ control: form.control, name: 'pairings' })

  if (isEdit && widgetQuery.isLoading) {
    return <WidgetFormSkeleton />
  }

  if (isEdit && widgetQuery.error) {
    return <ErrorState error={widgetQuery.error} onRetry={() => widgetQuery.refetch()} />
  }

  const isSubmitting = createWidget.isPending || updateWidget.isPending

  // The description's editor reports an edit it can't save (onProblem):
  // the field's error, and Save refused while it stands. Without this the
  // form would keep the last text that could be saved and send that,
  // saying it worked.
  const onDescriptionProblem = (message: string | null) => {
    setDescriptionProblem(message)
    if (message) form.setError('description', { type: 'refused', message })
    else if (form.getFieldState('description').error?.type === 'refused') form.clearErrors('description')
  }

  const save = form.handleSubmit((values) => {
    setSubmitError(null)

    const onSuccess = (widget: Widget) => {
      toast.success(isEdit ? 'Widget updated' : 'Widget created')
      navigate(`/widgets/${widget.id}`, { replace: true })
    }
    const onError = (error: AppError) => {
      // Changed elsewhere: the bar's conflict Notice (EntityForm `conflict`).
      if (version.refused(error)) return
      if (error.kind === 'validation' && error.fieldErrors) {
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          form.setError(field as keyof WidgetFormValues, { message: messages[0] })
        }
      } else {
        setSubmitError(error)
      }
    }

    if (isEdit) {
      updateWidget.mutate(version.send(formValuesToWidgetUpdate(values)), { onSuccess, onError })
    } else {
      createWidget.mutate(formValuesToWidgetCreate(values), { onSuccess, onError })
    }
  })
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (descriptionProblem) {
      event.preventDefault()
      form.setError('description', { type: 'refused', message: descriptionProblem }, { shouldFocus: true })
      return
    }
    return save(event)
  }

  return (
    <EntityForm
      title={isEdit ? 'Edit Widget' : 'New Widget'}
      onSubmit={onSubmit}
      isSubmitting={isSubmitting}
      submitError={submitError}
      conflict={version.conflict}
      submitLabel={isEdit ? 'Save Changes' : 'Create Widget'}
      onCancel={() => navigate(isEdit ? `/widgets/${widgetId}` : '/widgets', { replace: true })}
      // Leaving with something typed asks first; a refused submit moves to
      // the first problem and counts them ("2 to fix").
      dirty={form.formState.isDirty}
      errors={form.formState.errors}
    >
      {/* The form standard (add-an-entity.md "Forms"): required first,
          each marked, short fields sized so they share a row (Status,
          Available From and Price), nothing marked "(optional)". */}
      {/* Name, Status, Price, Description and Extra Categories use the
          controls in widget-fields.tsx, the same ones the view edits in
          place with. */}
      <Field data-invalid={!!form.formState.errors.name}>
        <FieldLabel htmlFor="widget-name" required>
          Name
        </FieldLabel>
        <Controller
          control={form.control}
          name="name"
          render={({ field }) => (
            <WidgetNameInput
              id="widget-name"
              value={field.value}
              onChange={field.onChange}
              invalid={!!form.formState.errors.name}
            />
          )}
        />
        <FieldError errors={[form.formState.errors.name]} />
      </Field>

      <Field data-invalid={!!form.formState.errors.categoryId}>
        <FieldLabel htmlFor="widget-category" required>
          Category
        </FieldLabel>
        <Controller
          control={form.control}
          name="categoryId"
          render={({ field }) => (
            <Combobox
              // `items` must carry the same shape as `value` (a plain category id), not the raw
              // Category objects: Base UI compares with Object.is, so objects never match a numeric
              // value and the input stays blank in edit mode.
              items={(categoriesQuery.data ?? []).map((category) => category.id)}
              // Base UI decides controlled-vs-uncontrolled from whether
              // `value` is `undefined` on the FIRST render, not on every
              // render — the schema's default (no category chosen yet)
              // starts as `undefined`, so without this coalesce, selecting
              // a category flips the combobox from uncontrolled to
              // controlled mid-lifecycle and Base UI logs a warning. `null`
              // is a defined "nothing selected" value the field never had.
              value={field.value ?? null}
              onValueChange={(value) => field.onChange(value)}
              // Deliberately uncontrolled: only listening via onInputValueChange (for the server-side
              // search). Controlling inputValue would leave a categoryId set from outside (editing)
              // with no path to populate the box; uncontrolled, Base UI resolves the text itself.
              onInputValueChange={setCategorySearch}
              itemToStringLabel={(id: number) => categoryNames.get(id) ?? ''}
              filter={null}
            >
              <ComboboxInput
                id="widget-category"
                aria-invalid={!!form.formState.errors.categoryId}
                placeholder="Search categories"
              />
              <ComboboxContent>
                <ComboboxEmpty>No categories found.</ComboboxEmpty>
                <ComboboxList>
                  {(categoriesQuery.data ?? []).map((category) => (
                    <ComboboxItem key={category.id} value={category.id}>
                      {category.name}
                    </ComboboxItem>
                  ))}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          )}
        />
        <FieldError errors={[form.formState.errors.categoryId]} />
      </Field>

      <Field size="m" data-invalid={!!form.formState.errors.status}>
        <FieldLabel htmlFor="widget-status" required>
          Status
        </FieldLabel>
        <Controller
          control={form.control}
          name="status"
          render={({ field }) => (
            <WidgetStatusSelect
              id="widget-status"
              value={field.value}
              onChange={field.onChange}
              invalid={!!form.formState.errors.status}
            />
          )}
        />
        <FieldError errors={[form.formState.errors.status]} />
      </Field>

      {/* A date picker of its own: `kind="date"` keeps it beside another date on a phone.
          A pick closes it, as DateField's does: left open it covers the fields below, and a
          press meant for one of them picks another day. */}
      <Field size="m" kind="date" data-invalid={!!form.formState.errors.availableFrom}>
        <FieldLabel htmlFor="widget-available-from" required>
          Available From
        </FieldLabel>
        <Controller
          control={form.control}
          name="availableFrom"
          render={({ field }) => (
            <Popover open={availableFromOpen} onOpenChange={setAvailableFromOpen}>
              <PopoverTrigger
                render={
                  <Button
                    id="widget-available-from"
                    type="button"
                    variant="outline"
                    aria-invalid={!!form.formState.errors.availableFrom}
                    className="w-full justify-start font-normal"
                  />
                }
              >
                <CalendarIcon className="size-4" />
                {field.value ? pickerDateFormatter.format(field.value) : 'Pick a date'}
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  // Picking the chosen day again keeps it, never unsets it.
                  required
                  selected={field.value}
                  onSelect={(date: Date) => {
                    field.onChange(date)
                    setAvailableFromOpen(false)
                  }}
                />
              </PopoverContent>
            </Popover>
          )}
        />
        <FieldError errors={[form.formState.errors.availableFrom]} />
      </Field>

      <Field size="s" data-invalid={!!form.formState.errors.price}>
        <FieldLabel htmlFor="widget-price" required>
          Price
        </FieldLabel>
        <Controller
          control={form.control}
          name="price"
          render={({ field }) => (
            <WidgetPriceInput
              id="widget-price"
              value={field.value}
              onChange={field.onChange}
              invalid={!!form.formState.errors.price}
            />
          )}
        />
        <FieldError errors={[form.formState.errors.price]} />
      </Field>

      <Field data-invalid={!!form.formState.errors.assigneeEmail}>
        <FieldLabel htmlFor="widget-assignee">Assignee Email</FieldLabel>
        <Input
          id="widget-assignee"
          type="email"
          aria-invalid={!!form.formState.errors.assigneeEmail}
          {...form.register('assigneeEmail')}
        />
        <FieldError errors={[form.formState.errors.assigneeEmail]} />
      </Field>

      <Field data-invalid={!!form.formState.errors.description}>
        {/* A rich-text area is no <input>: the label names it by id. */}
        <FieldLabel id="widget-description-label" htmlFor="widget-description" required>
          Description
        </FieldLabel>
        <Controller
          control={form.control}
          name="description"
          render={({ field }) => (
            <WidgetDescriptionEditor
              id="widget-description"
              aria-labelledby="widget-description-label"
              value={field.value}
              onChange={field.onChange}
              onProblem={onDescriptionProblem}
              invalid={!!form.formState.errors.description}
            />
          )}
        />
        <FieldError errors={[form.formState.errors.description]} />
      </Field>

      <Field data-invalid={!!form.formState.errors.tags}>
        <FieldLabel htmlFor="widget-tags">Tags</FieldLabel>
        <Controller
          control={form.control}
          name="tags"
          render={({ field }) => (
            <MultiChoice
              id="widget-tags"
              options={WIDGET_TAGS}
              getLabel={(tag) => WIDGET_TAG_LABELS[tag]}
              value={field.value}
              onValueChange={field.onChange}
              placeholder="Add tags"
              aria-invalid={!!form.formState.errors.tags}
            />
          )}
        />
        <FieldError errors={[form.formState.errors.tags]} />
      </Field>

      <Field data-invalid={!!form.formState.errors.extraCategoryIds}>
        <FieldLabel htmlFor="widget-extra-categories">Extra Categories</FieldLabel>
        <Controller
          control={form.control}
          name="extraCategoryIds"
          render={({ field }) => (
            <WidgetExtraCategoriesPicker
              id="widget-extra-categories"
              value={field.value}
              onChange={field.onChange}
              invalid={!!form.formState.errors.extraCategoryIds}
            />
          )}
        />
        <FieldError errors={[form.formState.errors.extraCategoryIds]} />
      </Field>

      {/* Sub-records: a fieldset, since the legend names a group of inputs
          rather than one. Each row's controls are named by position
          ("Item 2 text"), which is also how the row buttons name it. */}
      <FieldSet>
        <FieldLegend variant="label">Checklist</FieldLegend>
        <ListEditor
          aria-label="Checklist"
          items={checklist.fields}
          itemName={(index) => `item ${index + 1}`}
          addLabel="Add Item"
          emptyText="No items yet."
          max={50}
          onAdd={() => checklist.append({ text: '', done: false })}
          onRemove={checklist.remove}
          onMove={checklist.move}
          renderItem={(index) => {
            const error = form.formState.errors.checklist?.[index]?.text
            return (
              <Controller
                control={form.control}
                name={`checklist.${index}.done`}
                render={({ field }) => (
                  <WidgetChecklistItemFields
                    index={index}
                    done={field.value}
                    onDoneChange={field.onChange}
                    invalid={!!error}
                    textProps={form.register(`checklist.${index}.text`)}
                    error={<FieldError errors={[error]} />}
                  />
                )}
              />
            )
          }}
        />
        <FieldError errors={[form.formState.errors.checklist?.root ?? form.formState.errors.checklist]} />
      </FieldSet>

      {/* Sub-records whose items hold a reference: each row picks a
          category with the same searchable combobox as Category above, and
          a server 422 at ["body", "pairings", 2, "categoryId"] binds to
          that row's picker. */}
      <FieldSet>
        <FieldLegend variant="label">Pairings</FieldLegend>
        <ListEditor
          aria-label="Pairings"
          items={pairings.fields}
          itemName={(index) => `pairing ${index + 1}`}
          addLabel="Add Pairing"
          emptyText="No pairings yet."
          max={20}
          onAdd={() => pairings.append({ categoryId: undefined as unknown as number, note: '' })}
          onRemove={pairings.remove}
          onMove={pairings.move}
          renderItem={(index) => {
            const errors = form.formState.errors.pairings?.[index]
            return (
              <Controller
                control={form.control}
                name={`pairings.${index}.categoryId`}
                render={({ field }) => (
                  <WidgetPairingItemFields
                    id={`widget-pairing-${index}`}
                    index={index}
                    value={{ categoryId: field.value }}
                    onCategoryChange={field.onChange}
                    categoryInvalid={!!errors?.categoryId}
                    categoryError={<FieldError errors={[errors?.categoryId]} />}
                    noteProps={form.register(`pairings.${index}.note`)}
                    noteInvalid={!!errors?.note}
                    noteError={<FieldError errors={[errors?.note]} />}
                  />
                )}
              />
            )
          }}
        />
        <FieldError errors={[form.formState.errors.pairings?.root ?? form.formState.errors.pairings]} />
      </FieldSet>

      {/* Yes/no: a Switch with its label beside it (Field orientation
          "horizontal"), never a Select of Yes/No. The label is the
          question; the switch is the answer. */}
      <Field orientation="horizontal" data-invalid={!!form.formState.errors.inStock}>
        <Controller
          control={form.control}
          name="inStock"
          render={({ field }) => (
            <Switch
              id="widget-in-stock"
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-invalid={!!form.formState.errors.inStock}
            />
          )}
        />
        <FieldLabel htmlFor="widget-in-stock">In Stock</FieldLabel>
        <FieldError errors={[form.formState.errors.inStock]} />
      </Field>
    </EntityForm>
  )
}
