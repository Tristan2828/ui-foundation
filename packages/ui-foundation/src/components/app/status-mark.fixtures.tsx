import type { Meta, StoryObj } from '@/fixtures/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { STATUS_KINDS, STATUS_KIND_LABELS } from '@/lib/status-kinds'
import { StatusIcon, StatusLegend, StatusMark } from './status-mark'

// Every status kind (record standard 5B) on the page, on a card and
// in a table's rows, with a status's own word ("As Needed", "On Hold")
// beside the kind's: axe measures each word and the glyph check each icon
// against what's behind it, in both themes and every palette
// (e2e/fixtures-visual.spec.ts).

const meta: Meta = {
  title: 'app/StatusMark',
  parameters: { controls: { disable: true } },
}

export default meta

const ROWS = [
  { name: 'Repaint the fence', kind: 'active', word: 'Active' },
  { name: 'Water the hedge', kind: 'active', word: 'As Needed' },
  { name: 'Fix the gate latch', kind: 'next', word: 'Up Next' },
  { name: 'Paint the porch', kind: 'planned', word: 'Queued' },
  { name: 'Oil the deck', kind: 'again', word: 'Redo' },
  { name: 'Plant the bulbs', kind: 'paused', word: 'On Hold' },
  { name: 'Clear the gutters', kind: 'done', word: 'Done' },
  { name: 'Build a shed', kind: 'ended', word: 'Dropped' },
  { name: 'Renew the permit', kind: 'attention', word: 'Overdue' },
] as const

export const AllKinds: StoryObj = {
  name: 'All kinds',
  render: () => (
    <div className="flex max-w-2xl flex-col gap-6">
      <ul aria-label="On the page" className="flex flex-wrap gap-x-5 gap-y-2">
        {STATUS_KINDS.map((kind) => (
          <li key={kind}>
            <StatusMark kind={kind} />
          </li>
        ))}
      </ul>
      <Card>
        <CardHeader>
          <CardTitle>On a card</CardTitle>
        </CardHeader>
        <CardContent>
          <ul aria-label="On a card" className="flex flex-wrap gap-x-5 gap-y-2">
            {STATUS_KINDS.map((kind) => (
              <li key={kind}>
                <StatusMark kind={kind}>{STATUS_KIND_LABELS[kind]}</StatusMark>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROWS.map((row) => (
            <TableRow key={row.name}>
              <TableCell>{row.name}</TableCell>
              <TableCell>
                <StatusMark kind={row.kind}>{row.word}</StatusMark>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  ),
}

// The icon alone (StatusIcon): decorative beside a group heading's own
// words and in a menu's items, and named where it stands alone. The glyph
// check measures each icon on the page and on a card.
export const IconAlone: StoryObj = {
  name: 'Icon alone',
  render: () => (
    <div className="flex max-w-2xl flex-col gap-6">
      <ul aria-label="Group headings" className="flex flex-col gap-2">
        {STATUS_KINDS.map((kind) => (
          <li key={kind} className="flex items-center gap-2 type-label">
            <StatusIcon kind={kind} />
            {STATUS_KIND_LABELS[kind]}
          </li>
        ))}
      </ul>
      <Card>
        <CardHeader>
          <CardTitle>Named icons on a card</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-3">
          {STATUS_KINDS.map((kind) => (
            <StatusIcon key={kind} kind={kind} label={STATUS_KIND_LABELS[kind]} />
          ))}
        </CardContent>
      </Card>
    </div>
  ),
}

const WEEK = [
  { name: 'Repaint the fence', days: ['active', 'active', 'paused', 'active', 'done'] },
  { name: 'Oil the deck', days: ['done', 'again', 'again', 'next', 'active'] },
  { name: 'Build a shed', days: ['planned', 'active', 'ended', 'ended', 'ended'] },
  { name: 'Renew the permit', days: ['planned', 'attention', 'attention', 'active', 'done'] },
] as const
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

// A dense overview: each day's status as its icon alone (`iconOnly`), the
// word in a tooltip on hover and focus and to a screen reader, with a
// legend of the kinds shown, on the page and on a card.
export const IconOnlyWithLegend: StoryObj = {
  name: 'Icon only with legend',
  render: () => (
    <div className="flex max-w-2xl flex-col gap-6">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Task</TableHead>
            {DAYS.map((day) => (
              <TableHead key={day}>{day}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {WEEK.map((row) => (
            <TableRow key={row.name}>
              <TableCell>{row.name}</TableCell>
              {row.days.map((kind, index) => (
                <TableCell key={DAYS[index]}>
                  <StatusMark kind={kind} iconOnly />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <StatusLegend />
      <Card>
        <CardHeader>
          <CardTitle>The key on a card</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex gap-3">
            {STATUS_KINDS.map((kind) => (
              <StatusMark key={kind} kind={kind} iconOnly />
            ))}
          </div>
          <StatusLegend aria-label="Status key on a card" labels={{ ended: 'Dropped', attention: 'Overdue' }} />
        </CardContent>
      </Card>
    </div>
  ),
}
