// The lint rule that keeps an app's modules apart
// (`uiFoundation({ moduleWalls: { dir, entries, importers } })`): a module
// never imports from another; with `entries`, a file outside imports one
// only through those files; with `importers`, only the listed files outside
// may. Each case is linted by the app config itself, as an app runs it.
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Linter, type Rule } from 'eslint'
import { afterEach, describe, expect, it } from 'vitest'
import uiFoundation, { MODULE_WALLS_RULE, type ModuleWalls } from '../eslint/index.js'

const RULE = 'ui-foundation/module-walls'
const ONLY_DIR: ModuleWalls = { dir: 'src/modules' }
const WITH_ENTRIES: ModuleWalls = { dir: 'src/modules', entries: ['module.tsx'] }
const WITH_IMPORTERS: ModuleWalls = { ...WITH_ENTRIES, importers: ['src/app-modules.ts'] }

/** The rule's reports, by message id, for `code` in `file` (a path from the app's root). */
function lint(moduleWalls: ModuleWalls, file: string, code: string) {
  const messages = new Linter({ configType: 'flat' }).verify(code, uiFoundation({ moduleWalls }), path.resolve(file))
  expect(messages.filter((message) => message.fatal)).toEqual([])
  return messages.filter((message) => message.ruleId === RULE)
}
const idsOf = (moduleWalls: ModuleWalls, file: string, source: string) =>
  lint(moduleWalls, file, `import '${source}'\n`).map((message) => message.messageId)

describe('moduleWalls with only dir', () => {
  const FILE = 'src/modules/house/areas/area-view.tsx'

  it('refuses an import from another module, by the alias or a relative path', () => {
    for (const source of ['@/modules/tasks/use-tasks', '../../tasks/use-tasks', '../../tasks', '@/modules/tasks', '@/lib/../modules/tasks/use-tasks']) {
      expect(idsOf(ONLY_DIR, FILE, source), source).toEqual(['crossModule'])
    }
  })

  it('refuses it in every form an import takes', () => {
    for (const code of [
      `import { a } from '@/modules/tasks/a'\nexport const b = a\n`,
      `import type { A } from '@/modules/tasks/a'\nexport type B = A\n`,
      `export { a } from '@/modules/tasks/a'\n`,
      `export type { A } from '../../tasks/a'\n`,
      `export * from '@/modules/tasks/a'\n`,
      `export const load = () => import('@/modules/tasks/a')\n`,
      `export const load = () => import('../../tasks/a')\n`,
    ]) {
      expect(lint(ONLY_DIR, FILE, code).map((message) => message.messageId), code).toEqual(['crossModule'])
    }
  })

  it('is an error that names both modules', () => {
    const [message] = lint(ONLY_DIR, FILE, `import '@/modules/tasks/a'\n`)
    expect(message?.severity).toBe(2)
    expect(message?.message).toContain('src/modules/house may not import from src/modules/tasks')
  })

  it("allows a module's own files, shared code and packages", () => {
    for (const source of [
      './area-form',
      '../rooms/room-view',
      '@/modules/house/rooms/room-view',
      '@/lib/format',
      '../../../lib/format',
      '@/modules-list',
      'react',
      '@tristan2828/ui-foundation',
      '@scope/modules/tasks',
    ]) {
      expect(idsOf(ONLY_DIR, FILE, source), source).toEqual([])
    }
    expect(lint(ONLY_DIR, FILE, `export const a = 1\nexport const load = (name: string) => import(name)\n`)).toEqual([])
  })

  it('tells apart modules whose names begin alike', () => {
    expect(idsOf(ONLY_DIR, 'src/modules/task/a.ts', '../tasks/a')).toEqual(['crossModule'])
  })

  it('leaves files outside dir free', () => {
    for (const file of ['src/App.tsx', 'src/routes/hub/hub.tsx', 'src/modules-list.ts', 'tests/house.test.ts']) {
      expect(idsOf(ONLY_DIR, file, '@/modules/house/areas/area-view'), file).toEqual([])
    }
  })
})

describe('moduleWalls with entries', () => {
  it('refuses an import past an entry from any file outside', () => {
    for (const file of ['src/App.tsx', 'src/routes/hub/hub.tsx']) {
      for (const source of ['@/modules/house/areas/area-view', '@/modules/house', '@/modules/house/areas/module', '@/modules/house/module.css', '@/modules/house/module/index']) {
        expect(idsOf(WITH_ENTRIES, file, source), `${file}: ${source}`).toEqual(['pastEntry'])
      }
    }
    expect(idsOf(WITH_ENTRIES, 'src/App.tsx', './modules/house/areas/area-view')).toEqual(['pastEntry'])
    expect(lint(WITH_ENTRIES, 'src/App.tsx', `import '@/modules/house/a'\n`)[0]?.message).toContain('only through module.tsx')
  })

  it('refuses it in a dynamic import and a re-export', () => {
    for (const code of [`export * from '@/modules/house/a'\n`, `export { a } from './modules/house/a'\n`, `export const load = () => import('@/modules/house/a')\n`]) {
      expect(lint(WITH_ENTRIES, 'src/pages.ts', code).map((message) => message.messageId), code).toEqual(['pastEntry'])
    }
  })

  it('allows an entry, with or without its extension', () => {
    for (const source of ['@/modules/house/module', '@/modules/house/module.tsx', '@/modules/house/module.js', './modules/house/module', '@/modules/house/module?raw']) {
      expect(idsOf(WITH_ENTRIES, 'src/App.tsx', source), source).toEqual([])
    }
    expect(lint(WITH_ENTRIES, 'src/App.tsx', `export const load = () => import('@/modules/house/module')\n`)).toEqual([])
  })

  it('takes an index entry as its folder, and an entry in a folder', () => {
    const index: ModuleWalls = { dir: 'src/modules', entries: ['index.ts', './public/index.ts'] }
    for (const source of ['@/modules/house', '@/modules/house/', '@/modules/house/index', '@/modules/house/public', '@/modules/house/public/index']) {
      expect(idsOf(index, 'src/App.tsx', source), source).toEqual([])
    }
    expect(idsOf(index, 'src/App.tsx', '@/modules/house/public/a')).toEqual(['pastEntry'])
  })

  it("doesn't open another module's entry to a module, nor close a module to itself", () => {
    expect(idsOf(WITH_ENTRIES, 'src/modules/house/a.ts', '@/modules/tasks/module')).toEqual(['crossModule'])
    expect(idsOf(WITH_ENTRIES, 'src/modules/house/a.ts', './areas/area-view')).toEqual([])
    expect(idsOf(WITH_ENTRIES, 'src/App.tsx', '@/lib/format')).toEqual([])
  })
})

describe('moduleWalls with importers', () => {
  it('refuses an entry imported by a file that is not listed', () => {
    for (const file of ['src/App.tsx', 'src/lib/app-modules.ts', 'src/app-modules.test.ts']) {
      expect(idsOf(WITH_IMPORTERS, file, '@/modules/house/module'), file).toEqual(['notAnImporter'])
    }
    expect(lint(WITH_IMPORTERS, 'src/App.tsx', `export * from '@/modules/house/module'\n`)[0]?.message).toContain('only src/app-modules.ts may import a module')
  })

  it('allows a listed file an entry, and nothing past it', () => {
    expect(idsOf(WITH_IMPORTERS, 'src/app-modules.ts', '@/modules/house/module')).toEqual([])
    expect(idsOf(WITH_IMPORTERS, 'src/app-modules.ts', './modules/tasks/module')).toEqual([])
    expect(idsOf(WITH_IMPORTERS, 'src/app-modules.ts', '@/modules/house/areas/area-view')).toEqual(['pastEntry'])
  })

  it('without entries, allows a listed file any file of a module and the others none', () => {
    const walls: ModuleWalls = { dir: './src/modules/', importers: ['./src/app-modules.ts'] }
    expect(idsOf(walls, 'src/app-modules.ts', '@/modules/house/areas/area-view')).toEqual([])
    expect(idsOf(walls, 'src/App.tsx', '@/modules/house/areas/area-view')).toEqual(['notAnImporter'])
  })

  it('an empty list lets no file in', () => {
    expect(idsOf({ dir: 'src/modules', importers: [] }, 'src/App.tsx', '@/modules/house/module')).toEqual(['notAnImporter'])
    expect(idsOf({ dir: 'src/modules', entries: [] }, 'src/App.tsx', '@/modules/house/module')).toEqual(['pastEntry'])
  })
})

describe('where the app is', () => {
  /** The rule run on `import '<source>'` in a file at any path, Windows ones included on any system. */
  function reported(options: ModuleWalls, filename: string, cwd: string, source: string) {
    const reports: string[] = []
    const context = { options: [options], filename, cwd, report: ({ messageId }: { messageId: string }) => reports.push(messageId) }
    const listeners = MODULE_WALLS_RULE.create(context as unknown as Rule.RuleContext)
    listeners.ImportDeclaration?.({ type: 'ImportDeclaration', source: { type: 'Literal', value: source } } as never)
    return reports
  }

  it('reads Windows paths, whichever case the drive letter is in', () => {
    const cwd = 'C:\\no-such-app'
    for (const drive of ['C:', 'c:']) {
      const at = (file: string) => `${drive}\\no-such-app\\${file}`
      expect(reported(ONLY_DIR, at('src\\modules\\house\\a.ts'), cwd, '../tasks/a')).toEqual(['crossModule'])
      expect(reported(ONLY_DIR, at('src\\modules\\house\\a.ts'), cwd, '@/modules/tasks/a')).toEqual(['crossModule'])
      expect(reported(ONLY_DIR, at('src\\modules\\house\\areas\\a.ts'), cwd, '../b')).toEqual([])
      expect(reported(WITH_IMPORTERS, at('src\\app-modules.ts'), cwd, './modules/house/module')).toEqual([])
      expect(reported(WITH_IMPORTERS, at('src\\app-modules.ts'), cwd, './modules/house/a')).toEqual(['pastEntry'])
      expect(reported(WITH_IMPORTERS, at('src\\App.tsx'), cwd, '@/modules/house/module')).toEqual(['notAnImporter'])
    }
    const backslashed: ModuleWalls = { dir: 'src\\modules', entries: ['public\\module.tsx'], importers: ['src\\app\\modules.ts'] }
    expect(reported(backslashed, 'C:\\no-such-app\\src\\app\\modules.ts', cwd, '@/modules/house/public/module')).toEqual([])
  })

  let folder: string | undefined
  afterEach(() => {
    if (folder) rmSync(folder, { recursive: true, force: true })
    folder = undefined
  })

  it("is the folder of the app's ESLint config, wherever lint is run from", () => {
    folder = mkdtempSync(path.join(tmpdir(), 'module-walls-'))
    const app = path.join(folder, 'apps', 'one')
    mkdirSync(app, { recursive: true })
    writeFileSync(path.join(app, 'eslint.config.js'), '')
    expect(reported(ONLY_DIR, path.join(app, 'src/modules/house/a.ts'), folder, '@/modules/tasks/a')).toEqual(['crossModule'])
  })

  it('check-lint-disables refuses a comment that switches the rule off', () => {
    folder = mkdtempSync(path.join(tmpdir(), 'module-walls-'))
    mkdirSync(path.join(folder, 'src'))
    writeFileSync(path.join(folder, 'src', 'a.ts'), `// eslint-disable-next-line ${RULE} -- why\nimport '@/modules/house/a'\n`)
    const bin = fileURLToPath(new URL('../bin/ui-foundation.mjs', import.meta.url))
    const result = spawnSync(process.execPath, [bin, 'check-lint-disables'], { cwd: folder, encoding: 'utf8' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`src/a.ts:1: \`eslint-disable-next-line ${RULE}\``)
  })
})

describe('the option', () => {
  const rulesOf = (options?: Parameters<typeof uiFoundation>[0]) => uiFoundation(options).flatMap((config) => Object.keys(config.rules ?? {}))

  it('is off unless asked for', () => {
    expect(rulesOf()).not.toContain(RULE)
    expect(rulesOf({ moduleWalls: ONLY_DIR })).toContain(RULE)
  })

  it("leaves the gateway's import rule as it was", () => {
    const importRules = (options?: Parameters<typeof uiFoundation>[0]) => uiFoundation(options).map((config) => config.rules?.['no-restricted-imports']).filter(Boolean)
    expect(importRules({ moduleWalls: WITH_IMPORTERS })).toEqual(importRules())
    const messages = new Linter({ configType: 'flat' }).verify(
      `import '@tristan2828/ui-foundation/gateway'\nimport '@/modules/tasks/a'\n`,
      uiFoundation({ moduleWalls: ONLY_DIR }),
      path.resolve('src/modules/house/a.ts'),
    )
    expect(messages.map((message) => message.ruleId)).toEqual(['no-restricted-imports', RULE])
  })

  it('refuses a dir outside src/, which lint would pass unchecked', () => {
    for (const dir of ['modules', 'src', '../src/modules', '']) {
      expect(() => uiFoundation({ moduleWalls: { dir } }), dir).toThrow('moduleWalls.dir')
    }
  })
})
