// The lint warning that points an app's import of shadcn's Alert at the
// part for the job (Notice, ActionError, ErrorState): on in every app's
// config as a warning, quiet for any other import.
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import uiFoundation, { ALERT_IMPORT } from '../eslint/index.js'

function lint(code: string, config: Linter.Config[]) {
  return new Linter({ configType: 'flat' }).verify(code, config, 'src/routes/notes/note-view.tsx')
}

const alone: Linter.Config[] = [
  {
    files: ['**/*.tsx'],
    plugins: { '@typescript-eslint': tseslint.plugin as never },
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { '@typescript-eslint/no-restricted-imports': ['warn', { paths: [ALERT_IMPORT] }] },
  },
]

const importAlert = `import { Alert } from '@tristan2828/ui-foundation/ui/alert'\nexport const A = Alert\n`

describe('an app importing Alert', () => {
  it('warns, naming Notice, ActionError and ErrorState', () => {
    const [message, ...rest] = lint(importAlert, alone)
    expect(rest).toEqual([])
    expect(message?.severity).toBe(1)
    expect(message?.message).toContain('Notice')
    expect(message?.message).toContain('ActionError')
    expect(message?.message).toContain('ErrorState')
  })

  it('leaves other primitives alone', () => {
    expect(lint(`import { Button } from '@tristan2828/ui-foundation/ui/button'\nexport const B = Button\n`, alone)).toEqual([])
  })

  it("is in the app config, as a warning", () => {
    const configs = uiFoundation() as Linter.Config[]
    const rule = configs.map((config) => config.rules?.['@typescript-eslint/no-restricted-imports']).find(Boolean)
    expect(rule).toEqual(['warn', { paths: [ALERT_IMPORT] }])
  })
})
