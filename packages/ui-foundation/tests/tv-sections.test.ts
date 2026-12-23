import { describe, expect, it } from 'vitest'
import { isSectionPage, sectionAt } from '../src/tv/screens/sections'

// Which section of the rail a path is in, and whether it is the section's
// own page: what TvShell marks, and what its back goes by.
const HOME = { key: 'home', label: 'Home', to: '/' }
const SHOWS = { key: 'shows', label: 'Shows', to: '/shows' }
const SAVED = { key: 'saved', label: 'Saved', to: '/shows/saved?sort=new' }
const ALL = [HOME, SHOWS, SAVED]
const keyAt = (path: string) => sectionAt(ALL, path)?.key

describe('sectionAt', () => {
  it('takes the longest section the path starts with', () => {
    expect(keyAt('/shows')).toBe('shows')
    expect(keyAt('/shows/12/season/2')).toBe('shows')
    expect(keyAt('/shows/saved')).toBe('saved')
    expect(keyAt('/shows/saved/3')).toBe('saved')
  })
  it('compares whole parts of the path', () => {
    expect(keyAt('/showsteps')).toBe('home')
    expect(sectionAt([SHOWS], '/showsteps')).toBeUndefined()
  })
  it('gives / what no other section has', () => {
    expect(keyAt('/')).toBe('home')
    expect(keyAt('/play/7')).toBe('home')
  })
})

describe('isSectionPage', () => {
  it('is true on the section itself, whatever its query or a trailing slash', () => {
    expect(isSectionPage(SHOWS, '/shows/')).toBe(true)
    expect(isSectionPage(SAVED, '/shows/saved')).toBe(true)
    expect(isSectionPage(HOME, '/')).toBe(true)
  })
  it('is false on a page under it', () => {
    expect(isSectionPage(SHOWS, '/shows/12')).toBe(false)
    expect(isSectionPage(HOME, '/shows')).toBe(false)
  })
})
