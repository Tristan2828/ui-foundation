// The widget form, for a new widget (/widgets/new): a thin consumer of
// the EntityForm composite. There's no edit form: every field of a saved
// widget is edited in place on its view (widget-view.tsx). Table, view and
// form are the copy-this-file reference for the entity playbook
// (docs/foundation/add-an-entity.md).
//
// Saving opens the new widget's view; cancelling goes back to the list.
// Each replaces the form's history entry, so Back from the view returns
// to where the user came from, not to the form they just left.
import { zodResolver } from '@hookform/resolvers/zod'
import { type FormEvent, useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { type AppError, DateField, EntityForm, FormField, FormSection, ListEditor, notify } from '@tristan2828/ui-foundation'
import { Field, FieldError, FieldLabel } from '@tristan2828/ui-foundation/ui/field'
import { Switch } from '@tristan2828/ui-foundation/ui/switch'
import { useCreateWidgetMutation } from './use-widgets'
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
import { WIDGET_FORM_DEFAULTS, formValuesToWidgetCreate, widgetFormSchema, type WidgetFormValues } from './widget-schema'

export function WidgetFormRoute() {
  const navigate = useNavigate()
  const createWidget = useCreateWidgetMutation()

  const [submitError, setSubmitError] = useState<AppError | null>(null)
  const [descriptionProblem, setDescriptionProblem] = useState<string | null>(null)

  const form = useForm<WidgetFormValues>({
    resolver: zodResolver(widgetFormSchema),
    defaultValues: WIDGET_FORM_DEFAULTS,
  })

  // Sub-records: the items live in the form's own state and save with the
  // widget. useFieldArray's `fields` carry the stable keys ListEditor needs.
  const checklist = useFieldArray({ control: form.control, name: 'checklist' })
  const pairings = useFieldArray({ control: form.control, name: 'pairings' })

  // The description's editor reports an edit it can't save (onProblem):
  // the field's error, and Add refused while it stands. Without this the
  // form would keep the last text that could be saved and send that,
  // saying it worked.
  const onDescriptionProblem = (message: string | null) => {
    setDescriptionProblem(message)
    if (message) form.setError('description', { type: 'refused', message })
    else if (form.getFieldState('description').error?.type === 'refused') form.clearErrors('description')
  }

  const save = form.handleSubmit((values) => {
    setSubmitError(null)
    createWidget.mutate(formValuesToWidgetCreate(values), {
      onSuccess: (widget) => {
        // The toast's words from notify.done: the verb, then the name.
        notify.done('Added', widget.name)
        navigate(`/widgets/${widget.id}`, { replace: true })
      },
      onError: (error) => {
        if (error.kind === 'validation' && error.fieldErrors) {
          for (const [field, messages] of Object.entries(error.fieldErrors)) {
            form.setError(field as keyof WidgetFormValues, { message: messages[0] })
          }
        } else {
          setSubmitError(error)
        }
      },
    })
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
      title="New Widget"
      onSubmit={onSubmit}
      isSubmitting={createWidget.isPending}
      submitError={submitError}
      submitLabel="Add Widget"
      onCancel={() => navigate('/widgets', { replace: true })}
      // From the form: leaving with something typed asks first; a refused
      // submit moves to the first problem and counts them ("2 to fix").
      form={form}
    >
      {/* The form standard (add-an-entity.md "Forms"): twelve fields, so
          cards, each list in a card of its own; required first, each
          marked; short fields sized so they share a row (Available From and
          Price; Status, a choice, keeps its own); long text last; nothing
          marked "(optional)". Every control but In Stock's is in
          widget-fields.tsx, the same one the view edits in place with. */}
      <FormSection title="Details">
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
          {({ field, id, invalid, aria }) => (
            <WidgetAssigneeInput
              id={id}
              value={field.value}
              onChange={field.onChange}
              invalid={invalid}
              aria-describedby={aria['aria-describedby']}
            />
          )}
        </FormField>

        <FormField<WidgetFormValues, 'tags'> name="tags" label="Tags" id="widget-tags">
          {({ field, id, invalid }) => (
            <WidgetTagsPicker id={id} value={field.value} onChange={field.onChange} invalid={invalid} />
          )}
        </FormField>

        <FormField<WidgetFormValues, 'extraCategoryIds'> name="extraCategoryIds" label="Extra Categories" id="widget-extra-categories">
          {({ field, id, invalid }) => (
            <WidgetExtraCategoriesPicker id={id} value={field.value} onChange={field.onChange} invalid={invalid} />
          )}
        </FormField>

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
      </FormSection>

      {/* Sub-records: a list in a card of its own, the card's title naming
          it. Each row's controls are named by position ("Item 2 text"),
          which is also how the row buttons name it. */}
      <FormSection title="Checklist">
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
      </FormSection>

      {/* Sub-records whose items hold a reference: each row picks a
          category with the same searchable combobox as Category above, and
          a server 422 at ["body", "pairings", 2, "categoryId"] binds to
          that row's picker. */}
      <FormSection title="Pairings">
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
      </FormSection>

      <FormSection title="Description">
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
      </FormSection>
    </EntityForm>
  )
}
