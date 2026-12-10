import type { Meta, StoryObj } from '@/fixtures/types'
import { Board, type BoardColumn } from '@/components/app/board'
import { StageCircle, type StageCircleStage, type StageCircleTone } from '@/components/app/stage-circle'
import { Spinner } from '@/components/ui/spinner'

// Options for the mark Board draws on a card while its move saves:
// docs/options/board-saving.md. Each option is the same board of projects
// with one card, "Fix the gate latch", just dropped in Active and saving.
// The board only marks a card saving after a real move, so here the card's
// content carries the option's mark (`data-option-saving`) and the
// wrapper styles the card around it, the way Board would draw it: the
// pick is built later.

type Stage = 'idea' | 'planned' | 'active' | 'finished'
type Project = { id: number; name: string; stage: Stage; note: string }

const PROJECTS: Project[] = [
  { id: 1, name: 'Repaint the fence', stage: 'idea', note: 'Two coats' },
  { id: 2, name: 'Plant a herb bed', stage: 'idea', note: 'Spring' },
  { id: 4, name: 'Build a bookshelf', stage: 'active', note: '3 of 5 steps' },
  { id: 3, name: 'Fix the gate latch', stage: 'active', note: 'Parts ordered' },
  { id: 5, name: 'Learn to bake bread', stage: 'active', note: 'Sourdough next' },
  { id: 6, name: 'Clear the garage', stage: 'finished', note: 'Done in a weekend' },
]
const SAVING_ID = 3

const STAGES: Record<Stage, { label: string; circle: StageCircleStage; tone?: StageCircleTone }> = {
  idea: { label: 'Idea', circle: 0 },
  planned: { label: 'Planned', circle: 1 },
  active: { label: 'Active', circle: 2, tone: 'info' },
  finished: { label: 'Finished', circle: 'complete', tone: 'success' },
}

const COLUMNS: BoardColumn<Stage>[] = (Object.keys(STAGES) as Stage[]).map((value) => ({
  value,
  name: STAGES[value].label,
  label: (
    <span className="inline-flex items-center gap-1.5">
      <StageCircle stage={STAGES[value].circle} tone={STAGES[value].tone} />
      {STAGES[value].label}
    </span>
  ),
  empty: `No ${STAGES[value].label.toLowerCase()} projects`,
}))

type Look = 'line' | 'dimmed' | 'dimmed-spinner'

// The card around a saving card's content.
const CARD_CLASS: Record<Look, string> = {
  line: '',
  dimmed: '[&_[data-slot=board-card]:has([data-option-saving])]:opacity-60',
  'dimmed-spinner': '[&_[data-slot=board-card]:has([data-option-saving])]:opacity-60',
}

function Card({ project, look }: { project: Project; look: Look }) {
  const saving = project.id === SAVING_ID
  return (
    <>
      <span className="flex items-center gap-1.5" data-option-saving={saving || undefined}>
        {saving && look === 'dimmed-spinner' && <Spinner aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
        <a href={`#project-${project.id}`} className="font-medium underline-offset-4 hover:underline">
          {project.name}
        </a>
      </span>
      <span className="type-caption text-muted-foreground">{project.note}</span>
      {saving && look === 'line' && (
        <span className="inline-flex items-center gap-1.5 type-caption text-muted-foreground">
          <Spinner aria-hidden="true" className="size-3.5" />
          Saving…
        </span>
      )}
    </>
  )
}

function SavingBoard({ look }: { look: Look }) {
  return (
    <div className={CARD_CLASS[look]}>
      <Board
        aria-label="Projects by stage"
        columns={COLUMNS}
        items={PROJECTS}
        getId={(project) => project.id}
        getColumn={(project) => project.stage}
        getName={(project) => project.name}
        renderCard={(project) => <Card project={project} look={look} />}
        onMove={() => new Promise(() => {})}
      />
    </div>
  )
}

const meta: Meta = {
  title: 'Options/board-saving',
  parameters: { controls: { disable: true } },
}

export default meta

export const Option1SavingLine: StoryObj = { name: '1. "Saving…" at the card\'s foot', render: () => <SavingBoard look="line" /> }

export const Option2Dimmed: StoryObj = { name: '2. The card dimmed', render: () => <SavingBoard look="dimmed" /> }

export const Option3DimmedSpinner: StoryObj = { name: '3. Dimmed, a spinner before the title', render: () => <SavingBoard look="dimmed-spinner" /> }
