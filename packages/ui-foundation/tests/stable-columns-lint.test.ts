// The lint rule that keeps a list's columns built once
// (`uiFoundation({ requireStableColumns: true })`): an array or a call
// written straight into a table's `columns` fails; a variable, a module
// constant or a `useMemo` result passes; and it's off unless asked for.
import { Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import { STABLE_COLUMNS } from '../eslint/index.js'

function lint(code: string, rules: object[]) {
  const linter = new Linter({ configType: 'flat' })
  return linter.verify(
    code,
    [
      {
        files: ['**/*.tsx'],
        languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
        rules: { 'no-restricted-syntax': ['error', ...rules] },
      },
    ],
    'list.tsx',
  )
}

const inlineArray = `export const List = () => <DataTable columns={[{ id: 'name' }]} data={[]} />`
const inlineCall = `export const List = () => <DataTable columns={buildPlantColumns(names)} data={[]} />`
const inlineMap = `export const List = () => <RelatedTable columns={COLUMNS.map((c) => c)} data={[]} />`

describe('requireStableColumns', () => {
  it('fails an array written into columns', () => {
    const messages = lint(inlineArray, [STABLE_COLUMNS])
    expect(messages).toHaveLength(1)
    expect(messages[0]?.message).toContain('Build the columns once')
  })

  it('fails a call written into columns, on RelatedTable too', () => {
    expect(lint(inlineCall, [STABLE_COLUMNS])).toHaveLength(1)
    expect(lint(inlineMap, [STABLE_COLUMNS])).toHaveLength(1)
  })

  it('passes a variable, a module constant and a useMemo result', () => {
    const code = `
      const COLUMNS = buildPlantColumns()
      export const A = () => <DataTable columns={COLUMNS} data={[]} />
      export const B = () => {
        const columns = useMemo(() => buildPlantColumns(), [])
        return <DataTable columns={columns} data={[]} />
      }
      export const C = () => <DataTable columns={useMemo(() => buildPlantColumns(), [])} data={[]} />
      export const D = () => <DataTable columns={React.useMemo(() => buildPlantColumns(), [])} data={[]} />
    `
    expect(lint(code, [STABLE_COLUMNS])).toEqual([])
  })

  it('leaves other components and props alone', () => {
    expect(lint(`export const X = () => <Chart columns={[1, 2]} />`, [STABLE_COLUMNS])).toEqual([])
    expect(lint(`export const X = () => <DataTable columns={COLUMNS} data={[]} sorting={[]} />`, [STABLE_COLUMNS])).toEqual([])
  })

  it('is off without the option', () => {
    expect(lint(inlineArray, [])).toEqual([])
  })
})
