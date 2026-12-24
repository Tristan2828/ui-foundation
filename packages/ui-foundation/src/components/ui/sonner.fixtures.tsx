import type { Meta, StoryObj } from '@/fixtures/types'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ThemeProvider } from '@/components/theme-provider'
import { FormDialog } from '@/components/app/form-dialog'
import { SecondaryFilters } from '@/components/app/secondary-filters'
import { Button } from '@/components/ui/button'
import { DiscardChangesDialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Toaster } from '@/components/ui/sonner'

// Toaster itself takes no interesting props — the Control that matters is
// which toast() variant the trigger button fires, plus its message.
interface ToastStoryArgs {
  type: 'success' | 'error' | 'info' | 'warning' | 'loading'
  message: string
}

const meta: Meta<ToastStoryArgs> = {
  title: 'ui/Toast',
  argTypes: {
    type: {
      control: 'select',
      options: ['success', 'error', 'info', 'warning', 'loading'],
    },
    message: { control: 'text' },
  },
  args: {
    type: 'success',
    message: 'Saved successfully',
  },
  render: (args) => (
    <>
      <Toaster />
      <Button variant="outline" onClick={() => toast[args.type](args.message)}>
        Show Toast
      </Button>
    </>
  ),
}

export default meta
type Story = StoryObj<ToastStoryArgs>

export const Default: Story = {}

// Every tone at once, held open and spread out (`expand`), so axe and the
// glyph check measure each icon on the popover surface in both themes
// and each palette (e2e/fixtures-visual.spec.ts): a success, a delete with
// Undo, an error that stays until it's closed, with a second line (its
// description), an info and a warning.
function AllTonesToasts() {
  useEffect(() => {
    const hold = { duration: Number.POSITIVE_INFINITY }
    toast.success('Added Paper Atlas', { ...hold, id: 'added' })
    toast.success('Deleted Harbor Light', { ...hold, id: 'deleted', action: { label: 'Undo', onClick: () => {} } })
    toast.error('Couldn’t save Harbor Light: the server didn’t answer.', {
      ...hold,
      id: 'failed',
      closeButton: true,
      description: 'Your changes are still on the page.',
    })
    toast.info('Prices are checked every morning.', { ...hold, id: 'info' })
    toast.warning('Two books are due back this week.', { ...hold, id: 'warning' })
  }, [])
  // All five on screen and none mid-fade, so axe never reads a toast
  // part-way through sonner's entrance or its fade past three.
  return <Toaster expand visibleToasts={5} toastOptions={{ style: { transition: 'none' } }} />
}

export const AllTones: Story = { render: () => <AllTonesToasts /> }

// With the page's theme forced, as FoundationProviders' `palette` forces
// it: sonner is told that one, not the device's (e2e/feedback.spec.ts).
function ForcedThemeToasts() {
  const [theme] = useState(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'))
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem forcedTheme={theme}>
      <AllTonesToasts />
    </ThemeProvider>
  )
}

export const ForcedTheme: Story = { render: () => <ForcedThemeToasts /> }

// A failed save's toast held open under a dialog: "Leave" asks "Discard
// your changes?" (a sheet from the bottom on a phone), "Add a Book" opens a
// form dialog (the whole screen there, its buttons in a bar at the bottom),
// whose Cancel asks too once something is typed. The toast sits above the
// sheet, or the bar (e2e/feedback.spec.ts).
function OverADialog() {
  const [asking, setAsking] = useState(false)
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  useEffect(() => {
    toast.error('Couldn’t save Harbor Light', { duration: Number.POSITIVE_INFINITY, id: 'failed', description: 'The database is down.' })
  }, [])
  return (
    <div className="flex gap-2 p-4">
      <Button variant="outline" onClick={() => setAsking(true)}>
        Leave
      </Button>
      <Button variant="outline" onClick={() => setAdding(true)}>
        Add a Book
      </Button>
      <DiscardChangesDialog open={asking} onKeepEditing={() => setAsking(false)} onDiscard={() => setAsking(false)} />
      <FormDialog
        title="Add a Book"
        submitLabel="Add Book"
        open={adding}
        onOpenChange={setAdding}
        dirty={title !== ''}
        onSubmit={(event) => {
          event.preventDefault()
          setAdding(false)
        }}
      >
        <Input aria-label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
      </FormDialog>
      <Toaster />
    </div>
  )
}

export const OverDialog: Story = { render: () => <OverADialog /> }

// The same toast over a phone's sheets from the bottom: "Chapters", short,
// and two SecondaryFilters, kept mounted while closed: "Shelf", short, and
// "Every Field", too tall for a toast above it, its buttons at the end of
// what scrolls (e2e/feedback.spec.ts).
function OverASheet() {
  useEffect(() => {
    toast.error('Couldn’t save Harbor Light', { duration: Number.POSITIVE_INFINITY, id: 'failed', description: 'The database is down.' })
  }, [])
  const fields = (count: number) =>
    Array.from({ length: count }, (_, index) => <Input key={index} aria-label={`Field ${index + 1}`} />)
  return (
    <div className="flex flex-wrap gap-2 p-4">
      <Sheet>
        <SheetTrigger render={<Button variant="outline">Chapters</Button>} />
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>Chapters</SheetTitle>
          </SheetHeader>
          <p className="px-4 pb-4">The Harbor, The Light, The Long Walk</p>
        </SheetContent>
      </Sheet>
      <SecondaryFilters label="Shelf" keepMounted active={[]} onClear={() => {}}>
        {fields(2)}
      </SecondaryFilters>
      <SecondaryFilters label="Every Field" keepMounted active={[]} onClear={() => {}}>
        {fields(30)}
      </SecondaryFilters>
      <Toaster />
    </div>
  )
}

export const OverSheet: Story = { render: () => <OverASheet /> }
