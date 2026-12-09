import type { Meta, StoryObj } from '@/fixtures/types'
import { Kbd, KbdGroup } from '@/components/ui/kbd'

// A keycap, alone, in a group, and bordered and mono as ControlsLegend
// draws it, in a line of text.
const meta: Meta = {
  title: 'ui/Kbd',
  render: () => (
    <div className="flex flex-col gap-3 text-sm">
      <p className="flex items-center gap-2">
        <Kbd>Esc</Kbd>
        <Kbd>←</Kbd>
        <Kbd>Space</Kbd>
      </p>
      <p className="flex items-center gap-2">
        Save with
        <KbdGroup>
          <Kbd>Ctrl</Kbd>
          <Kbd>S</Kbd>
        </KbdGroup>
      </p>
      <p className="flex items-center gap-2">
        <Kbd className="border border-border font-mono">PgUp</Kbd>
        <span className="text-muted-foreground">Previous issue</span>
      </p>
    </div>
  ),
}

export default meta
type Story = StoryObj

export const Default: Story = {}
