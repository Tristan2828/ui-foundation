// The package's tokens as one text: styles/theme.css with every palette's
// file (styles/palettes/) folded in, in styles.css's order. Each palette's
// :root primitives go inside theme.css's :root block, where its "Palette
// primitives" comment points to them, and its other blocks after the
// file, so a reader that looks for a token in :root, or for a palette's
// block by its selector, finds it as styles.css declares it.
// pwa() reads its colours through it, and so do the token tests.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const STYLES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'styles')

/** The palette files, the section accents' last, in the order styles.css (styles/index.css) imports them. */
export const PALETTE_FILES = ['graphite', 'graphite-periwinkle', 'graphite-amber', 'graphite-silver', 'graphite-green', 'palm-lcd', 'accent-red']

const read = (file) => fs.readFileSync(path.join(STYLES, file), 'utf8').replaceAll('\r\n', '\n')

/** theme.css with the palettes' files folded in. */
export function readThemeCss() {
  const theme = read('theme.css')
  const pointer = theme.indexOf('* Palette primitives:', theme.indexOf(':root {'))
  const at = theme.indexOf('*/\n', pointer) + '*/'.length
  if (pointer === -1 || at < pointer) throw new Error('theme-css: theme.css has no "Palette primitives:" comment in :root.')
  const primitives = []
  const blocks = []
  for (const name of PALETTE_FILES) {
    const css = read(`palettes/${name}.css`)
    const start = css.indexOf(':root {')
    const end = css.indexOf('\n}', start)
    if (start === -1 || end === -1) throw new Error(`theme-css: palettes/${name}.css has no :root block.`)
    primitives.push(css.slice(start + ':root {'.length, end))
    blocks.push(css.slice(0, start) + css.slice(end + '\n}'.length))
  }
  return theme.slice(0, at) + primitives.join('\n') + theme.slice(at) + '\n' + blocks.join('\n')
}
