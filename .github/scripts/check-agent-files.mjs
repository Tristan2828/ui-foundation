// The root's .claude/ (this repo's own agent settings, hooks and skills)
// counts as docs to docs-only.sh: no build or test reads it, so a change
// there skips the suite. Agent sessions do read it, though, and a broken
// file breaks every session that starts here. This reads it the way they
// do, cheaply enough to run on every change, docs-only or not
// (verify.yml's checks job runs it before its docs-only skip):
//
// - every .json parses;
// - every hook command in settings.json that names a file in the repo
//   ($CLAUDE_PROJECT_DIR/...) names one git tracks, as executable;
// - every .sh parses (bash -n);
// - every skills/<name>/SKILL.md opens with front matter giving its name
//   (the folder's) and a description.
//
// Run from the repo root: node .github/scripts/check-agent-files.mjs
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const problems = []

// path -> mode, for the files git tracks under .claude/.
const tracked = new Map(
  execFileSync('git', ['ls-files', '-s', '--', '.claude'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [meta, path] = line.split('\t')
      return [path, meta.split(' ')[0]]
    }),
)
if (tracked.size === 0) problems.push('git lists no files under .claude/: run this from the repo root.')

const hookCommands = (settings) =>
  Object.values(settings.hooks ?? {})
    .flat()
    .flatMap((matcher) => matcher.hooks ?? [])
    .map((hook) => hook.command)
    .filter((command) => typeof command === 'string')

for (const [path, mode] of tracked) {
  const text = readFileSync(path, 'utf8')
  if (path.endsWith('.json')) {
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch (error) {
      problems.push(`${path} isn't valid JSON: ${error.message}`)
      continue
    }
    if (path === '.claude/settings.json') {
      for (const command of hookCommands(parsed)) {
        const match = /^"?\$\{?CLAUDE_PROJECT_DIR\}?\/([^\s"]+)/.exec(command)
        if (!match) continue
        const target = match[1]
        if (!tracked.has(target)) problems.push(`${path} runs ${target}, which git doesn't track.`)
        else if (tracked.get(target) !== '100755') problems.push(`${path} runs ${target}, which isn't executable (git update-index --chmod=+x ${target}).`)
      }
    }
  }
  if (path.endsWith('.sh')) {
    const result = spawnSync('bash', ['-n', path], { encoding: 'utf8' })
    if (result.status !== 0) problems.push(`${path} doesn't parse (bash -n): ${(result.stderr || result.error?.message || '').trim()}`)
  }
  const skill = /^\.claude\/skills\/([^/]+)\/SKILL\.md$/.exec(path)
  if (skill) {
    const front = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)
    const field = (name) => front && new RegExp(`^${name}:[ \\t]*(\\S.*)$`, 'm').exec(front[1])?.[1].trim()
    if (!front) problems.push(`${path} has no front matter (--- name, description ---).`)
    else {
      if (field('name') !== skill[1]) problems.push(`${path}'s name is ${JSON.stringify(field('name'))}, not its folder's, ${JSON.stringify(skill[1])}.`)
      if (!field('description')) problems.push(`${path} has no description.`)
    }
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`::error::${problem}`)
  process.exit(1)
}
console.log(`The root's agent files read: ${tracked.size} under .claude/.`)
