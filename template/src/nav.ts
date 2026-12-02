import { HomeIcon, KeyRoundIcon, PackageIcon } from 'lucide-react'
import type { NavEntry } from '@tristan2828/ui-foundation'

// The sidebar's primary navigation, in order. A new entity's table gets an
// entry here (docs/foundation/add-an-entity.md step 7). An app with several
// modules can group entries as sections, `{ label, items: [...] }`, each a
// labelled group in the sidebar. With many sections, `collapsible: true`
// lets each fold away (remembered per browser; `defaultOpen: false` starts
// it folded); the section holding the current page always stays open.
// An entry's label also names the browser tab ("Widgets · <app>"), and its
// `to` may open a list on a saved view ('/widgets?status=active'): it's
// matched on its path alone.
// Account sits at the sidebar's foot (`placement: 'bottom'`): Change
// Password (ChangePasswordRoute). An app whose passwords only the
// developer sets drops the section, the route and /auth/password.
export const NAV_ITEMS: readonly NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/widgets', label: 'Widgets', icon: PackageIcon },
  {
    label: 'Account',
    placement: 'bottom',
    items: [{ to: '/account/password', label: 'Change Password', icon: KeyRoundIcon }],
  },
]
