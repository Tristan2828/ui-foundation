// `emoji()` from `@tristan2828/ui-foundation/vite`: the pictures <Emoji>
// draws. An app's vite.config.ts:
//
//   import buildInfo, { emoji, pwa } from '@tristan2828/ui-foundation/vite'
//   plugins: [react(), tailwindcss(), buildInfo(), emoji()]
//
// Serves (in dev) and builds (into dist/) the package's emoji pictures at
// /assets/emoji-18.0/: one Noto SVG per emoji EmojiField offers, and their
// LICENSE. Under assets/ the reference backend serves them immutable
// (spa.py); the Emoji version in the folder's name makes that safe, since
// a new set is a new folder. A browser downloads only the pictures a page
// shows, each a few KB.
//
// The package ships the SVGs as one Brotli-packed file, emoji/pictures.json.br
// (about 6 MB, where the 1,900 files were 21 MB), and the plugin unpacks it
// in memory with Node's own zlib: an app's build holds the same files.
//
// The path is root-relative, as <Emoji> asks for it: apps are served at
// their own root.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

const HERE = path.dirname(fileURLToPath(import.meta.url))

/** The package's emoji/ folder, where scripts/gen-emoji.mjs writes the packed pictures and LICENSE. */
export const EMOJI_DIR = path.join(HERE, '..', 'emoji')

/** Where <Emoji> asks for them (src/components/app/emoji.tsx's EMOJI_ASSET_PATH), without the leading slash. */
export const EMOJI_ASSET_DIR = 'assets/emoji-18.0'

/** The packed pictures' file name in the emoji/ folder. */
export const EMOJI_PACK = 'pictures.json.br'

/** SVGs by file name → the packed file's bytes: their JSON, Brotli-compressed. */
export function packEmoji(pictures) {
  const json = Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(pictures).sort(([a], [b]) => (a < b ? -1 : 1)))))
  return zlib.brotliCompressSync(json, {
    params: {
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
      [zlib.constants.BROTLI_PARAM_QUALITY]: 9,
      [zlib.constants.BROTLI_PARAM_LGWIN]: 22,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: json.length,
    },
  })
}

const read = new Map()

/** Every file the plugin serves and emits, by name: the SVGs from the packed file, and LICENSE. Read once per folder. */
export function emojiAssets(dir = EMOJI_DIR) {
  const cached = read.get(dir)
  if (cached) return cached
  const packed = path.join(dir, EMOJI_PACK)
  if (!fs.existsSync(packed)) throw new Error(`emoji: no pictures at ${packed}. Run \`npm run gen:emoji\` in the package.`)
  const pictures = JSON.parse(zlib.brotliDecompressSync(fs.readFileSync(packed)).toString('utf8'))
  const files = new Map()
  for (const name of Object.keys(pictures).sort()) {
    if (name.endsWith('.svg') && !name.includes('/') && !name.includes('\\')) files.set(name, Buffer.from(pictures[name], 'utf8'))
  }
  const license = path.join(dir, 'LICENSE')
  if (fs.existsSync(license)) files.set('LICENSE', fs.readFileSync(license))
  read.set(dir, files)
  return files
}

/** Every file the plugin serves and emits: the SVGs and LICENSE, by name. */
export function emojiFiles(dir = EMOJI_DIR) {
  return [...emojiAssets(dir).keys()]
}

const TYPES = { '.svg': 'image/svg+xml', '': 'text/plain; charset=utf-8' }

/** @param {{ dir?: string }} [options] `dir` is for tests: another folder holding a packed file. */
export function emoji(options = {}) {
  const dir = options.dir ?? EMOJI_DIR
  const prefix = `/${EMOJI_ASSET_DIR}/`
  return {
    name: 'ui-foundation:emoji',
    configureServer(server) {
      const files = emojiAssets(dir)
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0]
        if (!url.startsWith(prefix)) return next()
        const name = decodeURIComponent(url.slice(prefix.length))
        const file = files.get(name)
        if (!file) {
          res.statusCode = 404
          res.end()
          return
        }
        res.setHeader('Content-Type', TYPES[path.extname(name)] ?? 'application/octet-stream')
        res.end(file)
      })
    },
    generateBundle() {
      for (const [name, source] of emojiAssets(dir)) {
        this.emitFile({ type: 'asset', fileName: `${EMOJI_ASSET_DIR}/${name}`, source })
      }
    },
  }
}
