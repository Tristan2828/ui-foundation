// styles/shadcn.css is shadcn's own Tailwind layer (shadcn/tailwind.css),
// copied so that shadcn, a CLI, is only a devDependency of the package and
// never reaches an app's production tree. This checks the copy is still the
// file the installed shadcn ships, under the header below.
//
//   node scripts/check-shadcn-css.mjs           fails if they differ
//   node scripts/check-shadcn-css.mjs --write   rewrites the copy (after bumping shadcn)
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(path.join(root, 'package.json'))
// shadcn exports ./tailwind.css (dist/tailwind.css) but not its package.json.
const upstreamFile = require.resolve('shadcn/tailwind.css')
const shadcnDir = path.resolve(path.dirname(upstreamFile), '..')
const { version } = JSON.parse(readFileSync(path.join(shadcnDir, 'package.json'), 'utf8'))
const upstream = readFileSync(upstreamFile, 'utf8').replace(/\r\n/g, '\n')
const target = path.join(root, 'styles', 'shadcn.css')

const HEADER = `/* shadcn's Tailwind layer (shadcn/tailwind.css): the data-* variants its
   primitives use, the accordion keyframes, and the scroll-fade and shimmer
   utilities. A copy, so the shadcn CLI is a devDependency of the package,
   never in an app's production tree. Below this comment is the file exactly
   as shadcn ${version} ships it; scripts/check-shadcn-css.mjs (in the
   package's verify:fast) fails when the installed shadcn's differs. Not
   edited by hand: after bumping shadcn, run that script with --write.

   MIT License. Copyright (c) 2023 shadcn. Permission is hereby granted,
   free of charge, to any person obtaining a copy of this software and
   associated documentation files (the "Software"), to deal in the Software
   without restriction, including without limitation the rights to use,
   copy, modify, merge, publish, distribute, sublicense, and/or sell copies
   of the Software, and to permit persons to whom the Software is furnished
   to do so, subject to the following conditions: The above copyright
   notice and this permission notice shall be included in all copies or
   substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS",
   WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
   LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
   PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
   HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN
   AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
   CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE. */

`
const expected = HEADER + upstream

if (process.argv.includes('--write')) {
  writeFileSync(target, expected)
  console.log(`check-shadcn-css: wrote styles/shadcn.css from shadcn ${version}`)
} else {
  let actual = ''
  try {
    actual = readFileSync(target, 'utf8').replace(/\r\n/g, '\n')
  } catch {
    // reported below
  }
  if (actual !== expected) {
    console.error(
      `check-shadcn-css: styles/shadcn.css is not shadcn ${version}'s dist/tailwind.css under its header. ` +
        'It is a copy, not edited by hand: run node scripts/check-shadcn-css.mjs --write.',
    )
    process.exit(1)
  }
  console.log(`check-shadcn-css: styles/shadcn.css is shadcn ${version}'s tailwind.css`)
}
