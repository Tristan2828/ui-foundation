import type { Meta, StoryObj } from '@/fixtures/types'
import { CheckIcon, TagIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from 'cn'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ColourOptionFrame } from './colour-option-frame'

// Options page for MultiPick's picked chip: how a picked chip stands
// apart from an unpicked one. Each option draws a record's Labels (ten
// labels, each with its category glyph, four picked) and a week's days
// (no glyphs, three picked) as MultiPick draws its chips: an outline
// ToggleGroup, a tick on a picked chip. Only the chip's classes change.
// Option 1 is what ships. Every palette; `data-measure`
// marks what docs/options/multipick-edge.md's contrast figures were read
// from. The chips still toggle, to see a change.
const meta: Meta = {
  title: 'Options/multipick-edge',
  parameters: { controls: { disable: true } },
}

export default meta

const LABELS = [
  { name: 'Finance', colour: 'text-category-1' },
  { name: 'Design', colour: 'text-category-2' },
  { name: 'Support', colour: 'text-category-3' },
  { name: 'Facilities', colour: 'text-category-4' },
  { name: 'Legal', colour: 'text-category-5' },
  { name: 'Hiring', colour: 'text-category-6' },
  { name: 'Security', colour: 'text-category-7' },
  { name: 'Archived', colour: 'text-category-8' },
  { name: 'Travel', colour: 'text-category-9' },
  { name: 'Training', colour: 'text-category-10' },
]
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type Option = 1 | 2 | 3 | 4

const CHIP: Record<Option, string> = {
  // As shipped (multi-pick.tsx): the soft line, the foreground when picked.
  1: 'border-border aria-pressed:border-foreground',
  // The theme colour's edge and a wash of it.
  2: 'border-border aria-pressed:border-primary aria-pressed:bg-primary/15 dark:aria-pressed:bg-primary/20',
  // A solid fill in the theme colour, with its own text colour.
  3: 'border-border aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground hover:aria-pressed:bg-primary/90 hover:aria-pressed:text-primary-foreground',
  // No edge until picked: an unpicked chip is a quiet word, a picked one has the foreground edge.
  4: 'border-transparent text-muted-foreground aria-pressed:border-foreground aria-pressed:text-foreground',
}

function Chips({
  option,
  label,
  items,
  initial,
}: {
  option: Option
  label: string
  items: { name: string; colour?: string }[]
  initial: string[]
}) {
  const [value, setValue] = useState(initial)
  return (
    <div className="flex flex-col gap-2">
      <span className="type-label text-foreground">{label}</span>
      <ToggleGroup
        multiple
        variant="outline"
        size="sm"
        spacing={1.5}
        value={value}
        onValueChange={setValue}
        aria-label={label}
        className="w-full max-w-full min-w-0 flex-wrap"
      >
        {items.map((item) => {
          const picked = value.includes(item.name)
          return (
            <ToggleGroupItem
              key={item.name}
              value={item.name}
              className={cn('max-w-full min-w-0', CHIP[option])}
              data-measure={`${picked ? 'Picked' : 'Unpicked'} chip, ${item.name}`}
            >
              {item.colour && (
                <span aria-hidden="true" className="inline-flex shrink-0">
                  <TagIcon className={cn('size-3.5', item.colour)} data-measure={`Glyph on a ${picked ? 'picked' : 'unpicked'} chip, ${item.name}`} />
                </span>
              )}
              <span className="min-w-0 truncate">{item.name}</span>
              <span aria-hidden="true" className="inline-flex size-3.5 shrink-0 items-center justify-center">
                {picked && <CheckIcon className="size-3.5" />}
              </span>
            </ToggleGroupItem>
          )
        })}
      </ToggleGroup>
    </div>
  )
}

function Picker({ option }: { option: Option }) {
  return (
    <Card>
      <CardHeader>
        <h2 className="type-section-title text-foreground">Q4 supplier review</h2>
        <p className="type-caption text-muted-foreground">A record's labels and its meeting days, edited in place</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <Chips option={option} label="Labels" items={LABELS} initial={['Finance', 'Support', 'Legal', 'Travel']} />
        <Chips option={option} label="Meets on" items={DAYS.map((name) => ({ name }))} initial={['Mon', 'Wed', 'Fri']} />
      </CardContent>
    </Card>
  )
}

export const Option1: StoryObj = {
  name: 'Option 1: a foreground edge (as it ships)',
  render: () => (
    <ColourOptionFrame
      number={1}
      name="A foreground edge (as it ships)"
      changes="An unpicked chip has the soft line (--border); a picked one the foreground colour, the muted fill and a tick."
    >
      <Picker option={1} />
    </ColourOptionFrame>
  ),
}

export const Option2: StoryObj = {
  name: 'Option 2: a theme-colour edge and wash',
  render: () => (
    <ColourOptionFrame
      number={2}
      name="A theme-colour edge and wash"
      changes="A picked chip has the primary edge and a 15% (20% in dark) wash of it behind its words and tick; unpicked as shipped."
    >
      <Picker option={2} />
    </ColourOptionFrame>
  ),
}

export const Option3: StoryObj = {
  name: 'Option 3: a solid theme-colour fill',
  render: () => (
    <ColourOptionFrame
      number={3}
      name="A solid theme-colour fill"
      changes="A picked chip is filled with the primary and its words and tick in the primary's own text colour; the category glyph keeps its colour."
    >
      <Picker option={3} />
    </ColourOptionFrame>
  ),
}

export const Option4: StoryObj = {
  name: 'Option 4: an edge only when picked',
  render: () => (
    <ColourOptionFrame
      number={4}
      name="An edge only when picked"
      changes="An unpicked chip has no edge and muted words; a picked one the foreground edge, foreground words, the muted fill and a tick."
    >
      <Picker option={4} />
    </ColourOptionFrame>
  ),
}
