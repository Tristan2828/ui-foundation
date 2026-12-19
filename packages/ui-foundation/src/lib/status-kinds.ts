// The eight status kinds (record standard 5B) and how each is drawn:
// StatusMark (components/app/status-mark.tsx) reads these. The icons are
// one map, STATUS_KIND_ICONS: changing one here changes it everywhere.
import {
  CircleArrowRightIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleDotIcon,
  CirclePauseIcon,
  CircleSlash2Icon,
  RotateCcwIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import type { IconComponent } from '@/components/app/icon-component'

export type StatusKind = 'active' | 'next' | 'planned' | 'again' | 'paused' | 'done' | 'ended' | 'attention'

/** Every kind, in the order a legend lists them. */
export const STATUS_KINDS: readonly StatusKind[] = [
  'active',
  'next',
  'planned',
  'again',
  'paused',
  'done',
  'ended',
  'attention',
]

/** Each kind's icon: the one place to change them. */
export const STATUS_KIND_ICONS: Record<StatusKind, IconComponent> = {
  active: CircleDotIcon,
  next: CircleArrowRightIcon,
  planned: CircleDashedIcon,
  again: RotateCcwIcon,
  paused: CirclePauseIcon,
  done: CircleCheckIcon,
  ended: CircleSlash2Icon,
  attention: TriangleAlertIcon,
}

/** Each kind's word, when the status has none of its own (a legend). */
export const STATUS_KIND_LABELS: Record<StatusKind, string> = {
  active: 'Active',
  next: 'Up Next',
  planned: 'Planned',
  again: 'Again',
  paused: 'Paused',
  done: 'Done',
  ended: 'Ended',
  attention: 'Needs Attention',
}

/**
 * Each kind's colour, for the icon and the word: *-text tokens only. Done
 * is a teal and ended a quiet plum (--status-done-text and
 * --status-ended-text), so a finished or stopped record doesn't read as a
 * grey, disabled one, and a stopped one doesn't read as attention's red.
 * Next is a gold and again a purple (--status-next-text and
 * --status-again-text), so both stand out from the rest of a queue,
 * planned's blue. Next's gold sits close to paused's amber: the icon and
 * the word tell them apart.
 */
export const STATUS_KIND_TONES: Record<StatusKind, string> = {
  active: 'text-success-text',
  next: 'text-status-next-text',
  planned: 'text-info-text',
  again: 'text-status-again-text',
  paused: 'text-warning-text',
  done: 'text-status-done-text',
  ended: 'text-status-ended-text',
  attention: 'text-destructive-text',
}
