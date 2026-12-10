# EntityForm and FormDialog: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Covers `EntityForm`,
`FormDialog` and `FormSection`, with the conflict notice and the leave
guard they hold. Drawn from:
- the package's code (`entity-form.tsx`, `form-dialog.tsx`,
  `form-section.tsx`, `form-conflict-notice.tsx`, `form-leave-guard.tsx`);
- the conventions (`add-an-entity.md` §Forms, §Dialogs and "Saves that
  don't overwrite");
- the fixtures harness, running;
- the three apps' code and the template;
- similar libraries (shadcn's form field pattern, Mantine's form, Ant
  Design's Form.Item).

## Summary

The form chrome is used everywhere homebase has a form: 27 EntityForms,
27 FormDialogs and 97 FormSections. What costs is inside and around it:

- **Each field.** Each is four or five components long (`Field`,
  `FieldLabel`, `Controller`, `FieldDescription`, `FieldError`): 221
  Controllers and 287 FieldErrors, and 11 files define the same local
  `field()` helper to shorten it.
- **The chrome's props.** They repeat what the form already knows:
  `dirty={form.formState.isDirty}` and `errors={form.formState.errors}`
  are hand-passed. Four homebase create forms leave `dirty` out, so
  leaving them drops typed work without "Discard your changes?". Nothing
  catches it.
- **The smallest dialog.** A dialog with one name field is written again
  in each app: homebase's `NewNamedDialog` has 16 uses, and quick-jot
  has two hand-built rename dialogs.

A bound field (I1), the chrome taking the form itself (I2) and a one-field
dialog (I3) would take most of that away.

## Ideas

### I1. A Form Field in One Line

- **Value:** high. **Effort:** medium. **Confidence:** high.
- **Track:** structure. Homebase's forms need it (46 files with
  `Controller`).
- **What it would do:** for the agent, one component bound to the form
  by name: label, hint, required mark, the control and its error. It
  replaces the `Field` + `FieldLabel` + `Controller` + `FieldDescription`
  + `FieldError` block. The rules the playbook states in prose come with
  it: the required mark through `FieldLabel`, the error under the
  control, `aria-invalid`, and the control's id tied to its label.
- **Evidence:**
  - Homebase has 221 `Controller`s in 46 files and 287 `FieldError`s.
  - 11 files define the same local helper, `const field = (name, label,
    render, { hint, required, size }) => <Field>…</Field>`. They are the
    media module's forms and views for shows, comics, books, series,
    adaptations and reading lists.
  - Similar libraries give a form field that takes the form's name and
    draws label, control and message together.
- **Where:** the `field` primitive (`ui/field`) or a new app-level export
  beside `EntityForm`.
- **Contract:** additive (a new export; the pieces stay).
- **Direction:**
  - It takes `name`, `label`, `hint`, `required`, `size` and a render
    function for the control, and reads the form from react-hook-form's
    context.
  - The package's own field controls (`DateField`, `RecurrenceField`,
    the pickers) fit in it unchanged.
- **Outcome:** #646.

### I2. EntityForm and FormDialog Take the Form

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. Homebase's forms need it (54).
- **What it would do:** for the agent, `form={form}` in place of `dirty`,
  `errors`, `isSubmitting` and a hand-wrapped `onSubmit`. The chrome
  reads the leave guard's dirtiness, the first invalid field and the
  submitting state from the form. For the person, no form loses typed
  work because a prop was forgotten.
- **Evidence:**
  - `dirty={form.formState.isDirty}` and `errors={form.formState.errors}`
    are on 23 of 27 homebase EntityForms and all 27 FormDialogs.
  - The four EntityForms without them (`adaptation-form.tsx`,
    `comic-form.tsx`, `reading-list-form.tsx`, `series-form.tsx`) have no
    leave guard and no jump to the first problem. `dirty` is optional and
    silently off.
  - The playbook says "Pass `dirty={formState.isDirty}` and
    `errors={formState.errors}`" in prose only.
- **Where:** EntityForm and FormDialog.
- **Contract:** additive. The separate props stay and win when given.
- **Direction:** a structural type for the form, so the package states
  what it reads. The playbook's form step shows `form={form}` and drops
  the prose rule.
- **Outcome:** #647.

### I3. A Dialog That Asks for One Name

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. Homebase's small lookups and pickers' Create,
  and quick-jot's renames, need it.
- **What it would do:** for the agent, a ready dialog for the commonest
  small form, one required text field. It covers "New Topic" from a
  list's New, Create "typed name" from a picker, and "Rename". It brings
  its own validation, its failed save in the dialog, and the typed name
  filled in when it opens from a picker.
- **Evidence:**
  - homebase's `components/new-named/new-named-dialog.tsx` is a
    FormDialog with one required name field. It has 16 uses across three
    modules, opened from list headers and from pickers' Create.
  - `new-provider-dialog.tsx` and `new-diagnosis-dialog.tsx` are the same
    shape.
  - quick-jot hand-builds `rename-note-dialog.tsx` (69 lines) and
    `rename-snippet-dialog.tsx` (76 lines), near-copies of each other,
    without FormDialog.
- **Where:** a new export beside FormDialog.
- **Contract:** additive (a new export).
- **Direction:** it is built on FormDialog and I1's field, so it keeps
  the dialogs standard. It pairs with #551 (a picker's Create opens the
  app's form), which can open this dialog when the form is a single name.
- **Outcome:** #648.

### I4. Ctrl+Enter Saves From Anywhere in the Form

- **Value:** low. **Effort:** small. **Confidence:** medium.
- **Track:** structure. No app yet. It would come on when someone
  writes long text in forms and reaches for the keyboard to save.
- **What it would do:** for the person, ⌘+Enter or Ctrl+Enter submits
  the form from any field, including a text area or the notes editor,
  where Enter makes a new line.
- **Evidence:** in the harness's `App/FormDialog` Long fixture, saving
  from the keyboard means tabbing past every field to Add Book.
  EntityForm and FormDialog have no key handling of their own.
- **Where:** EntityForm and FormDialog.
- **Contract:** additive.
- **Direction:** named in the controls legend, and hinted on the submit
  button's tooltip.
- **Outcome:** Not now.

### Already Queued, Left Out

- **"Changed elsewhere" for an app's own dialog:** #592. Homebase's
  `record-edits/changed-elsewhere.tsx` is its workaround for the house
  dialogs that write a whole list.
- **A picker's Create opening the app's form:** #551.
- **Dated entries added and edited in place:** homebase's five
  timelines with a small `<form>` are #616 (the Timeline review).
- **In `DEFERRED.md`:**
  - "`FormSection` doesn't fold";
  - "`EntityForm` doesn't name the browser tab";
  - "A form's Keep Mine sends the whole form".

## Questions for the Developer

None.

## How This Was Done

- **Harness** (`npm run harness` on :6185):
  - `App/FormDialog` Default and Long, `App/EntityForm` Default and
    Sections, and `App/Form Conflict`;
  - at 1366px and 375px (the dialog full screen with its bar pinned),
    light and dark, on the Silver and Amber palettes;
  - with the keyboard: the first field takes focus, and Tab runs to
    Cancel and the submit button.
- **Apps:**
  - homebase: every prop counted on 27 EntityForms, 27 FormDialogs and
    97 FormSections. Never passed on EntityForm: `onRetry`, `conflict`,
    `danger` and `firstInvalid`. Also read: its `NewNamedDialog`, the
    `field()` helpers and the 24 files with a hand-built `<form>`.
  - quick-jot: two rename dialogs.
  - palm-datebook: its own dialogs, kept for its look by the developer's
    choice.
- **Template:** `widget-form.tsx`, read.
- **Similar libraries** (ideas only):
  - shadcn's form field pattern over react-hook-form;
  - Mantine's form helpers;
  - Ant Design's Form.Item, where a field takes its name and draws its
    label and message.
- **Faults found:** none in the package. Homebase's four create forms
  without `dirty` are the app's to fix. They are named under I2.
