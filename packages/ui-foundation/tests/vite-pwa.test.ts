// pwa() from `@tristan2828/ui-foundation/vite`: the manifest,
// the icons (each PNG decoded here, CRCs and all), the service worker, the
// tags in index.html, and the dev server serving the same files.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { pwa } from '../vite/index.js'
import { letterSvg, oklchToHex, pngSize, pwaFiles, solidPng, themeToken } from '../vite/pwa.js'

type Built = ReturnType<typeof pwaFiles>
const text = (built: Built, file: string) => String(built.files.get(file)?.source)
const manifest = (built: Built) => JSON.parse(text(built, 'manifest.webmanifest')) as Record<string, unknown>

/** Reads a PNG back: checks every chunk's CRC, returns its size and first pixel. */
function readPng(png: Buffer) {
  expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  let offset = 8
  const chunks: Record<string, Buffer> = {}
  while (offset < png.length) {
    const length = png.readUInt32BE(offset)
    const type = png.toString('ascii', offset + 4, offset + 8)
    const data = png.subarray(offset + 8, offset + 8 + length)
    expect(png.readUInt32BE(offset + 8 + length)).toBe(zlib.crc32(png.subarray(offset + 4, offset + 8 + length)))
    chunks[type] = data
    offset += 12 + length
  }
  const width = chunks.IHDR.readUInt32BE(0)
  const height = chunks.IHDR.readUInt32BE(4)
  const pixels = zlib.inflateSync(chunks.IDAT)
  expect(pixels.length).toBe(height * (1 + width * 3))
  const hex = `#${[...pixels.subarray(1, 4)].map((b) => b.toString(16).padStart(2, '0')).join('')}`
  return { width, height, hex, end: 'IEND' in chunks }
}

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('colours', () => {
  it('follows the theme tokens to oklch, and converts them to hex', () => {
    const css = fs.readFileSync(path.join(import.meta.dirname, '../styles/theme.css'), 'utf8')
    expect(themeToken(css, 'primary')).toBe('oklch(0.205 0 0)')
    expect(oklchToHex('oklch(0.205 0 0)')).toBe('#171717')
    expect(oklchToHex('oklch(1 0 0)')).toBe('#ffffff')
    expect(oklchToHex('oklch(62.8% 0.2577 29.23)')).toBe('#ff0000')
    expect(() => oklchToHex('rgb(0 0 0)')).toThrow(/#rrggbb/)
  })
})

describe('shortcuts', () => {
  it('leaves the manifest as it was without any', () => {
    expect(manifest(pwaFiles({ name: 'Demo' }))).not.toHaveProperty('shortcuts')
    expect(manifest(pwaFiles({ name: 'Demo', shortcuts: [] }))).not.toHaveProperty('shortcuts')
  })

  it('writes them under the base, with only what was given', () => {
    const built = pwaFiles({ name: 'Demo', shortcuts: [{ name: 'Add To-Do', shortName: 'Add', url: '/todo/add' }, { name: 'Today', url: '/today' }] }, '/app/')
    expect(manifest(built).shortcuts).toEqual([
      { name: 'Add To-Do', short_name: 'Add', url: '/app/todo/add' },
      { name: 'Today', url: '/app/today' },
    ])
    expect(pwaFiles({ name: 'Demo', shortcuts: [{ name: 'Add', url: '/add' }] }).files.get('manifest.webmanifest')).toBeDefined()
    expect(manifest(pwaFiles({ name: 'Demo', shortcuts: [{ name: 'Add', url: '/add' }] })).shortcuts).toEqual([{ name: 'Add', url: '/add' }])
  })

  it('serves a shortcut’s own icon', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-shortcut-'))
    dirs.push(dir)
    fs.writeFileSync(path.join(dir, 's.png'), solidPng(192, '#123456'))
    const built = pwaFiles({ name: 'Demo', shortcuts: [{ name: 'Add', url: '/add', icon: 's.png' }] }, '/', dir)
    expect(manifest(built).shortcuts).toEqual([{ name: 'Add', url: '/add', icons: [{ src: '/icons/shortcut-0.png', sizes: '192x192', type: 'image/png' }] }])
    expect(built.files.has('icons/shortcut-0.png')).toBe(true)
  })

  it('refuses a shortcut with no name, or a url that leaves the app', () => {
    expect(() => pwaFiles({ name: 'Demo', shortcuts: [{ name: ' ', url: '/a' }] })).toThrow(/needs a `name`/)
    expect(() => pwaFiles({ name: 'Demo', shortcuts: [{ name: 'A', url: 'https://x.test/' }] })).toThrow(/path inside the app/)
    expect(() => pwaFiles({ name: 'Demo', shortcuts: [{ name: 'A', url: '//x.test/' }] })).toThrow(/path inside the app/)
  })
})

describe('share target', () => {
  it('leaves the manifest without one when not asked', () => {
    expect(manifest(pwaFiles({ name: 'Demo' }))).not.toHaveProperty('share_target')
  })

  it('writes a GET share_target under the base, with only the params given', () => {
    expect(manifest(pwaFiles({ name: 'Demo', shareTarget: { action: '/share', params: { title: 'title', text: 'text', url: 'link' } } })).share_target).toEqual({
      action: '/share',
      method: 'GET',
      params: { title: 'title', text: 'text', url: 'link' },
    })
    expect(manifest(pwaFiles({ name: 'Demo', shareTarget: { action: '/share', params: { text: 'q' } } }, '/app/')).share_target).toEqual({
      action: '/app/share',
      method: 'GET',
      params: { text: 'q' },
    })
  })

  it('refuses an action outside the app or with a query, and params it can’t use', () => {
    const bad = (shareTarget: unknown) => () => pwaFiles({ name: 'Demo', shareTarget } as Parameters<typeof pwaFiles>[0])
    expect(bad({ action: 'https://x.test/share', params: { url: 'u' } })).toThrow(/path inside the app/)
    expect(bad({ action: '//x.test/share', params: { url: 'u' } })).toThrow(/path inside the app/)
    expect(bad({ action: '/share?x=1', params: { url: 'u' } })).toThrow(/path alone/)
    expect(bad({ action: '/share', params: {} })).toThrow(/at least one/)
    expect(bad({ action: '/share', params: { url: 'a b' } })).toThrow(/query name/)
    expect(bad({ action: '/share', params: { text: 'q', url: 'q' } })).toThrow(/same query name/)
    expect(bad({ action: '/share', params: { files: 'f' } })).toThrow(/title, text and url only/)
  })
})

describe('icons', () => {
  it('draws a valid PNG of one colour at the size asked', () => {
    expect(readPng(solidPng(180, '#1a2b3c'))).toEqual({ width: 180, height: 180, hex: '#1a2b3c', end: true })
  })

  it('puts the name’s first letter, escaped, on the theme colour', () => {
    expect(letterSvg('routines', '#171717', '#fafafa')).toContain('fill="#fafafa">R</text>')
    expect(letterSvg('<b>', '#171717', '#fafafa')).toContain('>&lt;</text>')
  })
})

describe('pwaFiles', () => {
  it('writes an installable manifest in the theme’s colours, with every icon it names', () => {
    const built = pwaFiles({ name: 'Morning Routines', shortName: 'Routines' })
    const json = manifest(built)
    expect(json).toMatchObject({
      name: 'Morning Routines',
      short_name: 'Routines',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      theme_color: '#171717',
      background_color: '#ffffff',
    })
    for (const icon of json.icons as { src: string }[]) expect(built.files.has(icon.src.slice(1))).toBe(true)
    expect(readPng(built.files.get('icons/icon-512.png')!.source as Buffer)).toMatchObject({ width: 512, hex: '#171717' })
    expect(readPng(built.files.get('icons/apple-touch-icon.png')!.source as Buffer).width).toBe(180)
  })

  it('takes its colours from the app’s palette when it names one', () => {
    const built = pwaFiles({ name: 'Demo', palette: 'graphite-silver' })
    expect(manifest(built)).toMatchObject({ theme_color: '#c9c9c9', background_color: '#171717' })
    expect(letterSvg('D', '#c9c9c9', '#171717')).toBe(built.files.get('icons/icon.svg')!.source)
    // An app's own colour still wins over its palette's.
    expect(manifest(pwaFiles({ name: 'Demo', palette: 'graphite-green', themeColor: '#123456' })).theme_color).toBe('#123456')
    expect(() => pwaFiles({ name: 'Demo', palette: 'tangerine' as 'graphite-green' })).toThrow(/tangerine/)
  })

  it('takes the light palette’s ink and green', () => {
    expect(manifest(pwaFiles({ name: 'Datebook', palette: 'palm-lcd' }))).toMatchObject({ theme_color: '#1d2416', background_color: '#c9d1b2' })
  })

  it('serves the worker with the icon’s address, and no fetch handler', () => {
    const worker = text(pwaFiles({ name: 'App' }, '/app/'), 'push-sw.js')
    expect(worker).toContain("const ICON = '/app/icons/icon-192.png'")
    expect(worker).toContain("addEventListener('push'")
    expect(worker).not.toContain("addEventListener('fetch'")
  })

  it('names every file under the base, and tags index.html with the manifest and icons', () => {
    const built = pwaFiles({ name: 'App', themeColor: '#336699' }, '/app/')
    expect(manifest(built)).toMatchObject({ start_url: '/app/', scope: '/app/', theme_color: '#336699' })
    expect(built.tags.map((tag) => tag.attrs)).toEqual([
      { rel: 'manifest', href: '/app/manifest.webmanifest' },
      { name: 'theme-color', content: '#336699' },
      { rel: 'apple-touch-icon', href: '/app/icons/apple-touch-icon.png' },
    ])
  })

  it('uses the app’s own PNG everywhere when given one', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-'))
    dirs.push(root)
    fs.writeFileSync(path.join(root, 'logo.png'), solidPng(512, '#ff0000'))
    const built = pwaFiles({ name: 'App', icon: 'logo.png' }, '/', root)
    expect([...built.files.keys()].filter((file) => file.startsWith('icons/'))).toEqual(['icons/icon.png'])
    expect(manifest(built).icons).toEqual([{ src: '/icons/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' }])
    expect(text(built, 'push-sw.js')).toContain("const ICON = '/icons/icon.png'")
    expect(() => pwaFiles({ name: 'App', icon: 'missing.png' }, '/', root)).toThrow(/PNG/)
  })

  it('reads each own PNG’s size from its header', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-'))
    dirs.push(root)
    fs.writeFileSync(path.join(root, 'big.png'), solidPng(1024, '#ff0000'))
    fs.writeFileSync(path.join(root, 's.png'), solidPng(96, '#ff0000'))
    expect(pngSize(solidPng(300, '#000000'))).toEqual({ width: 300, height: 300 })
    expect(pngSize(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeUndefined()
    const built = pwaFiles({ name: 'App', icon: 'big.png', shortcuts: [{ name: 'Add', url: '/add', icon: 's.png' }] }, '/', root)
    expect(manifest(built).icons).toEqual([{ src: '/icons/icon.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' }])
    expect((manifest(built).shortcuts as { icons: unknown }[])[0].icons).toEqual([{ src: '/icons/shortcut-0.png', sizes: '96x96', type: 'image/png' }])
  })

  it('adds the app’s small, maskable and SVG icons beside its own PNG', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-'))
    dirs.push(root)
    fs.writeFileSync(path.join(root, 'icon-512.png'), solidPng(512, '#ff0000'))
    fs.writeFileSync(path.join(root, 'icon-192.png'), solidPng(192, '#ff0000'))
    fs.writeFileSync(path.join(root, 'maskable.png'), solidPng(512, '#00ff00'))
    const mark = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>'
    fs.writeFileSync(path.join(root, 'mark.svg'), mark)
    const built = pwaFiles(
      { name: 'App', icon: 'icon-512.png', smallIcon: 'icon-192.png', maskableIcon: 'maskable.png', iconSvg: 'mark.svg' },
      '/app/',
      root,
    )
    expect(manifest(built).icons).toEqual([
      { src: '/app/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/app/icons/icon-small.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app/icons/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/app/icons/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ])
    for (const icon of manifest(built).icons as { src: string }[]) expect(built.files.has(icon.src.slice('/app/'.length))).toBe(true)
    expect(readPng(built.files.get('icons/icon-maskable.png')!.source as Buffer).hex).toBe('#00ff00')
    expect(built.files.get('icons/icon.svg')).toEqual({ type: 'image/svg+xml', source: mark })
    // iOS keeps the large PNG; a push takes the small one.
    expect(built.tags.at(-1)!.attrs).toEqual({ rel: 'apple-touch-icon', href: '/app/icons/icon.png' })
    expect(text(built, 'push-sw.js')).toContain("const ICON = '/app/icons/icon-small.png'")
    // Each is optional: the maskable one alone joins the large PNG.
    expect(manifest(pwaFiles({ name: 'App', icon: 'icon-512.png', maskableIcon: 'maskable.png' }, '/', root)).icons).toEqual([
      { src: '/icons/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ])
  })

  it('refuses an own icon of the wrong kind, or the extras without `icon`', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-'))
    dirs.push(root)
    fs.writeFileSync(path.join(root, 'icon.png'), solidPng(512, '#ff0000'))
    fs.writeFileSync(path.join(root, 'mark.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>')
    fs.writeFileSync(path.join(root, 'fake.png'), 'not a png')
    fs.writeFileSync(path.join(root, 'fake.svg'), 'not an svg')
    expect(() => pwaFiles({ name: 'App', icon: 'mark.svg' }, '/', root)).toThrow(/goes in `iconSvg`/)
    expect(() => pwaFiles({ name: 'App', icon: 'fake.png' }, '/', root)).toThrow(/icon must be a PNG/)
    expect(() => pwaFiles({ name: 'App', icon: 'icon.png', maskableIcon: 'mark.svg' }, '/', root)).toThrow(/maskableIcon must be a PNG/)
    expect(() => pwaFiles({ name: 'App', icon: 'icon.png', smallIcon: 'missing.png' }, '/', root)).toThrow(/smallIcon must be a PNG/)
    expect(() => pwaFiles({ name: 'App', icon: 'icon.png', iconSvg: 'icon.png' }, '/', root)).toThrow(/iconSvg must be an SVG/)
    expect(() => pwaFiles({ name: 'App', icon: 'icon.png', iconSvg: 'fake.svg' }, '/', root)).toThrow(/iconSvg must be an SVG/)
    expect(() => pwaFiles({ name: 'App', iconSvg: 'mark.svg' }, '/', root)).toThrow(/`iconSvg` goes with `icon`/)
    expect(() => pwaFiles({ name: 'App', maskableIcon: 'icon.png' }, '/', root)).toThrow(/`maskableIcon` goes with `icon`/)
  })

  it('refuses a missing name or a colour a manifest can’t carry', () => {
    expect(() => pwa({ name: ' ' })).toThrow(/name/)
    expect(() => pwaFiles({ name: 'App', themeColor: 'blue' })).toThrow(/#rrggbb/)
  })
})

describe('the plugin', () => {
  type Middleware = (req: { url: string }, res: FakeResponse, next: () => void) => void
  type FakeResponse = { headers: Record<string, string>; body?: unknown; setHeader: (k: string, v: string) => void; end: (b: unknown) => void }

  it('serves the same files in development, under the base, and passes everything else on', () => {
    const plugin = pwa({ name: 'App' }) as unknown as {
      configResolved: (config: { base: string; root: string }) => void
      configureServer: (server: { config: { base: string }; middlewares: { use: (fn: Middleware) => void } }) => void
    }
    plugin.configResolved({ base: '/', root: process.cwd() })
    let middleware: Middleware | undefined
    plugin.configureServer({ config: { base: '/' }, middlewares: { use: (fn) => (middleware = fn) } })
    const response = (): FakeResponse => {
      const res: FakeResponse = {
        headers: {},
        setHeader: (key, value) => (res.headers[key] = value),
        end: (body) => (res.body = body),
      }
      return res
    }
    const manifestResponse = response()
    middleware!({ url: '/manifest.webmanifest?v=1' }, manifestResponse, () => {
      throw new Error('should have been served')
    })
    expect(manifestResponse.headers['Content-Type']).toBe('application/manifest+json')
    let passedOn = false
    middleware!({ url: '/src/main.tsx' }, response(), () => (passedOn = true))
    expect(passedOn).toBe(true)
  })

  it('emits every file in the build', () => {
    const plugin = pwa({ name: 'App' }) as unknown as {
      configResolved: (config: { base: string; root: string }) => void
      generateBundle: (this: { emitFile: (file: { fileName: string }) => void }) => void
    }
    plugin.configResolved({ base: '/', root: process.cwd() })
    const emitted: string[] = []
    plugin.generateBundle.call({ emitFile: (file) => emitted.push(file.fileName) })
    expect(emitted.sort()).toEqual([
      'icons/apple-touch-icon.png',
      'icons/icon-192.png',
      'icons/icon-512.png',
      'icons/icon.svg',
      'manifest.webmanifest',
      'push-sw.js',
    ])
  })
})
