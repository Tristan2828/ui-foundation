import type { AccentChoice } from '@/lib/accents'
import type { UseFocusableOptions } from '../focus'

/** What every part focus can land on takes. */
export type ItemProps = Pick<UseFocusableOptions, 'id' | 'does' | 'onSelect' | 'actions' | 'disabled'> & {
  /** A section accent (docs/foundation/tv.md "A section's own colour") for this one, the ring on it, and the menus and dialogs opened from it. */
  accent?: AccentChoice
}
