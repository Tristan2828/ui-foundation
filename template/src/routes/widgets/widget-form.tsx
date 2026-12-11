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
import { type FormEvent, useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import {
  type AppError,
  DateField,
  EntityForm,
  ErrorState,
  FormField,
  ListEditor,
  MultiChoice,
  notify,
  useFormVersion,
} from '@tristan2828/ui-foundation'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@tristan2828/ui-foundation/ui/field'
import { Input } from '@tristan2828/ui-foundation/ui/input'
import { Skeleton } from '@tristan2828/ui-foundation/ui/skeleton'
import { Switch } from '@tristan2828/ui-foundation/ui/switch'
import type { components } from '@/api/schema'
import { useCreateWidgetMutation, useUpdateWidgetMutation, useWidgetQuery, withVersion } from './use-widgets'
import {
  WidgetCategoryCombobox,
  WidgetChecklistItemFields,
  WidgetDescriptionEditor,
  WidgetExtraCategoriesPicker,
  WidgetNameInput,
  WidgetPairingItemFields,
  WidgetPriceInput,
  WidgetStatusChoice,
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

  const [submitError, setSubmitError] = useState<AppError | null>(null)
  const [descriptionProblem, setDescriptionProblem] = useState<string | null>(null)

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
      // The toast's words from notify.done: the verb, then the name.
      notify.done(isEdit ? 'Saved' : 'Added', widget.name)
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
      submitLabel={isEdit ? 'Save Changes' : 'Add Widget'}
      onCancel={() => navigate(isEdit ? `/widgets/${widgetId}` : '/widgets', { replace: true })}
      // From the form: leaving with something typed asks first; a refused
      // submit moves to the first problem and counts them ("2 to fix").
      form={form}
    >
      {/* The form standard (add-an-entity.md "Forms"): required first,
          each marked, short fields sized so they share a row (Status,
          Available From and Price), nothing marked "(optional)". */}
      {/* Name, Status, Price, Description and Extra Categories use the
          controls in widget-fields.tsx, the same ones the view edits in
          place with. */}
      {/* A field bound by its name: label, required mark, control and
          error in one (the form found through EntityForm's `form`). */}
      <FormField<WidgetFormValues, 'name'> name="name" label="Name" required id="widget-name">
        {({ field, id, invalid }) => (
          <WidgetNameInput id={id} value={field.value} onChange={field.onChange} invalid={invalid} />
        )}
      </FormField>

      {/* A single reference: the package's ReferenceCombobox
          (WidgetCategoryCombobox), searched as you type, the picked
          category's name from a lookup by id. */}
      <FormField<WidgetFormValues, 'categoryId'> name="categoryId" label="Category" required size="l" id="widget-category">
        {({ field, id, invalid, aria }) => (
          <WidgetCategoryCombobox
            id={id}
            value={field.value ?? null}
            onChange={field.onChange}
            invalid={invalid}
            aria-describedby={aria['aria-describedby']}
          />
        )}
      </FormField>

      {/* A status of three: ChoiceButtons. A group of buttons isn't what a
          <label> names, so it carries the label's words itself. */}
      <FormField<WidgetFormValues, 'status'> name="status" label="Status" required size="m" id="widget-status">
        {({ field, id, invalid, aria }) => (
          <WidgetStatusChoice
            id={id}
            value={field.value}
            onChange={field.onChange}
            invalid={invalid}
            aria-label="Status"
            aria-describedby={aria['aria-describedby']}
          />
        )}
      </FormField>

      {/* A day ahead: the foundation's DateField, typed or picked, with
          Today, Tomorrow, This Weekend and Next Week over its calendar
          (quickPicks). Bound by name, as Name is. */}
      <FormField<WidgetFormValues, 'availableFrom'>
        name="availableFrom"
        label="Available From"
        required
        size="m"
        id="widget-available-from"
      >
        {({ field, id, invalid, aria }) => (
          <DateField
            id={id}
            value={field.value}
            onChange={field.onChange}
            invalid={invalid}
            aria-describedby={aria['aria-describedby']}
            quickPicks
          />
        )}
      </FormField>

      <FormField<WidgetFormValues, 'price'> name="price" label="Price" required size="s" id="widget-price">
        {({ field, id, invalid }) => (
          <WidgetPriceInput id={id} value={field.value} onChange={field.onChange} invalid={invalid} />
        )}
      </FormField>

      <FormField<WidgetFormValues, 'assigneeEmail'> name="assigneeEmail" label="Assignee Email" id="widget-assignee">
        {({ field, id, aria }) => <Input id={id} type="email" {...aria} {...field} />}
      </FormField>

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
          itemNoun="item"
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
          itemNoun="pairing"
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
