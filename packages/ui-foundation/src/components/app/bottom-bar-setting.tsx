// The phone's bar as a settings row (AppShell's `bottomBarPicker`): its
// buttons as a list to order, each its icon and name with Move Up, Move Down
// and Remove (ListEditor), and Add, a select of what isn't on the bar yet
// (a section, Search, or any page in the sidebar under its section). One to
// five, none twice; Reset puts the app's bar back. Saved at each change, and
// the bar changes at once (lib/bottom-bar-choice.ts). Draws nothing outside
// a shell with the picker on, so a page can always render it.
import { useContext, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BottomBarPickerContext } from '@/components/app/bottom-bar-picker-context'
import { ListEditor } from '@/components/app/list-editor'
import { SettingsRow } from '@/components/app/settings-page'
import {
  BOTTOM_BAR_MAX,
  bottomBarChoices,
  bottomBarKey,
  browserBottomBarStore,
  cleanBottomBarKeys,
  useBottomBarChoice,
  type BottomBarChoice,
} from '@/lib/bottom-bar-choice'

export type BottomBarSettingProps = {
  /** Defaults to "Phone Bar". */
  label?: string
  /** Defaults to "For this browser only. Up to five buttons at the foot of a phone's screen." */
  help?: ReactNode
}

// The Add select's groups: the sections and Search first, then the pages
// by their section (pages at the top of the nav under "Pages").
function addGroups(open: readonly BottomBarChoice[]): { label: string; choices: BottomBarChoice[] }[] {
  const groups = [{ label: 'Sections and Search', choices: open.filter((choice) => choice.kind !== 'page') }]
  for (const choice of open) {
    if (choice.kind !== 'page') continue
    const label = choice.section ?? 'Pages'
    let group = groups.find((each) => each.label === label)
    if (!group) {
      group = { label, choices: [] }
      groups.push(group)
    }
    group.choices.push(choice)
  }
  return groups.filter((group) => group.choices.length)
}

/**
 * The phone's bar for this device, as a settings row: one to five buttons
 * to pick and order. Draws nothing unless AppShell has `bottomBarPicker`.
 */
export function BottomBarSetting({
  label = 'Phone Bar',
  help = 'For this browser only. Up to five buttons at the foot of a phone’s screen.',
}: BottomBarSettingProps) {
  const picker = useContext(BottomBarPickerContext)
  const saved = useBottomBarChoice()
  if (!picker) return null
  const choices = bottomBarChoices(picker.nav, picker.bottomBar)
  const byKey = new Map(choices.map((choice) => [choice.key, choice]))
  const startKeys = picker.bottomBar.map(bottomBarKey)
  const pickedKeys = saved ? cleanBottomBarKeys(saved, choices) : []
  const keys = pickedKeys.length ? pickedKeys : startKeys.filter((key) => byKey.has(key))
  const isStart = keys.length === startKeys.length && keys.every((key, index) => key === startKeys[index])
  // The app's bar is kept as nothing saved, so Reset (or removing every
  // button) leaves no list behind.
  const change = (next: readonly string[]) => {
    const same = next.length === startKeys.length && next.every((key, index) => key === startKeys[index])
    browserBottomBarStore.set(same || next.length === 0 ? null : next)
  }
  const full = keys.length >= BOTTOM_BAR_MAX
  const open = choices.filter((choice) => !keys.includes(choice.key))
  return (
    <SettingsRow
      label={label}
      help={help}
      layout="below"
      control={(aria) => (
        <div role="group" {...aria} data-slot="bottom-bar-setting" className="flex max-w-120 flex-col gap-2">
          <ListEditor
            aria-label={`${label} buttons`}
            items={keys.map((key) => ({ id: key }))}
            itemName={(index) => byKey.get(keys[index])?.label ?? keys[index]}
            addLabel="Add"
            max={BOTTOM_BAR_MAX}
            emptyText="None chosen: the phone shows the app’s bar."
            onRemove={(index) => change(keys.filter((_, i) => i !== index))}
            onMove={(from, to) => {
              const next = [...keys]
              const [moved] = next.splice(from, 1)
              next.splice(to, 0, moved)
              change(next)
            }}
            renderItem={(index) => {
              const choice = byKey.get(keys[index])
              if (!choice) return null
              const Icon = choice.item.icon
              return (
                <span className="flex min-h-7 min-w-0 items-center gap-2 px-1.5 type-body text-foreground">
                  <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate">{choice.label}</span>
                  {choice.section && <span className="min-w-0 truncate type-caption text-muted-foreground">{choice.section}</span>}
                </span>
              )
            }}
            add={
              <div className="flex flex-wrap items-center gap-2">
                <Select value={null} disabled={full || open.length === 0} onValueChange={(key) => key && change([...keys, key as string])}>
                  <SelectTrigger aria-label={`Add to the ${label}`} size="sm" className="min-w-40">
                    <SelectValue placeholder={full ? 'Five chosen' : 'Add'} />
                  </SelectTrigger>
                  <SelectContent>
                    {addGroups(open).map((group) => (
                      <SelectGroup key={group.label}>
                        <SelectLabel>{group.label}</SelectLabel>
                        {group.choices.map((choice) => (
                          <SelectItem key={choice.key} value={choice.key}>
                            {choice.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="button" variant="ghost" size="sm" disabled={isStart} onClick={() => change(startKeys)}>
                  Reset
                </Button>
              </div>
            }
          />
        </div>
      )}
    />
  )
}
