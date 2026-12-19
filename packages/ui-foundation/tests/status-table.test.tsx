// StatusIcon, StatusMark's icon-only look, StatusLegend and
// defineStatuses as rendered markup and plain values. The tooltip on focus
// and the colours in a browser are e2e/status-mark.spec.ts and the
// fixtures' axe and glyph checks.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ChoiceButtons } from '../src/components/app/choice-buttons'
import { defineStatuses } from '../src/components/app/define-statuses'
import { factValue } from '../src/components/app/entity-view-facts'
import { MultiChoice } from '../src/components/app/multi-choice'
import { OptionSelect } from '../src/components/app/option-select'
import { StatusIcon, StatusLegend, StatusMark } from '../src/components/app/status-mark'
import { STATUS_KINDS } from '../src/lib/status-kinds'

describe('StatusIcon', () => {
  it("is the kind's icon in its colour, decorative without a label", () => {
    const html = renderToStaticMarkup(<StatusIcon kind="ended" />)
    expect(html).toContain('lucide-circle-slash-2')
    expect(html).toContain('text-status-ended-text')
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain('role="img"')
  })

  it('is an image with its name when given a label', () => {
    const html = renderToStaticMarkup(<StatusIcon kind="paused" label="On Hold" />)
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="On Hold"')
    expect(html).not.toContain('aria-hidden')
  })
})

describe('StatusMark iconOnly', () => {
  it('draws the icon with the word for a screen reader only, and takes focus', () => {
    const html = renderToStaticMarkup(
      <StatusMark kind="attention" iconOnly>
        Overdue
      </StatusMark>,
    )
    expect(html).toContain('data-icon-only')
    expect(html).toContain('tabindex="0"')
    expect(html).toContain('<span class="sr-only">Overdue</span>')
    expect(html).not.toContain('truncate')
  })

  it("reads as the kind's word without its own", () => {
    expect(renderToStaticMarkup(<StatusMark kind="done" iconOnly />)).toContain('<span class="sr-only">Done</span>')
  })
})

describe('StatusLegend', () => {
  it('lists every kind by default, in the legend order, named for a screen reader', () => {
    const html = renderToStaticMarkup(<StatusLegend />)
    expect(html).toContain('aria-label="Status key"')
    expect(html.match(/data-slot="status-mark"/g)).toHaveLength(STATUS_KINDS.length)
    expect([...html.matchAll(/data-kind="(\w+)"/g)].map((match) => match[1])).toEqual([
      'active',
      'next',
      'planned',
      'again',
      'paused',
      'done',
      'ended',
      'attention',
    ])
  })

  it("lists the kinds given, with a screen's own words", () => {
    const html = renderToStaticMarkup(<StatusLegend kinds={['done', 'ended']} labels={{ ended: 'Dropped' }} />)
    expect(html.match(/data-slot="status-mark"/g)).toHaveLength(2)
    expect(html).toContain('>Dropped</span>')
    expect(html).toContain('>Done</span>')
  })
})

describe('defineStatuses', () => {
  const STATUSES = defineStatuses({
    draft: { kind: 'planned', label: 'Draft' },
    doing: { kind: 'active', label: 'In Progress' },
    stuck: { kind: 'attention', label: 'Blocked' },
    dropped: { kind: 'ended', label: 'Dropped' },
  })

  it("gives a value's kind and word", () => {
    expect(STATUSES.kindOf('stuck')).toBe('attention')
    expect(STATUSES.labelOf('doing')).toBe('In Progress')
  })

  it("draws a value's mark, and nothing for an unset value", () => {
    const html = renderToStaticMarkup(STATUSES.mark('dropped'))
    expect(html).toContain('data-kind="ended"')
    expect(html).toContain('>Dropped</span>')
    expect(STATUSES.mark(null)).toBeNull()
    expect(STATUSES.mark(undefined)).toBeNull()
    expect(renderToStaticMarkup(STATUSES.mark('draft', { iconOnly: true }))).toContain('<span class="sr-only">Draft</span>')
  })

  it("gives the rail's status fact", () => {
    expect(STATUSES.fact('draft')).toEqual({ kind: 'status', status: 'planned', word: 'Draft' })
  })

  it("gives the pickers' options in the table's order, each with its kind", () => {
    expect(STATUSES.options).toEqual([
      { value: 'draft', label: 'Draft', kind: 'planned' },
      { value: 'doing', label: 'In Progress', kind: 'active' },
      { value: 'stuck', label: 'Blocked', kind: 'attention' },
      { value: 'dropped', label: 'Dropped', kind: 'ended' },
    ])
  })

  it('gives the kinds it uses once each, in the legend order', () => {
    expect(STATUSES.kinds).toEqual(['active', 'planned', 'ended', 'attention'])
  })

  it("draws a queue's picked and done-before values by next and again, on every surface", () => {
    const QUEUE = defineStatuses({
      redo: { kind: 'again', label: 'Redo' },
      queued: { kind: 'planned', label: 'Queued' },
      picked: { kind: 'next', label: 'Picked' },
    })
    expect(QUEUE.kinds).toEqual(['next', 'planned', 'again'])
    for (const value of ['picked', 'redo'] as const) {
      const kind = QUEUE.kindOf(value)
      const props = { 'aria-label': 'Queue', options: QUEUE.options, onValueChange: () => {} }
      const drawn = [
        QUEUE.mark(value),
        <StatusIcon key="icon" kind={kind} />,
        <OptionSelect key="select" {...props} value={value} />,
        <ChoiceButtons key="buttons" {...props} value={value} />,
        <MultiChoice key="multi" {...props} value={[value]} />,
        factValue(QUEUE.fact(value)),
      ]
      for (const node of drawn) {
        const html = renderToStaticMarkup(node)
        expect(html).toContain(`data-kind="${kind}"`)
        expect(html).toContain(`text-status-${kind}-text`)
      }
    }
  })
})
