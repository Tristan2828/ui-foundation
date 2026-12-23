// The couch parts are their own entry: nothing under dist/tv/ is reached
// from the main one, so an app that isn't a couch app never loads them. Reads
// the built dist/ (`npm run build`; verify:fast builds before it tests).
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const dist = path.resolve(import.meta.dirname, '../dist')
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.[^'"]+)['"]/g

function reachableFrom(entry: string): string[] {
  const seen = new Set<string>()
  const queue = [path.join(dist, entry)]
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (seen.has(file) || !existsSync(file)) continue
    seen.add(file)
    if (!/\.(js|d\.ts)$/.test(file)) continue
    for (const [, specifier] of readFileSync(file, 'utf8').matchAll(SPECIFIER)) queue.push(path.resolve(path.dirname(file), specifier))
  }
  return [...seen].map((file) => path.relative(dist, file).split(path.sep).join('/'))
}

const underTv = (files: string[]) => files.filter((file) => file.startsWith('tv/'))

describe('the /tv entry', () => {
  it('is built where package.json says', () => {
    const { exports } = JSON.parse(readFileSync(path.resolve(dist, '../package.json'), 'utf8')) as { exports: Record<string, Record<string, string>> }
    expect(exports['./tv']).toEqual({ types: './dist/tv/index.d.ts', default: './dist/tv/index.js' })
    for (const file of Object.values(exports['./tv'])) expect(existsSync(path.resolve(dist, '..', file))).toBe(true)
  })

  it('reaches the focus engine', () => {
    expect(underTv(reachableFrom('tv/index.js'))).toContain('tv/focus/engine.js')
  })

  it.each(['index.js', 'index.d.ts'])('is not reachable from the main %s', (entry) => {
    const files = reachableFrom(entry)
    expect(files.length).toBeGreaterThan(50)
    expect(underTv(files)).toEqual([])
  })
})
