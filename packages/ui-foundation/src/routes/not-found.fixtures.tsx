import type { Meta, StoryObj } from '@/fixtures/types'
import { MemoryRouter } from 'react-router'
import { NotFoundRoute } from './not-found'

// The page an unknown address shows inside the shell: the default way
// home, and one the app set. Axe in both themes and every palette is
// e2e/fixtures-visual.spec.ts; opening an unknown address in a real
// router is the template's e2e/shell.spec.ts (defineNotFoundSuite).

const meta: Meta<typeof NotFoundRoute> = {
  title: 'app/NotFoundRoute',
  component: NotFoundRoute,
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
}
export default meta

export const Default: StoryObj<typeof NotFoundRoute> = {}

export const CustomHome: StoryObj<typeof NotFoundRoute> = {
  args: { home: { label: 'Games', to: '/games' }, message: 'No page here. The game may have moved.' },
}
