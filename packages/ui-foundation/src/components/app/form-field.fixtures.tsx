import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { createMemoryRouter, Link, RouterProvider, useNavigate, useSearchParams } from 'react-router'
import type { AppError } from '@/api/contracts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EntityForm } from './entity-form'
import { FormField } from './form-field'
import { NameDialog } from './name-dialog'
import { OptionSelect, type OptionSelectOption } from './option-select'

// FormField, EntityForm and FormDialog given `form={form}` and nothing
// else of the form's, and NameDialog:
//
// - Bound form: a new book whose fields are FormFields (no Controller,
//   Field, FieldLabel or FieldError in sight) in an EntityForm given only
//   `form`: no `dirty`, `errors` or `isSubmitting`. A data router, so the
//   leave guard works: "Books" leaves, a save lands on /books/added.
// - Name dialog: New Topic (empty), Rename (the current name filled in)
//   and a picker's Create (the typed name filled in). "taken" is refused
//   on the field, "fail" by the server; anything else saves after 300ms.
//
// e2e/form-field.spec.ts drives them; axe in both themes and every
// palette is fixtures-visual.spec.ts's.

type Status = 'to-read' | 'reading' | 'done'
const STATUSES: OptionSelectOption<Status>[] = [
  { value: 'to-read', label: 'To read' },
  { value: 'reading', label: 'Reading' },
  { value: 'done', label: 'Done' },
]

type Book = { title: string; author: string; status: Status | null; pages: string }
const EMPTY: Book = { title: '', author: '', status: null, pages: '' }

function NewBook() {
  const navigate = useNavigate()
  const form = useForm<Book>({ defaultValues: EMPTY })
  const onSubmit = form.handleSubmit(
    (values) =>
      new Promise<void>((resolve) =>
        setTimeout(() => {
          resolve()
          navigate(`/books/added?title=${encodeURIComponent(values.title.trim())}`, { replace: true })
        }, 300),
      ),
  )
  return (
    <EntityForm title="New Book" form={form} onSubmit={onSubmit} submitLabel="Add Book" onCancel={() => navigate('/books')}>
      <FormField<Book, 'title'> name="title" label="Title" required rules={{ validate: (value) => value.trim() !== '' || 'Give it a title' }}>
        {({ field, id, aria }) => <Input id={id} {...aria} {...field} />}
      </FormField>
      <FormField<Book, 'author'> name="author" label="Author" hint="As on the cover." size="l">
        {({ field, id, aria }) => <Input id={id} {...aria} {...field} />}
      </FormField>
      <FormField<Book, 'status'> name="status" label="Status" required size="m" rules={{ required: 'Pick a status' }}>
        {({ field, id, invalid }) => (
          <OptionSelect id={id} options={STATUSES} value={field.value} onValueChange={field.onChange} invalid={invalid} placeholder="Pick one" />
        )}
      </FormField>
      <FormField<Book, 'pages'> name="pages" label="Pages" size="s">
        {({ field, id, aria }) => <Input id={id} inputMode="numeric" {...aria} {...field} />}
      </FormField>
    </EntityForm>
  )
}

function Books() {
  return (
    <div className="flex flex-col items-start gap-2">
      <h1 className="type-page-title text-foreground">Books</h1>
      <Link to="/books/new" className="text-link underline">
        New Book
      </Link>
    </div>
  )
}

function Added() {
  const [params] = useSearchParams()
  return <p className="type-body text-foreground">Added {params.get('title')}</p>
}

function BoundFormStory() {
  const [router] = useState(() =>
    createMemoryRouter(
      [
        { path: '/books', element: <Books /> },
        {
          path: '/books/new',
          element: (
            <div className="flex flex-col gap-4">
              <nav aria-label="Books nav">
                <Link to="/books" className="type-label text-link underline">
                  Books
                </Link>
              </nav>
              <NewBook />
            </div>
          ),
        },
        { path: '/books/added', element: <Added /> },
      ],
      { initialEntries: ['/books', '/books/new'], initialIndex: 1 },
    ),
  )
  return <RouterProvider router={router} />
}

const TAKEN: AppError = { kind: 'validation', message: 'Invalid', fieldErrors: { name: ['A topic has that name already'] } }
const FAILED: AppError = { kind: 'server', message: "Couldn't save the topic: the server didn't answer." }

// The "server": "taken" and "fail" are refused, anything else saved.
const save = (name: string) =>
  new Promise<void>((resolve, reject) =>
    setTimeout(() => (name === 'taken' ? reject(TAKEN) : name === 'fail' ? reject(FAILED) : resolve()), 300),
  )

function NameDialogStory() {
  const [open, setOpen] = useState<'new' | 'rename' | 'create' | null>(null)
  const [topic, setTopic] = useState('Garden')
  const [saved, setSaved] = useState('nothing yet')
  const onSave = async (name: string) => {
    await save(name)
    setSaved(name)
    if (open === 'rename') setTopic(name)
  }
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="type-body text-foreground">Topic: {topic}</p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => setOpen('new')}>
          New Topic
        </Button>
        <Button variant="outline" onClick={() => setOpen('rename')}>
          Rename
        </Button>
        <Button variant="outline" onClick={() => setOpen('create')}>
          Create “Kitchen”
        </Button>
      </div>
      <p className="type-body text-foreground" data-testid="saved">
        Saved: {saved}
      </p>
      <NameDialog
        title={open === 'rename' ? 'Rename Topic' : 'New Topic'}
        submitLabel={open === 'rename' ? 'Save' : 'Add Topic'}
        open={open !== null}
        onOpenChange={(next) => !next && setOpen(null)}
        defaultName={open === 'rename' ? topic : open === 'create' ? 'Kitchen' : ''}
        maxLength={40}
        onSave={onSave}
      />
    </div>
  )
}

const meta: Meta = { title: 'App/FormField', parameters: { controls: { disable: true } } }
export default meta

export const BoundForm: StoryObj = { name: 'Bound form', render: () => <BoundFormStory /> }

export const NameDialogs: StoryObj = { name: 'Name dialog', render: () => <NameDialogStory /> }
