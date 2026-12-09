import { cn } from 'cn'
import type { PadButton } from '@/hooks/use-controls'

// A game controller's button as a small mark, the size of a Kbd, drawn in
// currentColor so it sits inside any button or line of text. A face button
// is a round cap with its letter; a shoulder, trigger, View, Menu or stick
// click a rounded one; a D-pad direction a small cross with that arm lit;
// a stick direction a ring with the stick's letter and an arrowhead. Each
// says what it is in words (`aria-label`). Buttons are named by place
// (`south`), the letters by `letters`: Xbox's (A at the bottom) or
// Nintendo's (B at the bottom). docs/foundation/controls.md.

export type PadLetters = 'xbox' | 'nintendo'

type Cap = { text: string; label: string; round?: boolean }

const CAPS: Record<PadLetters, Record<string, Cap>> = {
  xbox: {
    south: { text: 'A', label: 'A button', round: true },
    east: { text: 'B', label: 'B button', round: true },
    west: { text: 'X', label: 'X button', round: true },
    north: { text: 'Y', label: 'Y button', round: true },
    l1: { text: 'LB', label: 'Left bumper' },
    r1: { text: 'RB', label: 'Right bumper' },
    l2: { text: 'LT', label: 'Left trigger' },
    r2: { text: 'RT', label: 'Right trigger' },
    select: { text: 'View', label: 'View button' },
    start: { text: 'Menu', label: 'Menu button' },
    l3: { text: 'LS', label: 'Left stick click' },
    r3: { text: 'RS', label: 'Right stick click' },
  },
  nintendo: {
    south: { text: 'B', label: 'B button', round: true },
    east: { text: 'A', label: 'A button', round: true },
    west: { text: 'Y', label: 'Y button', round: true },
    north: { text: 'X', label: 'X button', round: true },
    l1: { text: 'L', label: 'L button' },
    r1: { text: 'R', label: 'R button' },
    l2: { text: 'ZL', label: 'ZL button' },
    r2: { text: 'ZR', label: 'ZR button' },
    select: { text: '−', label: 'Minus button' },
    start: { text: '+', label: 'Plus button' },
    l3: { text: 'LS', label: 'Left stick click' },
    r3: { text: 'RS', label: 'Right stick click' },
  },
}

type Direction = 'up' | 'down' | 'left' | 'right'
const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right']

const STICK_BUTTONS: Record<'ls' | 'rs', Record<Direction, PadButton>> = {
  ls: { up: 'lsUp', down: 'lsDown', left: 'lsLeft', right: 'lsRight' },
  rs: { up: 'rsUp', down: 'rsDown', left: 'rsLeft', right: 'rsRight' },
}

type Part = { kind: 'cap'; button: PadButton } | { kind: 'dpad'; arms: Direction[] } | { kind: 'stick'; stick: 'ls' | 'rs'; arms: Direction[] }

function directionOf(button: PadButton): { group: 'dpad' | 'ls' | 'rs'; direction: Direction } | null {
  if ((DIRECTIONS as readonly string[]).includes(button)) return { group: 'dpad', direction: button as Direction }
  for (const stick of ['ls', 'rs'] as const) {
    for (const direction of DIRECTIONS) if (STICK_BUTTONS[stick][direction] === button) return { group: stick, direction }
  }
  return null
}

// The buttons as glyphs: every D-pad direction one cross, each stick's one
// ring, where the first of them stood; the rest one each.
function partsOf(buttons: readonly PadButton[]): Part[] {
  const parts: Part[] = []
  const groups = new Map<'dpad' | 'ls' | 'rs', Part & { arms: Direction[] }>()
  for (const button of buttons) {
    const found = directionOf(button)
    if (!found) {
      parts.push({ kind: 'cap', button })
      continue
    }
    let part = groups.get(found.group)
    if (!part) {
      part = found.group === 'dpad' ? { kind: 'dpad', arms: [] } : { kind: 'stick', stick: found.group, arms: [] }
      groups.set(found.group, part)
      parts.push(part)
    }
    if (!part.arms.includes(found.direction)) part.arms.push(found.direction)
  }
  return parts
}

function joinWords(words: readonly string[]): string {
  return words.length <= 1 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`
}

const ARMS: Record<Direction, { x: number; y: number }> = {
  up: { x: 7, y: 1 },
  down: { x: 7, y: 13 },
  left: { x: 1, y: 7 },
  right: { x: 13, y: 7 },
}

const ARROWS: Record<Direction, string> = {
  up: '10,0.5 7.5,3.5 12.5,3.5',
  down: '10,19.5 7.5,16.5 12.5,16.5',
  left: '0.5,10 3.5,7.5 3.5,12.5',
  right: '19.5,10 16.5,7.5 16.5,12.5',
}

const GLYPH = 'inline-flex h-5 min-w-5 shrink-0 items-center justify-center text-xs leading-none font-semibold select-none'

function Cross({ arms, className }: { arms: readonly Direction[]; className?: string }) {
  return (
    <svg
      role="img"
      aria-label={`D-pad ${joinWords(arms)}`}
      data-slot="pad-glyph"
      viewBox="0 0 20 20"
      className={cn('size-5 shrink-0', className)}
    >
      <rect x="7" y="7" width="6" height="6" fill="currentColor" fillOpacity={0.35} />
      {DIRECTIONS.map((direction) => (
        <rect
          key={direction}
          {...ARMS[direction]}
          width="6"
          height="6"
          rx="1"
          fill="currentColor"
          fillOpacity={arms.includes(direction) ? 1 : 0.35}
        />
      ))}
    </svg>
  )
}

function Ring({ stick, arms, className }: { stick: 'ls' | 'rs'; arms: readonly Direction[]; className?: string }) {
  const name = stick === 'ls' ? 'Left stick' : 'Right stick'
  return (
    <svg role="img" aria-label={`${name} ${joinWords(arms)}`} data-slot="pad-glyph" viewBox="0 0 20 20" className={cn('size-5 shrink-0', className)}>
      <circle cx="10" cy="10" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text x="10" y="10" textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="600" fill="currentColor">
        {stick === 'ls' ? 'L' : 'R'}
      </text>
      {arms.map((direction) => (
        <polygon key={direction} points={ARROWS[direction]} fill="currentColor" />
      ))}
    </svg>
  )
}

function CapGlyph({ cap, className }: { cap: Cap; className?: string }) {
  return (
    <span
      role="img"
      aria-label={cap.label}
      data-slot="pad-glyph"
      className={cn(GLYPH, 'border-[1.5px] border-current', cap.round ? 'size-5 rounded-full' : 'rounded-md px-1', className)}
    >
      <span aria-hidden>{cap.text}</span>
    </span>
  )
}

function PartGlyph({ part, letters, className }: { part: Part; letters: PadLetters; className?: string }) {
  if (part.kind === 'dpad') return <Cross arms={part.arms} className={className} />
  if (part.kind === 'stick') return <Ring stick={part.stick} arms={part.arms} className={className} />
  const cap = CAPS[letters][part.button]
  return cap ? <CapGlyph cap={cap} className={className} /> : null
}

export type PadGlyphProps = {
  button: PadButton
  /** Whose letters: Xbox's (default) or Nintendo's. */
  letters?: PadLetters
  className?: string
}

/** One pad button as a glyph, in currentColor, the size of a Kbd. */
export function PadGlyph({ button, letters = 'xbox', className }: PadGlyphProps) {
  return <PartGlyph part={partsOf([button])[0]} letters={letters} className={className} />
}

export type PadGlyphsProps = {
  buttons: readonly PadButton[]
  letters?: PadLetters
  className?: string
}

/**
 * A row of glyphs. The D-pad's directions draw as one cross with those
 * arms lit, and each stick's as one ring, so "previous / next" is two
 * glyphs, not four.
 */
export function PadGlyphs({ buttons, letters = 'xbox', className }: PadGlyphsProps) {
  const parts = partsOf(buttons)
  if (parts.length === 0) return null
  return (
    <span data-slot="pad-glyphs" className={cn('inline-flex items-center gap-1', className)}>
      {parts.map((part, index) => (
        <PartGlyph key={index} part={part} letters={letters} />
      ))}
    </span>
  )
}
