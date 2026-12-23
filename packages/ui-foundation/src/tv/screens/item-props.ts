import type { UseFocusableOptions } from '../focus'

/** What every part focus can land on takes. */
export type ItemProps = Pick<UseFocusableOptions, 'id' | 'does' | 'onSelect' | 'actions'>
