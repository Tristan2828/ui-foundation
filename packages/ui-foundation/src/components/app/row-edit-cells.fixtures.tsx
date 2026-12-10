import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import type { PlainDate } from '@/lib/plain-date'
import { EditInPlaceScope } from './edit-in-place-scope'
import { DateCell, MultiChoiceCell, OptionalChoiceCell, RatingCell, TextCell } from './row-edit-cells'

// The row-edit cells beyond a name, a choice and a link, in a made-up
// watch list's rows: optional text (Author), a day in DateField
// (Watched), stars (Rating), a choice that can be "Not set" (Format) and
// several choices (Tags). Dune has every value, Solaris none, so each
// cell's empty dash shows. Each save takes 300ms. Axe, the token check
// and the glyph check measure it in both themes
// (e2e/fixtures-visual.spec.ts); e2e/row-edit-cells.spec.ts edits them.
const meta: Meta = {
  title: 'app/RowEditCells',
  parameters: { controls: { disable: true } },
}

export default meta

type Format = 'book' | 'film' | 'series'
type Tag = 'award' | 'classic' | 'reread'
type Item = { title: string; author: string | null; watched: PlainDate | null; rating: number | null; format: Format | null; tags: Tag[] }

const FORMATS = [
  { value: 'book' as const, label: 'Book' },
  { value: 'film' as const, label: 'Film' },
  { value: 'series' as const, label: 'Series' },
]
const TAGS = [
  { id: 'award' as const, label: 'Award' },
  { id: 'classic' as const, label: 'Classic' },
  { id: 'reread' as const, label: 'Reread' },
]

const START: Item[] = [
  { title: 'Dune', author: 'Frank Herbert', watched: '2026-03-14', rating: 4, format: 'book', tags: ['classic', 'award'] },
  { title: 'Solaris', author: null, watched: null, rating: null, format: null, tags: [] },
]

function WatchList() {
  const [items, setItems] = useState(START)
  const save = (at: number) => (patch: Partial<Item>) =>
    new Promise((resolve) => setTimeout(() => resolve(setItems((was) => was.map((item, i) => (i === at ? { ...item, ...patch } : item)))), 300))
  return (
    <EditInPlaceScope>
      <table className="type-body">
        <thead>
          <tr className="text-left type-label text-muted-foreground">
            {['Title', 'Author', 'Watched', 'Rating', 'Format', 'Tags'].map((head) => (
              <th key={head} className="px-3 py-2 font-medium">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item, at) => (
            <tr key={item.title} className="border-t border-border">
              <td className="px-3 py-2">{item.title}</td>
              <td className="px-3 py-2">
                <TextCell label={`Author of ${item.title}`} value={item.author} save={(author) => save(at)({ author })} />
              </td>
              <td className="px-3 py-2">
                <DateCell label={`Watched of ${item.title}`} value={item.watched} save={(watched) => save(at)({ watched })} />
              </td>
              <td className="px-3 py-2">
                <RatingCell label={`Rating of ${item.title}`} value={item.rating} save={(rating) => save(at)({ rating })} />
              </td>
              <td className="px-3 py-2">
                <OptionalChoiceCell
                  label={`Format of ${item.title}`}
                  value={item.format}
                  options={FORMATS}
                  save={(format) => save(at)({ format })}
                />
              </td>
              <td className="px-3 py-2">
                <MultiChoiceCell label={`Tags of ${item.title}`} value={item.tags} options={TAGS} save={(tags) => save(at)({ tags })} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </EditInPlaceScope>
  )
}

export const MoreCells: StoryObj = {
  render: () => {
    const Story = () => {
      const [router] = useState(() => createMemoryRouter([{ path: '*', element: <WatchList /> }]))
      return <RouterProvider router={router} />
    }
    return <Story />
  },
}
