import { readFileSync } from 'node:fs'

// Every custom property a stylesheet of the package declares, following its
// local @imports (./x.css) in place; a package's import (tw-animate-css,
// Tailwind's) is skipped. Each key is the blocks it sits in, outermost
// first, then the property: `.dark[data-palette="graphite-silver"] | --chart-1`,
// `@media print >> :root:has(> body > [data-print-notes]) | --border`. Where a
// key is declared twice, the later value is kept, as the cascade keeps it.
export function customProperties(entry: URL): Map<string, string> {
  const css = inline(entry).replace(/\/\*[\s\S]*?\*\//g, '')
  const found = new Map<string, string>()
  const blocks: string[] = []
  let from = 0
  for (let i = 0; i < css.length; i++) {
    const ch = css[i]
    if (ch !== '{' && ch !== '}' && ch !== ';') continue
    const text = css.slice(from, i).replace(/\s+/g, ' ').trim()
    from = i + 1
    if (ch === '{') {
      blocks.push(text)
      continue
    }
    const declaration = /^(--[\w-]+)\s*:\s*([\s\S]*)$/.exec(text)
    if (declaration && blocks.length > 0) found.set(`${blocks.join(' >> ')} | ${declaration[1]}`, declaration[2].trim())
    if (ch === '}') blocks.pop()
  }
  return found
}

function inline(file: URL): string {
  return readFileSync(file, 'utf-8')
    .replaceAll('\r\n', '\n')
    .replace(/@import\s+"(\.\/[^"]+)"\s*;/g, (_, path: string) => inline(new URL(path, file)))
}

// The same map as a sorted plain object, for a snapshot or a diff.
export function sorted(map: Map<string, string>): Record<string, string> {
  return Object.fromEntries([...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}
