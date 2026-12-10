// What AppShell hands BottomBarSetting when the person picks the phone's bar
// (`bottomBarPicker`): the nav and the app's own bar, to list the choices
// from. Null outside a shell, or with the picker off: the setting draws
// nothing then.
import { createContext } from 'react'
import type { BottomBarItem, NavEntry } from '@/components/app/app-shell-nav'

export type BottomBarPicker = {
  nav: readonly NavEntry[]
  /** The app's `bottomBar` as drawn (Search only with the shell's search): the bar a device starts from, and Reset's. */
  bottomBar: readonly BottomBarItem[]
}

export const BottomBarPickerContext = createContext<BottomBarPicker | null>(null)
