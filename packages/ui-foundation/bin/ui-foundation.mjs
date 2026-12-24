#!/usr/bin/env node
// The `ui-foundation` command, run from an app's root:
//
//   ui-foundation sync [--check]
//     Writes the foundation's conventions into the app: the rules block in
//     AGENTS.md, docs/foundation/ (the entity playbook and design docs), and
//     the agent files (.claude/, .codex/). --check writes nothing and fails
//     if any of them differ from this installed version, which is how
//     `verify` catches a package upgrade that skipped `sync`, or a synced
//     file edited in the app.
//
//   ui-foundation check-contract [openapi.yaml]
//     Fails unless the app's spec contains the foundation's part of the
//     contract (auth paths, error envelopes) unchanged — the part the
//     package's own code calls.
//
//   ui-foundation check-deps [--allowlist deps-allowlist.json]
//     Fails if package.json names a dependency the allowlist doesn't, or a
//     script runs a tool at `@latest`.
//
//   ui-foundation check-lint-disables
//     Fails if a comment in src/, tests/ or e2e/ switches off one of the
//     Hard Rules' lint rules, or every rule at once. A disable comment for
//     any other rule, with its reason, is fine.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { load as loadYaml } from 'js-yaml'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PACKAGE = JSON.parse(readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'))
const APP_ROOT = process.cwd()

const read = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const fail = (message) => {
  console.error(message)
  process.exit(1)
}

// ---------------------------------------------------------------- sync

const BLOCK_START = '<!-- ui-foundation:start'
const BLOCK_END = '<!-- ui-foundation:end -->'
const BLOCK_HEADER = `${BLOCK_START} — synced from ${PACKAGE.name} by \`npx ui-foundation sync\`. Don't edit inside this block: your app's own notes go below it, and a change to the rules belongs in the foundation. -->`

// docs/foundation/ belongs to sync entirely: files the package no longer
// ships are removed from it. Everything else is written file by file.
const DOCS_DIR = 'docs/foundation'

function syncedFiles() {
  const conventions = path.join(PACKAGE_ROOT, 'conventions')
  const files = new Map()
  for (const doc of readdirSync(path.join(conventions, 'docs'))) {
    files.set(`${DOCS_DIR}/${doc}`, read(path.join(conventions, 'docs', doc)))
  }
  const skill = read(path.join(conventions, 'agents/skills/new-entity/SKILL.md'))
  files.set('.claude/skills/new-entity/SKILL.md', skill)
  files.set('.codex/skills/new-entity/SKILL.md', skill)
  files.set('.claude/agents/spec-tester.md', read(path.join(conventions, 'agents/spec-tester.md')))
  files.set('.claude/hooks/deny-impl-read.mjs', read(path.join(conventions, 'agents/deny-impl-read.mjs')))
  return files
}

function agentsBlock() {
  const rules = read(path.join(PACKAGE_ROOT, 'conventions/AGENTS.md')).trimEnd()
  return `${BLOCK_HEADER}\n\n${rules}\n\n${BLOCK_END}`
}

// The app's AGENTS.md with the block replaced (or added, above the app's
// own content, when an older app has none yet).
function agentsMdWithBlock(current) {
  const block = agentsBlock()
  if (current === null) {
    return `${block}\n\n## This app\n\nWhat this app is, and anything an agent needs that the rules above don't cover.\n`
  }
  const start = current.indexOf(BLOCK_START)
  const end = current.indexOf(BLOCK_END)
  if (start === -1 || end === -1) return `${block}\n\n${current.trimStart()}`
  return current.slice(0, start) + block + current.slice(end + BLOCK_END.length)
}

function sync({ check }) {
  const problems = []
  const write = (relative, content) => {
    const target = path.join(APP_ROOT, relative)
    const current = existsSync(target) ? read(target) : null
    if (current === content) return
    if (check) {
      problems.push(`${current === null ? 'missing' : 'differs'}: ${relative}`)
      return
    }
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, content)
    console.log(`sync: wrote ${relative}`)
  }

  const files = syncedFiles()
  for (const [relative, content] of files) write(relative, content)

  const docsDir = path.join(APP_ROOT, DOCS_DIR)
  if (existsSync(docsDir)) {
    for (const file of readdirSync(docsDir)) {
      const relative = `${DOCS_DIR}/${file}`
      if (files.has(relative)) continue
      if (check) problems.push(`no longer shipped: ${relative}`)
      else {
        rmSync(path.join(docsDir, file), { recursive: true })
        console.log(`sync: removed ${relative}`)
      }
    }
  }

  const agentsPath = path.join(APP_ROOT, 'AGENTS.md')
  const agents = existsSync(agentsPath) ? read(agentsPath) : null
  if (check && agents !== null && !agents.includes(BLOCK_START)) {
    problems.push('AGENTS.md has no ui-foundation block')
  } else {
    write('AGENTS.md', agentsMdWithBlock(agents))
  }
  if (agents !== null && !agents.includes(BLOCK_START) && !check) {
    console.log(
      'sync: AGENTS.md had no foundation block; added one at the top. Delete any older copy of the foundation rules below it.',
    )
  }

  // Claude Code reads CLAUDE.md, which imports AGENTS.md. Created once;
  // the app may add to it.
  if (!existsSync(path.join(APP_ROOT, 'CLAUDE.md'))) {
    if (check) problems.push('missing: CLAUDE.md')
    else write('CLAUDE.md', '@AGENTS.md\n')
  }

  if (check) {
    if (problems.length > 0) {
      fail(
        [
          `sync --check: the app's conventions don't match ${PACKAGE.name}@${PACKAGE.version}:`,
          ...problems.map((problem) => `  ${problem}`),
          'Run `npx ui-foundation sync`. If a synced file was edited on purpose, that change belongs in the foundation — raise it there; the next sync overwrites it here.',
        ].join('\n'),
      )
    }
    console.log(`sync --check: conventions match ${PACKAGE.name}@${PACKAGE.version}`)
  } else {
    console.log(`sync: conventions match ${PACKAGE.name}@${PACKAGE.version}`)
  }
}

// ---------------------------------------------------------- check-contract

// Wording may differ between the app's spec and the foundation's; shapes may not.
const IGNORED_KEYS = new Set(['description', 'summary', 'example', 'examples', 'tags', 'x-optional', 'x-earlier-patterns'])

function normalise(value) {
  if (Array.isArray(value)) return value.map(normalise)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .filter((key) => !IGNORED_KEYS.has(key))
        .sort()
        .map((key) => [key, normalise(value[key])]),
    )
  }
  return value
}

const same = (a, b) => JSON.stringify(normalise(a)) === JSON.stringify(normalise(b))

// A pattern the foundation widened keeps the ones before it
// (`x-earlier-patterns`, Recurrence's rule), and an app's copy
// with an earlier one still matches: it allows less, so the package reads
// everything it can hold, and the app copies the new one when it wants
// what that allows. The nth earlier version takes every such node's nth.
function withEarlierPattern(value, nth) {
  if (Array.isArray(value)) return value.map((each) => withEarlierPattern(each, nth))
  if (!value || typeof value !== 'object') return value
  const out = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, withEarlierPattern(child, nth)]))
  const earlier = value['x-earlier-patterns']
  if (Array.isArray(earlier) && nth < earlier.length) out.pattern = earlier[nth]
  return out
}

function earlierCount(value) {
  if (Array.isArray(value)) return Math.max(0, ...value.map(earlierCount))
  if (!value || typeof value !== 'object') return 0
  const own = Array.isArray(value['x-earlier-patterns']) ? value['x-earlier-patterns'].length : 0
  return Math.max(own, ...Object.values(value).map(earlierCount))
}

const matches = (app, foundation) =>
  same(app, foundation) ||
  Array.from({ length: earlierCount(foundation) }, (_, nth) => withEarlierPattern(foundation, nth)).some((earlier) => same(app, earlier))

// Every component a value reaches through $refs, following refs inside the
// components themselves, as 'section/name' keys.
function reachableComponents(roots, components) {
  const found = new Set()
  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk)
    if (!value || typeof value !== 'object') return
    for (const [key, child] of Object.entries(value)) {
      const match = key === '$ref' && typeof child === 'string' && child.match(/^#\/components\/([^/]+)\/([^/]+)/)
      if (match) {
        const id = `${match[1]}/${match[2]}`
        if (!found.has(id)) {
          found.add(id)
          walk(components[match[1]]?.[match[2]])
        }
      } else {
        walk(child)
      }
    }
  }
  roots.forEach(walk)
  return found
}

// Components reachable from optional paths the app leaves out, and from no
// path it must (or does) have.
function optionalOnlyComponents(foundation, appHasPath) {
  const required = []
  const omitted = []
  for (const [route, item] of Object.entries(foundation.paths)) {
    ;(item['x-optional'] && !appHasPath(route) ? omitted : required).push(item)
  }
  const requiredIds = reachableComponents(required, foundation.components)
  return new Set([...reachableComponents(omitted, foundation.components)].filter((id) => !requiredIds.has(id)))
}

function checkContract(specPath) {
  const target = path.resolve(APP_ROOT, specPath)
  if (!existsSync(target)) fail(`check-contract: no ${specPath} here`)
  const app = loadYaml(read(target))
  const foundation = loadYaml(read(path.join(PACKAGE_ROOT, 'openapi/foundation.yaml')))
  const problems = []

  for (const [route, item] of Object.entries(foundation.paths)) {
    const appItem = app.paths?.[route]
    if (appItem === undefined) {
      if (!item['x-optional']) problems.push(`missing path ${route}`)
    } else if (!matches(appItem, item)) {
      problems.push(`path ${route} differs`)
    }
  }
  // A component only an omitted optional path uses may be left out with it
  // (RegisterRequest, when there's no /auth/register). Computed from the
  // refs, so a future optional path can't forget to mark its schemas.
  const optionalOnly = optionalOnlyComponents(foundation, (route) => app.paths?.[route] !== undefined)
  for (const [section, entries] of Object.entries(foundation.components)) {
    for (const [name, entry] of Object.entries(entries)) {
      const appEntry = app.components?.[section]?.[name]
      if (appEntry === undefined) {
        // A component marked x-optional (Recurrence) is one an app's own
        // schemas may reference; no path here needs it.
        if (!entry['x-optional'] && !optionalOnly.has(`${section}/${name}`)) {
          problems.push(`missing components.${section}.${name}`)
        }
      } else if (!matches(appEntry, entry)) {
        problems.push(`components.${section}.${name} differs`)
      }
    }
  }

  if (problems.length > 0) {
    fail(
      [
        `check-contract: ${specPath} doesn't contain ${PACKAGE.name}'s part of the contract unchanged:`,
        ...problems.map((problem) => `  ${problem}`),
        `The package's auth and error handling call exactly these shapes. Copy them from node_modules/${PACKAGE.name}/openapi/foundation.yaml (wording may differ, shapes may not).`,
      ].join('\n'),
    )
  }
  console.log(`check-contract: ${specPath} contains the foundation contract`)
}

// -------------------------------------------------------------- check-deps

// A version from the npm registry: a semver range ("^1.2.3", "~6.0.3",
// ">=7 <11.0.1", "1.x"). Not an alias ("npm:other@1"), a git or URL spec, a
// path ("file:", "link:") or a dist-tag ("latest"): each installs something
// other than the allowlisted name at a version, so the name check alone
// would wave it through. "$name" in overrides means "the version the root
// declares", which is a range too.
const REGISTRY_RANGE = /^[0-9A-Za-z.*^~<>=|+\- ]+$/
const isRegistryRange = (spec) => typeof spec === 'string' && REGISTRY_RANGE.test(spec) && /\d/.test(spec)
// The one exception: this package from a tarball `npm pack` built
// (scripts/create-app.sh's FOUNDATION_TARBALL, as the repo's consume test
// installs it), never another package and never a folder.
const isOwnTarball = (name, spec) =>
  name === PACKAGE.name && typeof spec === 'string' && /^file:.+\.tgz$/.test(spec)

// Every version spec in `overrides`, which nests: { "a": "1", "b": { ".": "2", "c": "3" } }.
function overrideSpecs(overrides, at = 'overrides') {
  return Object.entries(overrides ?? {}).flatMap(([key, value]) =>
    typeof value === 'string' ? [[`${at}.${key}`, value]] : overrideSpecs(value, `${at}.${key}`),
  )
}

function checkDeps(allowlistPath, packagePath) {
  const allowlistFile = path.resolve(APP_ROOT, allowlistPath)
  const packageFile = path.resolve(APP_ROOT, packagePath)
  if (!existsSync(allowlistFile)) fail(`check-deps: no ${allowlistPath} here`)
  if (!existsSync(packageFile)) fail(`check-deps: no ${packagePath} here`)
  const allowlist = JSON.parse(read(allowlistFile))
  const allowed = new Set([...allowlist.dependencies, ...allowlist.devDependencies])
  const pkg = JSON.parse(read(packageFile))
  const fields = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']
  const entries = fields.flatMap((field) => Object.entries(pkg[field] ?? {}).map(([name, spec]) => [field, name, spec]))
  const bundled = pkg.bundleDependencies ?? pkg.bundledDependencies
  const declared = new Set([...entries.map(([, name]) => name), ...(Array.isArray(bundled) ? bundled : [])])

  const problems = [
    ...[...declared]
      .filter((name) => !allowed.has(name))
      .map((name) => `"${name}" is not in ${allowlistPath}. If it is needed, write the case in docs/BLOCKERS.md and stop.`),
    ...entries
      .filter(([, name, spec]) => !isRegistryRange(spec) && !isOwnTarball(name, spec))
      .map(
        ([field, name, spec]) =>
          `${field}."${name}" is ${JSON.stringify(spec)}: give a version range from the npm registry, not an alias, a git or URL spec, a path or a tag.`,
      ),
    ...overrideSpecs(pkg.overrides)
      .filter(([, spec]) => !isRegistryRange(spec) && !/^\$[\w@/.-]+$/.test(spec))
      .map(
        ([where, spec]) =>
          `${where} is ${JSON.stringify(spec)}: an override gives a version range from the npm registry (or "$name"), not an alias, a git or URL spec, a path or a tag.`,
      ),
    ...Object.entries(pkg.scripts ?? {})
      .filter(([, script]) => /[\w@/.-]@latest\b/.test(script))
      .map(([name, script]) => `scripts."${name}" runs ${JSON.stringify(script)}: give the tool's exact version (deps-allowlist.json's \`tools\`), never @latest.`),
  ]
  if (problems.length > 0) fail(problems.map((problem) => `check-deps: ${packagePath}: ${problem}`).join('\n'))
  console.log(`check-deps: all ${declared.size} declared dependencies in ${packagePath} are allowlisted registry versions`)
}

// ---------------------------------------------------- check-lint-disables

// The rules that carry the Hard Rules (eslint/index.js): the token and
// no-fetch rules, the import boundaries (the walls between an app's modules
// with them), kebab-case file names and TanStack Query's. A comment that switches one off, or names no rule and
// so switches off every rule, is refused; the check is right.
const HARD_RULE_LINT = [/^no-restricted-syntax$/, /^no-restricted-imports$/, /^ui-foundation\/module-walls$/, /^check-file\//, /^@tanstack\/query\//]
const LINT_DIRS = ['src', 'tests', 'e2e']
const LINT_FILE = /\.(ts|tsx|js|jsx|mjs|cjs)$/
// `// eslint-disable-next-line a, b -- why`, `/* eslint-disable */`, and an
// inline config `/* eslint no-restricted-syntax: "off" */`.
const DISABLE_COMMENT = /\/\/\s*(eslint-disable(?:-next-line|-line)?)\b([^\n]*)|\/\*\s*(eslint-disable(?:-next-line|-line)?|eslint)\s([\s\S]*?)\*\//g

function sourceFiles(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules' || entry.name === 'dist') return []
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return LINT_FILE.test(entry.name) ? [full] : []
  })
}

function checkLintDisables() {
  const problems = []
  let checked = 0
  for (const file of LINT_DIRS.flatMap((dir) => sourceFiles(path.join(APP_ROOT, dir)))) {
    checked++
    const text = read(file)
    for (const match of text.matchAll(DISABLE_COMMENT)) {
      const kind = match[1] ?? match[3]
      const body = (match[2] ?? match[4]).split(/\s--\s/)[0].trim()
      const where = `${path.relative(APP_ROOT, file).replace(/\\/g, '/')}:${text.slice(0, match.index).split('\n').length}`
      if (kind === 'eslint') {
        // An inline config: `rule: "off"` (or 0) for any rule it names.
        for (const [, rule, level] of body.matchAll(/([@\w/-]+)\s*:\s*\[?\s*["']?(off|0)\b/g)) {
          if (HARD_RULE_LINT.some((pattern) => pattern.test(rule))) problems.push(`${where}: switches off ${rule} (${level}), a Hard Rule's check`)
        }
        continue
      }
      const rules = body.split(',').map((rule) => rule.trim()).filter(Boolean)
      if (rules.length === 0) {
        problems.push(`${where}: \`${kind}\` with no rule switches off every rule, the Hard Rules' with them; name the rule and say why`)
        continue
      }
      for (const rule of rules.filter((rule) => HARD_RULE_LINT.some((pattern) => pattern.test(rule)))) {
        problems.push(`${where}: \`${kind} ${rule}\` switches off a Hard Rule's check. If you hit it, the check is right (AGENTS.md "Hard Rules")`)
      }
    }
  }
  if (problems.length > 0) fail(problems.map((problem) => `check-lint-disables: ${problem}`).join('\n'))
  console.log(`check-lint-disables: no comment in ${checked} files switches off a Hard Rule's lint`)
}

// ------------------------------------------------------------------- main

const [command, ...args] = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(name)
  return index === -1 ? fallback : args[index + 1]
}

switch (command) {
  case 'sync':
    sync({ check: args.includes('--check') })
    break
  case 'check-contract':
    checkContract(args.find((arg) => !arg.startsWith('--')) ?? 'openapi.yaml')
    break
  case 'check-deps':
    checkDeps(option('--allowlist', 'deps-allowlist.json'), option('--package', 'package.json'))
    break
  case 'check-lint-disables':
    checkLintDisables()
    break
  case '--version':
    console.log(PACKAGE.version)
    break
  default:
    fail('usage: ui-foundation <sync [--check] | check-contract [openapi.yaml] | check-deps [--allowlist file] [--package file] | check-lint-disables | --version>')
}
