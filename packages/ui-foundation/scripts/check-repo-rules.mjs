// The repo's written rules that no other check holds (the repo's AGENTS.md
// and docs/ARCHITECTURE.md), each checked here in verify:fast:
//
// - Every spec in e2e/ is in playwright.harness.config.ts's testMatch, and
//   every name there is a spec: a spec left out never runs, and nothing
//   says so.
// - The template's tool pins (template/deps-allowlist.json `tools`) are the
//   versions the package and the template install, and the version every
//   `<tool>@<version>` in the repo's docs names.
// - The template's range on the package takes the package's own version
//   (otherwise npm installs the registry's copy in place of the workspace),
//   and the backend package carries the same version as the npm package.
// - No tool runs at `@latest` anywhere in the repo.
//
//   node scripts/check-repo-rules.mjs
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
const PACKAGE_DIR = path.join(ROOT, 'packages/ui-foundation')
const TEMPLATE_DIR = path.join(ROOT, 'template')
const read = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const json = (file) => JSON.parse(read(file))
const problems = []

// ------------------------------------------------- specs in testMatch

const harnessConfig = read(path.join(PACKAGE_DIR, 'playwright.harness.config.ts'))
const listed = new Set([...harnessConfig.matchAll(/'([\w.-]+\.spec\.ts)'/g)].map((match) => match[1]))
const specs = readdirSync(path.join(PACKAGE_DIR, 'e2e')).filter((file) => file.endsWith('.spec.ts'))
for (const spec of specs.filter((spec) => !listed.has(spec))) {
  problems.push(`e2e/${spec} is not in playwright.harness.config.ts's testMatch, so it never runs. Add it there.`)
}
for (const name of [...listed].filter((name) => !specs.includes(name))) {
  problems.push(`playwright.harness.config.ts names ${name}, which isn't in e2e/.`)
}

// ---------------------------------------------------------- tool pins

const tools = Object.entries(json(path.join(TEMPLATE_DIR, 'deps-allowlist.json')).tools).filter(([name]) => name !== '$comment')
const baseVersion = (range) => range.replace(/^[\^~=]/, '')
for (const [where, file] of [
  ['packages/ui-foundation/package.json', path.join(PACKAGE_DIR, 'package.json')],
  ['template/package.json', path.join(TEMPLATE_DIR, 'package.json')],
]) {
  const pkg = json(file)
  for (const [tool, pin] of tools) {
    const range = pkg.devDependencies?.[tool] ?? pkg.dependencies?.[tool]
    if (range !== undefined && baseVersion(range) !== pin) {
      problems.push(`${where} installs ${tool} ${range}; template/deps-allowlist.json pins ${pin}. Move them together.`)
    }
  }
}

const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' })
  .split('\0')
  .filter((file) => /\.(md|json|ts|tsx|mjs|js|sh|yml|yaml|toml|py)$/.test(file))
  // History, and the lock file's own resolved versions.
  .filter((file) => !/(^|\/)CHANGELOG\.md$/.test(file) && !file.endsWith('package-lock.json'))
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
for (const file of tracked) {
  let text
  try {
    text = read(path.join(ROOT, file))
  } catch {
    continue // Deleted in the working tree.
  }
  const lines = text.split('\n')
  lines.forEach((line, index) => {
    for (const [tool, pin] of tools) {
      for (const match of line.matchAll(new RegExp(`(?<![\\w/-])${escape(tool)}@(\\d[\\w.-]*)`, 'g'))) {
        if (match[1] !== pin) problems.push(`${file}:${index + 1}: names ${tool}@${match[1]}; the pin is ${pin}.`)
      }
    }
    // A tool name followed by `@latest`: the tool at whatever
    // version is newest that day. The rule's own wording ("never `@latest`")
    // names no tool and passes.
    if (/[\w/-]@latest\b/.test(line)) problems.push(`${file}:${index + 1}: runs a tool at @latest; give the pinned version.`)
  })
}

// ------------------------------------------------------ one version

const packageVersion = json(path.join(PACKAGE_DIR, 'package.json')).version
const templateRange = json(path.join(TEMPLATE_DIR, 'package.json')).dependencies['@tristan2828/ui-foundation']
const caret = /^\^(\d+)\.(\d+)\.(\d+)$/.exec(templateRange ?? '')
const [major, minor, patch] = packageVersion.split('.').map(Number)
const takes =
  caret &&
  Number(caret[1]) === major &&
  (minor > Number(caret[2]) || (minor === Number(caret[2]) && patch >= Number(caret[3])))
if (!takes) {
  problems.push(
    `template/package.json's range on the package, ${templateRange}, doesn't take the package's ${packageVersion}: npm would install the registry's copy in place of the workspace. Make it ^${major}.0.0.`,
  )
}
const backendVersion = /^version = "(.+)"$/m.exec(read(path.join(ROOT, 'packages/backend-foundation/pyproject.toml')))?.[1]
if (backendVersion !== packageVersion) {
  problems.push(`packages/backend-foundation/pyproject.toml is ${backendVersion}; the npm package is ${packageVersion}. One version names both.`)
}

if (problems.length > 0) {
  console.error(problems.map((problem) => `check-repo-rules: ${problem}`).join('\n'))
  process.exit(1)
}
console.log(
  `check-repo-rules: ${specs.length} specs all in testMatch; ${tools.length} tool pins match; no @latest; ${packageVersion} throughout`,
)
