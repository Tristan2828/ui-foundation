// The toast for a field that left the page and couldn't save: its second
// line reads as two sentences, whatever the reason ends with.
import { afterEach, expect, it, vi } from 'vitest'
import { toastLostEdit } from '../src/components/app/lost-edit-toast'

const error = vi.hoisted(() => vi.fn())
vi.mock('sonner', () => ({ toast: { error } }))
afterEach(() => error.mockReset())

const description = (reason: string, value: unknown = 'Milk') => {
  toastLostEdit({ label: 'Notes', value, reason })
  return error.mock.lastCall![1].description
}

it('gives the reason its full stop, once', () => {
  expect(description('Internal error')).toBe('Internal error. Copy what you typed to keep it.')
  expect(description('Your sign-in ended.')).toBe('Your sign-in ended. Copy what you typed to keep it.')
  expect(description('Is it still there? ')).toBe('Is it still there? Copy what you typed to keep it.')
})

it('says only the reason with no text to copy', () => {
  expect(description('Internal error', 3)).toBe('Internal error.')
})
