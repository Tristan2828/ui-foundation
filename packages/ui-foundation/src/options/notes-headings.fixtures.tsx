import type { Meta, StoryObj } from '@/fixtures/types'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from 'cn'
import { Card, CardContent } from '@/components/ui/card'
import { Markdown } from '@/components/app/markdown'
import { OptionFrame } from './option-frame'

// Options page: which heading of a note takes the section's place in the
// page's outline. Each option shows a record's page with two notes, one
// pasted from a chat that starts at `##` and one typed in the app that
// starts at `#`, beside the outline a screen reader lists, read from the
// page itself. The headings look the same in every option; only their
// elements, and so the outline, change. Option 1 skips a level on
// purpose: that skip is today's default.
const meta: Meta = {
  title: 'Options/579 notes headings',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

const PASTED = `## What the physio said

Two more weeks of the morning routine before changing anything.

### Exercises

- Heel slides, 2 × 10
- Straight-leg raises, 2 × 12

## Questions for next time

Is the clicking on the stairs worth a scan?`

const TYPED = `# Plan

Keep a morning score, one to ten, for two weeks.

## If it gets worse

Call the clinic before the next visit.`

const INDENT = ['pl-0', 'pl-4', 'pl-8', 'pl-12', 'pl-16', 'pl-20']

type Outline = { level: number; text: string }[]

// The page's headings in order, as a screen reader's heading list has
// them, each marked where it skips a level.
function OutlineList({ outline }: { outline: Outline }) {
  return (
    <ol aria-label="Heading outline" className="flex flex-col gap-1">
      {outline.map((entry, index) => {
        const skips = index > 0 && entry.level > outline[index - 1].level + 1
        return (
          <li key={index} className={cn('flex items-baseline gap-2', INDENT[entry.level - 1])}>
            <span className="w-7 shrink-0 font-mono text-xs text-muted-foreground">h{entry.level}</span>
            <span className="type-body text-foreground">{entry.text}</span>
            {skips && (
              <span className="rounded-md bg-warning px-1.5 type-caption text-warning-foreground">
                skips h{entry.level - 1}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function RecordWithOutline({ headingFrom }: { headingFrom: 'hash' | 'text' }) {
  const page = useRef<HTMLDivElement>(null)
  const [outline, setOutline] = useState<Outline>([])
  useLayoutEffect(() => {
    const headings = page.current?.querySelectorAll('h1, h2, h3, h4, h5, h6') ?? []
    setOutline([...headings].map((heading) => ({ level: Number(heading.tagName[1]), text: heading.textContent ?? '' })))
  }, [headingFrom])
  const skipped = outline.some((entry, index) => index > 0 && entry.level > outline[index - 1].level + 1)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_20rem] items-start gap-6">
      <Card>
        <CardContent>
          <div ref={page} className="flex flex-col gap-6">
            <h1 className="type-page-title text-foreground">Knee follow-up</h1>
            <Section title="Visit notes" source="Pasted from a chat: starts at ##">
              <Markdown headingFrom={headingFrom}>{PASTED}</Markdown>
            </Section>
            <Section title="Care plan" source="Typed in the app: starts at #">
              <Markdown headingFrom={headingFrom}>{TYPED}</Markdown>
            </Section>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <p className="type-label text-foreground">What a screen reader lists</p>
          <OutlineList outline={outline} />
          <p className={skipped ? 'type-caption text-warning-text' : 'type-caption text-success-text'}>
            {skipped ? 'A level is skipped: axe reports heading-order.' : 'No level is skipped.'}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function Section({ title, source, children }: { title: string; source: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="type-section-title text-foreground">{title}</h2>
      <p className="type-caption text-muted-foreground">{source}</p>
      {children}
    </section>
  )
}

export const Option1: StoryObj = {
  name: 'Option 1: keep hash',
  render: () => (
    <OptionFrame
      number={1}
      name="Keep today's default"
      what="# always takes the section's place. Pasted notes that start at ## skip a level unless the app remembered headingFrom=&quot;text&quot;; the docs keep telling apps to add it."
      code={'<Markdown>{notes}</Markdown>   // headingFrom="hash", as today'}
    >
      <RecordWithOutline headingFrom="hash" />
    </OptionFrame>
  ),
}

export const Option2: StoryObj = {
  name: 'Option 2: text by default',
  render: () => (
    <OptionFrame
      number={2}
      name="The text's own highest heading, by default"
      recommended
      what="The highest heading in the text takes the section's place, so pasted notes fit the outline with no prop. Text that starts at # is unchanged. headingFrom=&quot;hash&quot; stays for text whose # has a fixed place."
      code={'<Markdown>{notes}</Markdown>   // headingFrom="text" is the new default'}
    >
      <RecordWithOutline headingFrom="text" />
    </OptionFrame>
  ),
}

export const Option3: StoryObj = {
  name: 'Option 3: set once per app',
  render: () => (
    <OptionFrame
      number={3}
      name="Set once for the whole app"
      what="The default stays hash; a provider at the app's root sets headingFrom for every Markdown under it. Nothing changes for an app until it adds the provider, so each app still has to opt in once."
      code={'<MarkdownDefaults headingFrom="text">\n  <App />\n</MarkdownDefaults>'}
    >
      <RecordWithOutline headingFrom="text" />
    </OptionFrame>
  ),
}
