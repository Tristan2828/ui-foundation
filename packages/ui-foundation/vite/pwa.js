// `pwa()` from `@tristan2828/ui-foundation/vite`: the app installable (a web
// manifest and icons) and the service worker reminders arrive through
//. An app's vite.config.ts:
//
//   import buildInfo, { pwa } from '@tristan2828/ui-foundation/vite'
//   plugins: [react(), tailwindcss(), buildInfo(), pwa({ name: 'Morning Routines', shortName: 'Routines' })]
//
// Serves and builds, at the site root:
// - /manifest.webmanifest: the name, `display: standalone` (which iOS needs
//   before push works there), and the theme's colours.
// - /icons/: an SVG with the name's first letter (Chrome, Android) and
//   plain PNGs in the theme colour (iOS's Home Screen icon must be a PNG,
//   and drawing a letter into one needs a font rasteriser the package
//   doesn't carry). `icon` replaces them all with the app's own PNG, and
//   `smallIcon`, `maskableIcon` and `iconSvg` add its other sizes and
//   shapes beside it; each PNG's `sizes` is read from its header.
// - /push-sw.js: ./push-sw.js, showing pushes, opening their path, and
//   posting a message's action (a Done button) to the app's own path.
// And adds the manifest, theme-color and apple-touch-icon tags to
// index.html. Registering the worker is usePushPermission's, on a click.
//
// Colours default to the package's tokens (styles/theme.css and
// styles/palettes/, read through ./theme-css.js: --primary,
// --primary-foreground, --background), converted to hex as a manifest
// needs, or to its palette's with `palette` (the one FoundationProviders
// names). An app that changed its tokens passes its own.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { readThemeCss } from './theme-css.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WORKER_SOURCE = path.join(HERE, 'push-sw.js')
const HEX = /^#[0-9a-f]{6}$/i

// ------------------------------------------------------------- colours

/** The value of `--name` in the theme's :root block (readThemeCss), var() followed. */
export function themeToken(css, name, seen = new Set()) {
  // The first :root block, to its closing brace: a comment inside it may
  // name other selectors (.dark, a palette's), so it can't end at one.
  const start = css.indexOf(':root {')
  const root = css.slice(start, css.indexOf('\n}', start))
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(root)
  if (!match) throw new Error(`pwa: no --${name} in the theme.`)
  const value = match[1].trim()
  const reference = /^var\(--([\w-]+)\)$/.exec(value)
  if (!reference) return value
  if (seen.has(name)) throw new Error(`pwa: --${name} refers to itself.`)
  seen.add(name)
  return themeToken(css, reference[1], seen)
}

/** `oklch(L C H)` → `#rrggbb` (sRGB, clipped). */
export function oklchToHex(value) {
  const match = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*\)$/.exec(value.trim())
  if (!match) throw new Error(`pwa: can't read ${value} as oklch(L C H); pass the colour as #rrggbb.`)
  const l = Number(match[1]) / (match[2] ? 100 : 1)
  const c = Number(match[3])
  const h = (Number(match[4]) * Math.PI) / 180
  const a = c * Math.cos(h)
  const b = c * Math.sin(h)
  // OKLab → LMS (cubed) → linear sRGB (Björn Ottosson's matrices).
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ]
  const toByte = (x) => {
    const clipped = Math.min(1, Math.max(0, x))
    const gamma = clipped <= 0.0031308 ? 12.92 * clipped : 1.055 * clipped ** (1 / 2.4) - 0.055
    return Math.round(gamma * 255)
  }
  return `#${linear.map((x) => toByte(x).toString(16).padStart(2, '0')).join('')}`
}

// A palette's own colours for each token pwa() reads (styles/palettes/:
// each palette's --palette-<name>-* primitives, already #rrggbb). A
// graphite palette's greys are shared, as --palette-graphite-*.
const PALETTE_PARTS = { primary: 'accent', 'primary-foreground': 'on-accent', background: 'background' }
const GRAPHITE_GREYS = new Set(['background'])

function palettePrimitive(palette, part) {
  return palette.startsWith('graphite-') && GRAPHITE_GREYS.has(part) ? `palette-graphite-${part}` : `palette-${palette}-${part}`
}

function colour(value, token, palette) {
  if (value !== undefined) {
    if (!HEX.test(value)) throw new Error(`pwa: ${token} must be #rrggbb, not ${value}.`)
    return value.toLowerCase()
  }
  const css = readThemeCss()
  if (palette !== undefined) {
    const hex = themeToken(css, palettePrimitive(palette, PALETTE_PARTS[token]))
    if (!HEX.test(hex)) throw new Error(`pwa: no palette "${palette}" in the theme.`)
    return hex.toLowerCase()
  }
  return oklchToHex(themeToken(css, token))
}

// ---------------------------------------------------------------- icons

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/** A `size`×`size` PNG of one colour (#rrggbb). */
export function solidPng(size, hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 2, 0, 0, 0], 8) // 8-bit RGB, no interlace
  const row = Buffer.alloc(1 + size * 3) // filter byte 0, then the pixels
  for (let x = 0; x < size; x++) row.set(rgb, 1 + x * 3)
  const pixels = zlib.deflateSync(Buffer.concat(Array.from({ length: size }, () => row)))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', pixels),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const escapeXml = (text) =>
  text.replace(/[<>&'"]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[ch])

/** A square SVG: the name's first letter on the theme colour. */
export function letterSvg(name, background, foreground) {
  const letter = escapeXml([...name.trim()][0]?.toUpperCase() ?? '')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
    `<rect width="512" height="512" fill="${background}"/>` +
    `<text x="256" y="256" dominant-baseline="central" text-anchor="middle" ` +
    `font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="288" font-weight="600" ` +
    `fill="${foreground}">${letter}</text></svg>\n`
  )
}

// ---------------------------------------------------------- own icons

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** A PNG's width and height, from its IHDR chunk; undefined if it isn't a PNG. */
export function pngSize(bytes) {
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return undefined
  if (bytes.toString('ascii', 12, 16) !== 'IHDR') return undefined
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

/** An app's own PNG (path from the Vite root), with the manifest's `sizes` read from it. */
function ownPng(file, option, root) {
  const own = path.resolve(root, file)
  if (own.toLowerCase().endsWith('.svg')) {
    throw new Error(`pwa: ${option} must be a PNG file; an SVG goes in \`iconSvg\`, beside a PNG \`icon\` (iOS's Home Screen takes a PNG only).`)
  }
  const bytes = fs.existsSync(own) ? fs.readFileSync(own) : undefined
  const size = bytes && pngSize(bytes)
  if (!size) throw new Error(`pwa: ${option} must be a PNG file; ${own} isn't one.`)
  return { bytes, sizes: `${size.width}x${size.height}` }
}

/** An app's own SVG (path from the Vite root). */
function ownSvg(file, option, root) {
  const own = path.resolve(root, file)
  const source = own.toLowerCase().endsWith('.svg') && fs.existsSync(own) ? fs.readFileSync(own, 'utf8') : undefined
  if (!source || !/<svg[\s>]/.test(source)) throw new Error(`pwa: ${option} must be an SVG file; ${own} isn't one.`)
  return source
}

// --------------------------------------------------------------- plugin

/**
 * Everything pwa() serves, by path from the site root, for `base`.
 * @param {import('./index').PwaOptions} options
 */
export function pwaFiles(options, base = '/', root = process.cwd()) {
  if (!options?.name?.trim()) throw new Error('pwa: `name` is required (the app as the Home Screen names it).')
  const name = options.name.trim()
  const shortName = options.shortName?.trim() || name
  const theme = colour(options.themeColor, 'primary', options.palette)
  const onTheme = colour(options.themeForegroundColor, 'primary-foreground', options.palette)
  const background = colour(options.backgroundColor, 'background', options.palette)
  const at = (file) => `${base}${file}`

  /** @type {Map<string, { type: string, source: string | Buffer }>} */
  const files = new Map()
  let icons
  let touchIcon
  let workerIcon
  if (options.icon) {
    // The app's own: its PNG (the Home Screen's on iOS, the push's), and
    // beside it any of a smaller PNG, a maskable PNG and an SVG it has.
    const own = ownPng(options.icon, 'icon', root)
    files.set('icons/icon.png', { type: 'image/png', source: own.bytes })
    icons = [{ src: at('icons/icon.png'), sizes: own.sizes, type: 'image/png', purpose: 'any' }]
    workerIcon = 'icons/icon.png'
    if (options.smallIcon) {
      const small = ownPng(options.smallIcon, 'smallIcon', root)
      files.set('icons/icon-small.png', { type: 'image/png', source: small.bytes })
      icons.unshift({ src: at('icons/icon-small.png'), sizes: small.sizes, type: 'image/png', purpose: 'any' })
      workerIcon = 'icons/icon-small.png'
    }
    if (options.iconSvg) {
      files.set('icons/icon.svg', { type: 'image/svg+xml', source: ownSvg(options.iconSvg, 'iconSvg', root) })
      icons.unshift({ src: at('icons/icon.svg'), sizes: 'any', type: 'image/svg+xml', purpose: 'any' })
    }
    if (options.maskableIcon) {
      const maskable = ownPng(options.maskableIcon, 'maskableIcon', root)
      files.set('icons/icon-maskable.png', { type: 'image/png', source: maskable.bytes })
      icons.push({ src: at('icons/icon-maskable.png'), sizes: maskable.sizes, type: 'image/png', purpose: 'maskable' })
    }
    touchIcon = 'icons/icon.png'
  } else {
    for (const option of ['iconSvg', 'smallIcon', 'maskableIcon']) {
      if (options[option]) throw new Error(`pwa: \`${option}\` goes with \`icon\`, the app's own PNG; pass that too.`)
    }
    files.set('icons/icon.svg', { type: 'image/svg+xml', source: letterSvg(shortName, theme, onTheme) })
    for (const size of [192, 512]) files.set(`icons/icon-${size}.png`, { type: 'image/png', source: solidPng(size, theme) })
    files.set('icons/apple-touch-icon.png', { type: 'image/png', source: solidPng(180, theme) })
    icons = [
      { src: at('icons/icon.svg'), sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: at('icons/icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: at('icons/icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      // One colour edge to edge: safe to crop to any mask shape.
      { src: at('icons/icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ]
    touchIcon = 'icons/apple-touch-icon.png'
    workerIcon = 'icons/icon-192.png'
  }
  const shortcuts = (options.shortcuts ?? []).map((shortcut, index) => {
    const label = shortcut?.name?.trim()
    const url = shortcut?.url?.trim()
    if (!label) throw new Error(`pwa: shortcuts[${index}] needs a \`name\`.`)
    if (!url?.startsWith('/') || url.startsWith('//')) {
      throw new Error(`pwa: shortcuts[${index}].url must be a path inside the app, starting with "/" (got "${shortcut?.url}").`)
    }
    let icon
    if (shortcut.icon) {
      const own = ownPng(shortcut.icon, `shortcuts[${index}].icon`, root)
      const file = `icons/shortcut-${index}.png`
      files.set(file, { type: 'image/png', source: own.bytes })
      icon = [{ src: at(file), sizes: own.sizes, type: 'image/png' }]
    }
    return {
      name: label,
      ...(shortcut.shortName?.trim() ? { short_name: shortcut.shortName.trim() } : {}),
      url: `${base.replace(/\/$/, '')}${url}`,
      ...(icon ? { icons: icon } : {}),
    }
  })
  const shareTarget = shareTargetEntry(options.shareTarget, base)
  const manifest = {
    name,
    short_name: shortName,
    ...(options.description ? { description: options.description } : {}),
    start_url: base,
    scope: base,
    display: 'standalone',
    theme_color: theme,
    background_color: background,
    icons,
    ...(shortcuts.length ? { shortcuts } : {}),
    ...(shareTarget ? { share_target: shareTarget } : {}),
  }
  files.set('manifest.webmanifest', {
    type: 'application/manifest+json',
    source: `${JSON.stringify(manifest, null, 2)}\n`,
  })
  const worker = fs.readFileSync(WORKER_SOURCE, 'utf8').replace('__ICON__', at(workerIcon))
  files.set('push-sw.js', { type: 'text/javascript', source: worker })
  return {
    files,
    tags: [
      { tag: 'link', attrs: { rel: 'manifest', href: at('manifest.webmanifest') }, injectTo: 'head' },
      { tag: 'meta', attrs: { name: 'theme-color', content: theme }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'apple-touch-icon', href: at(touchIcon) }, injectTo: 'head' },
    ],
  }
}

/** @param {import('./index').PwaOptions} options */
export function pwa(options) {
  if (!options?.name?.trim()) throw new Error('pwa: `name` is required (the app as the Home Screen names it).')
  /** @type {ReturnType<typeof pwaFiles>} */
  let built
  return {
    name: 'ui-foundation:pwa',
    configResolved(config) {
      built = pwaFiles(options, config.base, config.root)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const base = server.config.base
        const url = (req.url ?? '').split('?')[0]
        const file = url.startsWith(base) ? built.files.get(url.slice(base.length)) : undefined
        if (!file) return next()
        res.setHeader('Content-Type', file.type)
        res.end(file.source)
      })
    },
    transformIndexHtml() {
      return built.tags
    },
    generateBundle() {
      for (const [fileName, file] of built.files) this.emitFile({ type: 'asset', fileName, source: file.source })
    },
  }
}

/**
 * The manifest's `share_target`: the OS share sheet offers the installed app
 * and opens `action` with the shared title, text and link in the query names
 * the app chose. GET only, so the app reads them like any other query.
 */
function shareTargetEntry(target, base) {
  if (target === undefined) return undefined
  const action = target?.action?.trim()
  if (!action?.startsWith('/') || action.startsWith('//')) {
    throw new Error(`pwa: shareTarget.action must be a path inside the app, starting with "/" (got "${target?.action}").`)
  }
  if (action.includes('?') || action.includes('#')) {
    throw new Error('pwa: shareTarget.action is a path alone; the shared values arrive in the query names from `params`.')
  }
  const params = {}
  for (const key of ['title', 'text', 'url']) {
    const value = target.params?.[key]
    if (value === undefined) continue
    if (typeof value !== 'string' || !/^[A-Za-z0-9_.-]+$/.test(value)) {
      throw new Error(`pwa: shareTarget.params.${key} must be a query name (letters, digits, "_", "-", "."; got "${value}").`)
    }
    params[key] = value
  }
  const extra = Object.keys(target.params ?? {}).filter((key) => !['title', 'text', 'url'].includes(key))
  if (extra.length) throw new Error(`pwa: shareTarget.params takes title, text and url only (got ${extra.join(', ')}).`)
  if (!Object.keys(params).length) throw new Error('pwa: shareTarget.params needs at least one of title, text and url.')
  if (new Set(Object.values(params)).size !== Object.keys(params).length) {
    throw new Error('pwa: shareTarget.params gives two values the same query name.')
  }
  return { action: `${base.replace(/\/$/, '')}${action}`, method: 'GET', params }
}
