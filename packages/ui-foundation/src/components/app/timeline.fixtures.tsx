import type { Meta, StoryObj } from '@/fixtures/types'
import { PencilIcon } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import type { AppError } from '@/api/contracts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ChoiceButtons } from './choice-buttons'
import { Timeline, type TimelineItem } from './timeline'

// A record's history: made-up entries, newest first, a long one among
// them, and an edit control at each entry's end. Default is the first
// five and Show all; In a narrow card is under 24rem, where the date moves
// above its entry; Few entries has no Show all. Axe and the glyph check
// measure them in both themes (e2e/fixtures-visual.spec.ts), and
// e2e/fixtures-visual.spec.ts measures the narrow layout.
const meta: Meta = {
  title: 'app/Timeline',
  parameters: { controls: { disable: true } },
}

export default meta

const LONG =
  'Raised at the visit. They want two more weeks of morning notes before changing anything, and asked whether sleep position has changed since the last appointment. Bring the notes to the next one.'

const ITEMS: TimelineItem[] = [
  { id: 'a', date: 'Nov 2', dateTime: '2026-11-02', kind: 'Visit', body: LONG },
  { id: 'b', date: 'Oct 11', dateTime: '2026-10-11', kind: 'Note', body: 'Referral sent; no appointment yet.' },
  { id: 'c', date: 'Oct 3', dateTime: '2026-10-03', kind: 'Call', body: 'Office confirmed the plan.' },
  { id: 'd', date: 'Sep 20', dateTime: '2026-09-20', kind: 'Note', body: 'Started tracking mornings on a scale of one to ten.' },
  { id: 'e', date: 'Aug 30', dateTime: '2026-08-30', body: 'Intake booked.' },
  { id: 'f', date: 'Aug 3', dateTime: '2026-08-03', kind: 'Call', body: 'First call.' },
  { id: 'g', date: 'Jul 14, 2025', dateTime: '2025-07-14', kind: 'Note', body: 'Earlier history, from the year before.' },
]

const withEdit = (items: TimelineItem[]) =>
  items.map((item) => ({
    ...item,
    edit: (
      <Button variant="ghost" size="icon-sm" aria-label={`Edit the ${item.date} entry`}>
        <PencilIcon aria-hidden="true" />
      </Button>
    ),
  }))

export const Default: StoryObj = {
  render: () => (
    <Card className="max-w-2xl">
      <CardHeader>Changes</CardHeader>
      <CardContent>
        <Timeline label="Changes" items={withEdit(ITEMS)} />
      </CardContent>
    </Card>
  ),
}

export const InANarrowCard: StoryObj = {
  render: () => (
    <Card className="w-[20rem]">
      <CardHeader>Changes</CardHeader>
      <CardContent>
        <Timeline label="Changes" items={ITEMS} initial={3} />
      </CardContent>
    </Card>
  ),
}

export const FewEntries: StoryObj = {
  render: () => (
    <div className="flex max-w-2xl flex-col gap-6">
      <Timeline label="Updates" items={ITEMS.slice(0, 2)} />
      <Timeline label="Empty updates" items={[]} />
    </div>
  ),
}

// Its loading and error states: three skeleton rows in its own grid, at a
// card's width and a narrow one, then ErrorState with Try Again. Load
// swaps the skeleton for the entries, for e2e/timeline.spec.ts to check
// that nothing moves.
const FAILED: AppError = { kind: 'network', message: "Couldn't reach the server." }

function StatesStory() {
  const [loaded, setLoaded] = useState(false)
  const [retries, setRetries] = useState(0)
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Button variant="outline" size="sm" className="self-start" onClick={() => setLoaded(true)}>
        Load
      </Button>
      <Card data-testid="timeline-loading">
        <CardHeader>Changes</CardHeader>
        <CardContent>
          <Timeline label="Changes" items={loaded ? ITEMS : []} isLoading={!loaded} />
        </CardContent>
      </Card>
      <Card data-testid="timeline-loading-narrow" className="w-[20rem]">
        <CardHeader>Changes</CardHeader>
        <CardContent>
          <Timeline label="Narrow changes" items={loaded ? ITEMS : []} isLoading={!loaded} initial={3} />
        </CardContent>
      </Card>
      <Card data-testid="timeline-error">
        <CardHeader>Updates</CardHeader>
        <CardContent>
          <Timeline label="Updates" items={[]} error={FAILED} onRetry={() => setRetries((count) => count + 1)} />
          <p className="type-caption text-muted-foreground" data-testid="timeline-retries">
            Retries: {retries}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

export const States: StoryObj = { render: () => <StatesStory /> }

// Added to and edited in place (`editor` on each entry, `add`): Edit
// turns an entry into its form where it stands, Add opens a new one at
// the top with the date given (today, by default). The app keeps the
// entries; Timeline keeps which one is open. Saved shows what was saved,
// for e2e/timeline.spec.ts.
type Kind = 'Visit' | 'Call' | 'Note'
type Visit = { id: string; date: string; dateTime: string; kind: Kind; text: string }

const VISITS: Visit[] = [
  { id: 'a', date: 'Nov 2', dateTime: '2026-11-02', kind: 'Visit', text: 'Two more weeks of morning notes before changing anything.' },
  { id: 'b', date: 'Oct 11', dateTime: '2026-10-11', kind: 'Note', text: 'Referral sent; no appointment yet.' },
  { id: 'c', date: 'Oct 3', dateTime: '2026-10-03', kind: 'Call', text: 'Office confirmed the plan.' },
]

const KINDS = [
  { value: 'Visit', label: 'Visit' },
  { value: 'Call', label: 'Call' },
  { value: 'Note', label: 'Note' },
] as const

function VisitForm({ visit, onSave, done }: { visit?: Visit; onSave: (kind: Kind, text: string) => void; done: () => void }) {
  const id = useId()
  const [kind, setKind] = useState<Kind | null>(visit?.kind ?? 'Visit')
  const [text, setText] = useState(visit?.text ?? '')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSave(kind ?? 'Visit', text)
    done()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-md border border-border bg-card p-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-text`}>Note</Label>
        <Textarea id={`${id}-text`} value={text} onChange={(event) => setText(event.target.value)} rows={2} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label id={`${id}-kind`}>Kind</Label>
        <ChoiceButtons aria-labelledby={`${id}-kind`} options={KINDS} value={kind} onValueChange={setKind} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          Save
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={done}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function EditedInPlaceStory() {
  const [visits, setVisits] = useState(VISITS)
  const [saved, setSaved] = useState('')
  const items: TimelineItem[] = visits.map((visit) => ({
    id: visit.id,
    date: visit.date,
    dateTime: visit.dateTime,
    kind: visit.kind,
    body: visit.text,
    editor: (done) => (
      <VisitForm
        visit={visit}
        done={done}
        onSave={(kind, text) => {
          setVisits((current) => current.map((each) => (each.id === visit.id ? { ...each, kind, text } : each)))
          setSaved(`${visit.date}: ${text}`)
        }}
      />
    ),
  }))
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <Card>
        <CardHeader>Visit history</CardHeader>
        <CardContent>
          <Timeline
            label="Visits"
            items={items}
            add={{
              label: 'Add a Visit',
              date: 'Dec 10',
              dateTime: '2026-12-10',
              editor: (done) => (
                <VisitForm
                  done={done}
                  onSave={(kind, text) => {
                    setVisits((current) => [{ id: `new-${current.length}`, date: 'Dec 10', dateTime: '2026-12-10', kind, text }, ...current])
                    setSaved(`Dec 10: ${text}`)
                  }}
                />
              ),
            }}
          />
        </CardContent>
      </Card>
      <p className="type-caption text-muted-foreground" data-testid="timeline-saved">
        Saved: {saved || 'nothing yet'}
      </p>
    </div>
  )
}

export const EditedInPlace: StoryObj = { render: () => <EditedInPlaceStory /> }
