import type { Meta, StoryObj } from '@/fixtures/types'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ChangeHistory, type ChangeHistoryKey, type ChangeHistoryItem } from './change-history'

// A made-up record's history, newest first, "today" pinned so the dates
// hold still: each action's words, a change by a chat and by a chat that's
// gone, a removed account ("Someone"), a long value folded behind Show and
// more than five changes folded behind Show All. Phone is under 24rem,
// where the date moves above its entry; Empty and Few have no Show All.
// Axe measures each in both themes (e2e/fixtures-visual.spec.ts); the
// toggles are e2e/change-history.spec.ts's.
const meta: Meta = {
  title: 'app/ChangeHistory',
  parameters: { controls: { disable: true } },
}

export default meta

const NOW = new Date(2026, 11, 7, 18, 0)

const STATUS: Record<string, string> = { playing: 'Playing', backlog: 'Backlog', finished: 'Finished' }

const KEYS: Record<string, ChangeHistoryKey> = {
  name: { label: 'Name', format: String },
  status: { label: 'Status', format: (value) => STATUS[String(value)] ?? String(value) },
  tags: { label: 'Tags', format: (value) => (value as string[]).join(', ') },
  notes: { label: 'Notes', format: String, long: true },
}

const describe = (key: string) => KEYS[key] ?? null

const at = (month: number, day: number, hour = 14) => new Date(2026, month - 1, day, hour, 3).toISOString()

const CHANGES: ChangeHistoryItem[] = [
  {
    id: '9',
    at: at(12, 7),
    action: 'update',
    byName: 'Example Person',
    viaChat: false,
    chatName: null,
    before: { status: 'backlog' },
    after: { status: 'playing' },
  },
  {
    id: '8',
    at: at(12, 5),
    action: 'update',
    byName: 'Example Person',
    viaChat: true,
    chatName: 'Claude',
    before: { notes: 'Try it with four.', tags: ['co-op'] },
    after: { notes: 'Try it with four.\nBring snacks; the first boss takes an evening.', tags: ['co-op', 'survival'] },
  },
  {
    id: '7',
    at: at(12, 2),
    action: 'update',
    byName: null,
    viaChat: false,
    chatName: null,
    before: { name: 'Harbour Lights' },
    after: { name: 'Harbor Light' },
  },
  {
    id: '6',
    at: at(11, 28),
    action: 'update',
    byName: 'Example Person',
    viaChat: true,
    chatName: null,
    before: { tags: [] },
    after: { tags: ['co-op'] },
  },
  {
    id: '5',
    at: at(11, 20),
    action: 'restore',
    byName: 'Another Person',
    viaChat: false,
    chatName: null,
    before: { name: 'Harbour Lights' },
    after: { name: 'Harbour Lights' },
  },
  {
    id: '4',
    at: at(11, 19),
    action: 'delete',
    byName: 'Another Person',
    viaChat: false,
    chatName: null,
    before: { name: 'Harbour Lights' },
    after: { name: 'Harbour Lights' },
  },
  {
    // A change to a key the app leaves out: no entry.
    id: '3',
    at: at(11, 2),
    action: 'update',
    byName: 'Another Person',
    viaChat: false,
    chatName: null,
    before: { updatedBy: 1 },
    after: { updatedBy: 2 },
  },
  {
    id: '1',
    at: new Date(2025, 10, 28, 9, 30).toISOString(),
    action: 'create',
    byName: 'Another Person',
    viaChat: false,
    chatName: null,
    before: null,
    after: { name: 'Harbour Lights', status: 'backlog' },
  },
]

export const Default: StoryObj = {
  render: () => (
    <Card className="max-w-2xl">
      <CardHeader>History</CardHeader>
      <CardContent>
        <ChangeHistory changes={CHANGES} noun="the game" describe={describe} now={NOW} />
      </CardContent>
    </Card>
  ),
}

export const Phone: StoryObj = {
  render: () => (
    <Card className="w-[20rem]">
      <CardHeader>History</CardHeader>
      <CardContent>
        <ChangeHistory changes={CHANGES} noun="the game" describe={describe} now={NOW} />
      </CardContent>
    </Card>
  ),
}

export const FewAndEmpty: StoryObj = {
  render: () => (
    <div className="flex max-w-2xl flex-col gap-6">
      <ChangeHistory
        changes={CHANGES.slice(0, 2)}
        noun="the game"
        describe={describe}
        now={NOW}
        footnote="Showing the newest 2."
      />
      <ChangeHistory changes={[]} noun="the game" describe={describe} label="An empty history" />
    </div>
  ),
}
