import type { Meta, StoryObj } from '@/fixtures/types'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

// One pick among a few buttons, in the outline look: the picked one is
// filled with the primary. Both sizes, two, three and five buttons, apart
// and joined, several picked, disabled and invalid.
// e2e/toggle-group.spec.ts measures the pick against the others.
const meta: Meta = {
  title: 'ui/ToggleGroup',
  parameters: { controls: { disable: true } },
}

export default meta

const SETS = [
  { name: 'Time of day', options: ['Morning', 'Evening'], picked: 'Morning' },
  { name: 'Level', options: ['Low', 'Medium', 'High'], picked: 'Medium' },
  { name: 'Day', options: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], picked: 'Wed' },
]

function items(options: readonly string[], invalid = false) {
  return options.map((option) => (
    <ToggleGroupItem key={option} value={option} aria-invalid={invalid || undefined}>
      {option}
    </ToggleGroupItem>
  ))
}

export const Default: StoryObj = {
  render: () => (
    <div className="flex flex-col gap-3">
      {(['sm', 'default'] as const).map((size) =>
        SETS.map(({ name, options, picked }) => (
          <ToggleGroup key={`${size}-${name}`} variant="outline" size={size} defaultValue={[picked]} aria-label={`${name}, ${size}`}>
            {items(options)}
          </ToggleGroup>
        )),
      )}
      <ToggleGroup variant="outline" spacing={0} defaultValue={['Medium']} aria-label="Joined">
        {items(['Low', 'Medium', 'High'])}
      </ToggleGroup>
      <ToggleGroup variant="outline" multiple defaultValue={['Mon', 'Wed']} aria-label="Several">
        {items(['Mon', 'Tue', 'Wed'])}
      </ToggleGroup>
      <ToggleGroup variant="outline" defaultValue={['Medium']} disabled aria-label="Disabled">
        {items(['Low', 'Medium', 'High'])}
      </ToggleGroup>
      <ToggleGroup variant="outline" defaultValue={['Medium']} aria-label="Invalid">
        {items(['Low', 'Medium', 'High'], true)}
      </ToggleGroup>
    </div>
  ),
}
