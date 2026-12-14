import type { Meta, StoryObj } from '@/fixtures/types'
import { CalendarIcon, HomeIcon, ListIcon, SettingsIcon, ShareIcon, ShuffleIcon } from 'lucide-react'
import { useState } from 'react'
import { createHashRouter, Link, RouterProvider } from 'react-router'
import { AuthContext, type AuthContextValue } from '@/auth/auth-context'
import { AppShell } from './app-shell'
import type { NavEntry } from './app-shell-nav'
import { GuidePage, type GuideGroup, type GuideStep } from './guide-page'
import { GuidePointer } from './guide-pointer'

// A made-up app's guide page in the shell, as an app builds it
// (design-language.md "A guide page"):
// - Default: Start Here's three steps, then two groups of sections, two
//   of them with a picture (a phone's own below 48rem) that opens full
//   screen, one with a small table, one with the app's Markdown-free
//   list, and each a link to its screen.
// - NoPictures: the same words with no pictures.
// - GroupsOnly: no opening steps, the groups alone.
// - Pointer: an overview with "New here?", until opened or dismissed.
// On a hash router, so `#/guide#spin-the-wheel` lands on a section and
// Back is the browser's own. The pictures are drawings in
// e2e/harness/public/guide/. e2e/guide-page.spec.ts; axe in every palette
// is e2e/fixtures-visual.spec.ts, and at 390 the spec's own.

const SIGNED_IN: AuthContextValue = {
  user: { id: 1, name: 'Sam Example', email: 'sam@example.com' },
  status: 'authenticated',
  error: null,
  retry: () => {},
  login: async () => ({ status: 'signed-in' }),
  submitTotp: async () => ({ status: 'signed-in' }),
  logout: async () => {},
  register: async () => {},
}

const NAV: NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/lists', label: 'Lists', icon: ListIcon },
  { to: '/spin', label: 'Spin the Wheel', icon: ShuffleIcon },
  { to: '/plans', label: 'Plans', icon: CalendarIcon },
  { to: '/guide', label: 'Guide', icon: ShareIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

const START: GuideStep[] = [
  { title: 'Make a List', text: 'Name it for what you keep choosing between: dinners, films, chores.', to: '/lists' },
  { title: 'Add a Few Things', text: 'Three is enough to start; add more whenever one comes to mind.', to: '/lists' },
  { title: 'Spin the Wheel', text: 'Pick a list and spin: it lands on one, and you go with it.', to: '/spin' },
]

function groups(pictures: boolean): GuideGroup[] {
  return [
    {
      label: 'Choosing',
      sections: [
        {
          id: 'lists',
          title: 'Lists',
          icon: ListIcon,
          ...(pictures && {
            picture: {
              src: '/guide/lists-laptop.svg',
              phoneSrc: '/guide/lists-phone.svg',
              phoneWidth: 390,
              phoneHeight: 844,
              alt: 'The Lists screen: eight lists, each a row with its name',
              width: 1280,
              height: 800,
            },
          }),
          to: { href: '/lists', label: 'Open Lists' },
          children: (
            <>
              <p>
                A list is the things you choose between. Keep one for each choice you make again and again, and
                give it a name you would say out loud.
              </p>
              <ul>
                <li>
                  <strong>New List</strong> at the top makes one.
                </li>
                <li>A list's ⋯ menu renames it, or moves it to Deleted.</li>
                <li>
                  Deleted lists come back from <Link to="/lists?deleted=1">Show Deleted</Link>.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: 'spin-the-wheel',
          title: 'Spin the Wheel',
          icon: ShuffleIcon,
          ...(pictures && {
            picture: {
              src: '/guide/spin-laptop.svg',
              phoneSrc: '/guide/spin-phone.svg',
              phoneWidth: 390,
              phoneHeight: 844,
              alt: 'The wheel with three slices, about to spin',
              width: 1280,
              height: 800,
            },
          }),
          to: { href: '/spin', label: 'Open Spin the Wheel' },
          children: (
            <>
              <p>
                Pick a list and press <strong>Spin</strong>. The wheel slows down and lands on one of its things;
                spin again if it lands on something you had last time.
              </p>
              <p>What it takes into account:</p>
              <table>
                <thead>
                  <tr>
                    <th>Setting</th>
                    <th>What it does</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Skip Recent</td>
                    <td>Leaves out what it picked in the last week.</td>
                  </tr>
                  <tr>
                    <td>Weighted</td>
                    <td>Things you starred land more often.</td>
                  </tr>
                </tbody>
              </table>
            </>
          ),
        },
        {
          id: 'plans',
          title: 'Plans',
          icon: CalendarIcon,
          to: { href: '/plans', label: 'Open Plans' },
          children: (
            <>
              <p>
                A pick you keep goes on Plans, under the day you chose it for. Each day shows what is planned and
                what was picked but not yet done.
              </p>
              <p>A plan you didn't get to moves to the next day by itself, so nothing falls off.</p>
            </>
          ),
        },
      ],
    },
    {
      label: 'Good to Know',
      sections: [
        {
          id: 'sharing',
          title: 'Sharing a List',
          icon: ShareIcon,
          children: (
            <>
              <p>
                Everyone who signs in sees every list. A change anyone makes shows for the others the next time
                they open the list.
              </p>
              <p>Nothing here is public: only people with an account can sign in.</p>
            </>
          ),
        },
        {
          id: 'settings',
          title: 'Settings',
          icon: SettingsIcon,
          to: { href: '/settings', label: 'Open Settings' },
          children: (
            <>
              <p>The look of the app on this device: its palette, its text size and how tall table rows are.</p>
              <p>These are kept on each device, so a phone and a laptop can differ.</p>
            </>
          ),
        },
      ],
    },
  ]
}

function Overview() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="type-page-title text-foreground">Home</h1>
      <GuidePointer app="guide-fixture" to="/guide" />
      <p className="type-body text-foreground">Three lists, one plan for today.</p>
    </div>
  )
}

type GuideFixtureProps = { pictures: boolean; start: boolean; path: string }

function Guide({ pictures, start, path }: GuideFixtureProps) {
  const [router] = useState(() => {
    // A story opened with no address of its own starts on its page.
    if (!window.location.hash) window.location.replace(`#${path}`)
    const guide = (
      <GuidePage
        title="How Picker Works"
        intro="Picker keeps lists of things you choose between, and a wheel that chooses one for you when you can't decide."
        start={start ? START : undefined}
        groups={groups(pictures)}
        seenKey="guide-fixture"
      />
    )
    return createHashRouter([
      {
        path: '/',
        element: <AppShell title="Picker" nav={NAV} />,
        children: [
          { index: true, element: <Overview /> },
          { path: 'guide', element: guide },
          { path: '*', element: <p className="type-body">Another screen</p> },
        ],
      },
    ])
  })
  return (
    <AuthContext.Provider value={SIGNED_IN}>
      <RouterProvider router={router} />
    </AuthContext.Provider>
  )
}

const meta: Meta<typeof Guide> = {
  title: 'app/GuidePage',
  component: Guide,
  parameters: { layout: 'fullscreen' },
}
export default meta

type Story = StoryObj<typeof Guide>

export const Default: Story = { args: { pictures: true, start: true, path: '/guide' } }
export const NoPictures: Story = { args: { pictures: false, start: true, path: '/guide' } }
export const GroupsOnly: Story = { args: { pictures: true, start: false, path: '/guide' } }
export const Pointer: Story = { args: { pictures: true, start: true, path: '/' } }
