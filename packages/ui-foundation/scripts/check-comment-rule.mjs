// The comment rule (the repo's AGENTS.md, "The rules"): no release tags,
// issue or PR numbers, review or finding IDs, or dates in a code comment
// or anywhere in the shipped conventions. git blame and CHANGELOG.md hold
// those. Reads every tracked file of the repo, not only the package's.
//
//   node scripts/check-comment-rule.mjs            fail on a match not in the baseline (verify:fast)
//   node scripts/check-comment-rule.mjs --update   rewrite the baseline to what is there now
//
// The baseline (comment-rule-baseline.txt) lists the matches that were
// there when the check came in, as "<file>\t<the line, trimmed>". A line
// listed there passes; any other match fails. Fixing a listed line fails
// too, until its entry is removed, so the baseline only shrinks: run
// --update after fixing one, never to let a new one in.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
const BASELINE = path.join(import.meta.dirname, 'comment-rule-baseline.txt')

// What the rule forbids, each with the name a failure reports. Narrow on
// purpose: a contrast ratio ("4.47:1"), a size or an example date in a
// comment ("a range such as `2026-11-01..2026-11-30`") is fine.
const V = String.raw`v?[3-9]\.\d{1,3}(?:\.\d{1,3})?`
const NOT_A_NUMBER = String.raw`(?![\d.]|:\d|\s*(?:px|rem|em|ms|s|x|%)\b)`
const PATTERNS = [
  // "(4.145)", "(4.63.2, ...", "(4.95 to 4.118)", "since 4.98", "4.152's",
  // "added in 6.25"
  ['release tag', new RegExp(String.raw`\(${V}(?:\s+to\s+${V})?[),]`)],
  ['release tag', new RegExp(String.raw`\b(?:since|before|after|until|as of)\s+${V}${NOT_A_NUMBER}`, 'i')],
  ['release tag', new RegExp(String.raw`\b${V}'s\b`)],
  ['release tag', new RegExp(String.raw`\b(?:added|shipped|released|changed|introduced|fixed|new)\s+in\s+${V}${NOT_A_NUMBER}`, 'i')],
  // "#231", "issue 231", "PR 664"; not a colour such as #000 or #333
  ['issue or PR number', /(?<![\w&/#])#(?!(\d)\1{2}\b)[1-9]\d{1,4}\b(?![\w-])/],
  ['issue or PR number', /\b(?:issue|PR|pull request)\s+[1-9]\d{1,4}\b/i],
  // "the Board review I5", "(review F11)", "F6 of the 2026-11-17 review"
  ['review or finding ID', /\b(?:review|finding)(?:'s)?\s+(?:[A-Z]{1,2}\d{1,3}|\d{1,3}[A-Z])\b/],
  ['review or finding ID', /\b[A-Z]\d{1,3} of the\b.*\breview\b/],
  // a decision's or a measurement's date: "(2026-12-04)", "the 2026-11-17
  // review", "the developer, 2026-11-17", "picked 2026-11-18"
  ['date', /\b20\d\d-[01]\d-[0-3]\d(?:\)| review\b)/],
  ['date', /\b(?:review(?:ed)?|decided|picked|seen|found|measured|developer,)\D{0,24}\b20\d\d-[01]\d-[0-3]\d\b/],
]

// A GitHub Action pinned to a commit names its tag in a comment, by design.
const ACTION_PIN = /uses:\s*\S+@[0-9a-f]{40}\s+#/

// Comments in a code file, as [line number, text]. A string holding "//"
// or "#" can be read as one; the baseline absorbs those that exist.
const SLASH = /\.(?:[cm]?[jt]sx?|css|scss)$/
const HASH = /\.(?:py|sh|ya?ml|toml|cfg|ini)$|(?:^|\/)(?:Dockerfile|\.gitignore|\.dockerignore)$/
const CONVENTIONS = 'packages/ui-foundation/conventions/'

function comments(file, text) {
  const out = []
  const lines = text.split(/\r?\n/)
  if (file.startsWith(CONVENTIONS) && !SLASH.test(file) && !HASH.test(file)) {
    lines.forEach((line, i) => out.push([i + 1, line]))
    return out
  }
  if (SLASH.test(file)) {
    let block = false
    lines.forEach((line, i) => {
      let rest = line
      let found = ''
      while (rest.length) {
        if (block) {
          const end = rest.indexOf('*/')
          found += ' ' + (end === -1 ? rest : rest.slice(0, end))
          if (end === -1) break
          block = false
          rest = rest.slice(end + 2)
          continue
        }
        const m = /(^|[\s;,({[])(\/\/|\/\*)/.exec(rest)
        if (!m) break
        const at = m.index + m[1].length
        if (m[2] === '//') {
          found += ' ' + rest.slice(at + 2)
          break
        }
        block = true
        rest = rest.slice(at + 2)
      }
      if (found.trim()) out.push([i + 1, found])
    })
    return out
  }
  if (HASH.test(file)) {
    lines.forEach((line, i) => {
      const m = /(?:^|\s)#(?!!)(.*)$/.exec(line)
      if (m) out.push([i + 1, m[1]])
    })
  }
  return out
}

// Generated or vendored, so no one writes their comments; and this file,
// whose comments are the patterns' examples.
const SKIP = [
  /^packages\/ui-foundation\/scripts\/check-comment-rule\.mjs$/,
  /(^|\/)node_modules\//,
  /package-lock\.json$/,
  /^packages\/ui-foundation\/src\/api\/schema\.ts$/,
  /^template\/src\/api\/schema\.d\.ts$/,
  /^packages\/ui-foundation\/src\/components\/ui\//,
  /^packages\/ui-foundation\/src\/emoji\//,
  /\.min\.js$/,
]

const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\0')
  .filter((f) => f && !SKIP.some((re) => re.test(f)))
  .filter((f) => SLASH.test(f) || HASH.test(f) || (f.startsWith(CONVENTIONS) && f.endsWith('.md')))

const found = []
for (const file of files) {
  let text
  try {
    text = readFileSync(path.join(ROOT, file), 'utf8')
  } catch {
    continue
  }
  const lines = text.split(/\r?\n/)
  for (const [n, comment] of comments(file, text)) {
    if (ACTION_PIN.test(lines[n - 1])) continue
    const kinds = PATTERNS.filter(([, re]) => re.test(comment)).map(([kind]) => kind)
    if (kinds.length) found.push({ file, n, line: lines[n - 1].trim(), kinds: [...new Set(kinds)] })
  }
}

const key = (f) => `${f.file}\t${f.line}`

if (process.argv.includes('--update')) {
  const keys = [...new Set(found.map(key))].sort()
  writeFileSync(BASELINE, keys.join('\n') + '\n')
  console.log(`comment rule: baseline rewritten, ${keys.length} lines`)
  process.exit(0)
}

const baseline = new Set(
  readFileSync(BASELINE, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean),
)
const fresh = found.filter((f) => !baseline.has(key(f)))
const seen = new Set(found.map(key))
const stale = [...baseline].filter((k) => !seen.has(k))

for (const f of fresh) {
  console.error(`${f.file}:${f.n}: ${f.kinds.join(', ')} in a comment: ${f.line}`)
}
if (fresh.length) {
  console.error(
    `\nThe comment rule (AGENTS.md "The rules"): no release tags, issue or PR numbers, review IDs or dates in a code comment or in conventions/. Say what is true now; git blame and CHANGELOG.md keep the history.`,
  )
}
if (stale.length) {
  console.error(`\nNo longer in the code, so remove from scripts/comment-rule-baseline.txt (or run with --update):`)
  for (const k of stale) console.error(`  ${k.replace('\t', ': ')}`)
}
if (fresh.length || stale.length) process.exit(1)
console.log(`comment rule: no new matches (${baseline.size} in the baseline)`)
