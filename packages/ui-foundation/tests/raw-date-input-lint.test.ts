// The lint rule that finds the browser's own date and time inputs where
// DateField belongs (`uiFoundation({ warnRawDateInputs: true })`): a date,
// date-and-time or time input is reported, each naming what to use; other
// inputs and other components are not; and it's off unless asked for.
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import uiFoundation, { FOUNDATION_PLUGIN } from '../eslint/index.js'

function lint(code: string) {
  const linter = new Linter({ configType: 'flat' })
  return linter.verify(
    code,
    [
      {
        files: ['**/*.tsx'],
        languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
        plugins: { 'ui-foundation': FOUNDATION_PLUGIN },
        rules: { 'ui-foundation/raw-date-input': 'warn' },
      },
    ],
    'form.tsx',
  )
}

describe('raw-date-input', () => {
  it('reports a date input, as a warning naming DateField and FilterDate', () => {
    for (const code of [
      `export const X = () => <Input type="date" value={day} onChange={set} />`,
      `export const X = () => <input type={'date'} />`,
    ]) {
      const messages = lint(code)
      expect(messages).toHaveLength(1)
      expect(messages[0]?.severity).toBe(1)
      expect(messages[0]?.message).toContain('DateField')
      expect(messages[0]?.message).toContain('FilterDate')
    }
  })

  it('reports a date-and-time input with DateField for its day', () => {
    const [message] = lint(`export const X = () => <Input type="datetime-local" />`)
    expect(message?.message).toContain('DateField')
    expect(message?.message).toContain('no time field yet')
  })

  it('reports a time input as what it is, naming no replacement', () => {
    const [message] = lint(`export const X = () => <Input type="time" />`)
    expect(message?.message).toContain('raw time input')
    expect(message?.message).not.toContain('DateField')
  })

  it('leaves other inputs and other components alone', () => {
    expect(lint(`export const X = () => <Input type="number" />`)).toEqual([])
    expect(lint(`export const X = () => <Input type={kind} />`)).toEqual([])
    expect(lint(`export const X = () => <DateField value={day} onChange={set} />`)).toEqual([])
    expect(lint(`export const X = () => <Button type="submit">Save</Button>`)).toEqual([])
    expect(lint(`export const X = () => <Thing type="date" />`)).toEqual([])
  })

  it('is on in the app config only when asked for', () => {
    const rulesOf = (configs: ReturnType<typeof uiFoundation>) => configs.flatMap((config) => Object.keys(config.rules ?? {}))
    expect(rulesOf(uiFoundation())).not.toContain('ui-foundation/raw-date-input')
    expect(rulesOf(uiFoundation({ warnRawDateInputs: true }))).toContain('ui-foundation/raw-date-input')
  })
})
