import type { Meta, StoryObj } from '@/fixtures/types'
import { FileTextIcon, LandmarkIcon, PieChartIcon, TagIcon, TrendingUpIcon, WalletIcon } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { MemoryRouter } from 'react-router'
import type { IconComponent } from '@/components/app/icon-component'
import { OverviewPage, type OverviewPart } from '@/components/app/overview-page'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useFitText } from '@/hooks/use-fit-text'
import { OptionItem, OptionOverview, OptionTile } from './option-tile'

// Options for OverviewPage's long tile value (docs/options/overview-long-value.md):
// a money value too wide for a 170px tile beside a 16rem sidebar, at 1280
// and 1456px. 1 is the shipped step-down; 2 a compact figure ("$1.24M")
// the app formats, the full value in a tooltip and to a screen reader; 3
// the full figure where it fits and the compact one only where it
// doesn't. Each is a look to pick, not the feature.
const meta: Meta = {
  title: 'Options/overview-long-value',
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
}

export default meta

type MoneyPart = {
  id: string
  title: string
  icon: IconComponent
  value: string | number
  amount?: number
}

// The finance overview's six parts, as the money-values state has them.
const PARTS: MoneyPart[] = [
  {
    id: 'net-worth',
    title: 'Net Worth',
    icon: LandmarkIcon,
    value: '$408,512.37',
    amount: 408512.37,
  },
  {
    id: 'retirement',
    title: 'Retirement',
    icon: TrendingUpIcon,
    value: '$1,240,330.12',
    amount: 1240330.12,
  },
  { id: 'deals', title: 'Deals', icon: TagIcon, value: 2 },
  {
    id: 'allocation',
    title: 'Allocation',
    icon: PieChartIcon,
    value: 'On target',
  },
  {
    id: 'budget',
    title: 'Budget',
    icon: WalletIcon,
    value: '$2,145.50',
    amount: 2145.5,
  },
  {
    id: 'taxes',
    title: 'Taxes',
    icon: FileTextIcon,
    value: '3 of 6 collected',
  },
]

const compact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumSignificantDigits: 3,
})

// 1. As shipped: the value steps its size down to fit, to 70% at most.
export const Option1StepDown: StoryObj = {
  name: '1. Step the size down (shipped)',
  render: () => (
    <div data-slot="shell-width" className="ml-64 p-6">
      <OverviewPage
        title="Finance"
        parts={PARTS.map(({ id, title, icon, value }): OverviewPart => ({
          id,
          title,
          icon,
          value,
          to: `/${id}`,
        }))}
      />
    </div>
  ),
}

// The tile's value slot, in the numeric type at its full size.
function Value({ children }: { children: React.ReactNode }) {
  return (
    <span data-slot="overview-tile-value" className="w-full truncate type-numeric text-foreground">
      {children}
    </span>
  )
}

// A value that isn't money keeps the shipped step-down ("3 of 6 collected").
function FitValue({ value }: { value: React.ReactNode }) {
  const ref = useFitText<HTMLSpanElement>(value)
  return (
    <span ref={ref} data-slot="overview-tile-value" className="w-full truncate type-numeric text-foreground">
      {value}
    </span>
  )
}

// A compact figure on the tile, the full one in its tooltip (the tile is
// the trigger: hover or focus) and in its name for a screen reader.
function CompactTile({ part, open }: { part: MoneyPart; open?: boolean }) {
  const full = String(part.value)
  return (
    <Tooltip defaultOpen={open}>
      <TooltipTrigger
        render={(props) => (
          <OptionTile {...props} title={part.title} icon={part.icon}>
            <Value>
              <span aria-hidden="true">{compact.format(part.amount!)}</span>
              <span className="sr-only">{full}</span>
            </Value>
          </OptionTile>
        )}
      />
      <TooltipContent className="tabular-nums">{full}</TooltipContent>
    </Tooltip>
  )
}

// 2. Money over $100,000 as a compact figure, always: the app formats it.
export const Option2Compact: StoryObj = {
  name: '2. A compact figure, always',
  render: () => (
    <OptionOverview title="Finance">
      {PARTS.map((part) => (
        <OptionItem key={part.id}>
          {part.amount !== undefined && part.amount >= 100_000 ? (
            <CompactTile part={part} open={part.id === 'retirement'} />
          ) : (
            <OptionTile title={part.title} icon={part.icon}>
              <FitValue value={part.value} />
            </OptionTile>
          )}
        </OptionItem>
      ))}
    </OptionOverview>
  ),
}

// The full figure while it fits its tile; the compact one once it doesn't,
// measured again whenever the tile's width changes.
function FitOrCompactTile({ part, open }: { part: MoneyPart; open?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [short, setShort] = useState(false)
  const [opened, setOpened] = useState(Boolean(open))
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const check = () => {
      const fullWidth = element.querySelector<HTMLElement>('[data-full]')!.scrollWidth
      setShort(fullWidth > element.clientWidth)
    }
    check()
    void document.fonts?.ready.then(check)
    const observer = new ResizeObserver(check)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const full = String(part.value)
  return (
    // The tooltip only says something while the tile shows the compact figure.
    <Tooltip open={short && opened} onOpenChange={setOpened}>
      <TooltipTrigger
        render={(props) => (
          <OptionTile {...props} title={part.title} icon={part.icon}>
            <span ref={ref} data-slot="overview-tile-value" className="relative w-full truncate type-numeric text-foreground">
              {/* The full figure, measured unseen even while the compact one shows. */}
              <span data-full aria-hidden="true" className="invisible absolute whitespace-nowrap">
                {full}
              </span>
              {short ? (
                <>
                  <span aria-hidden="true">{compact.format(part.amount!)}</span>
                  <span className="sr-only">{full}</span>
                </>
              ) : (
                full
              )}
            </span>
          </OptionTile>
        )}
      />
      <TooltipContent className="tabular-nums">{full}</TooltipContent>
    </Tooltip>
  )
}

// 3. The full figure where it fits, compact only where it doesn't.
export const Option3FitOrCompact: StoryObj = {
  name: '3. Full where it fits, compact where it doesn’t',
  render: () => (
    <OptionOverview title="Finance">
      {PARTS.map((part) => (
        <OptionItem key={part.id}>
          {part.amount !== undefined ? (
            <FitOrCompactTile part={part} open={part.id === 'retirement'} />
          ) : (
            <OptionTile title={part.title} icon={part.icon}>
              <FitValue value={part.value} />
            </OptionTile>
          )}
        </OptionItem>
      ))}
    </OptionOverview>
  ),
}
