// The lint rule that finds a bare list of links where a FactList belongs
// (`uiFoundation({ warnBareLinkLists: true })`): a list whose every item
// is only a link is reported, written out or mapped; a list with anything
// else in an item, in a <nav> or with a role is not; and it's off unless
// asked for.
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
        rules: { 'ui-foundation/bare-link-list': 'warn' },
      },
    ],
    'list.tsx',
  )
}

const mapped = `export const Guides = ({ rows }) => (
  <ul aria-label="Guides about it" className="flex flex-col gap-1">
    {rows.map((g) => (
      <li key={g.id} className="text-sm">
        <Link to={\`/house/guides/\${g.id}\`} className="underline underline-offset-4">
          {g.title}
        </Link>
      </li>
    ))}
  </ul>
)`

describe('bare-link-list', () => {
  it('reports a mapped list whose items are only links, as a warning naming FactList', () => {
    const messages = lint(mapped)
    expect(messages).toHaveLength(1)
    expect(messages[0]?.severity).toBe(1)
    expect(messages[0]?.message).toContain('FactList')
  })

  it('reports one written out, with <a> links, and a map with a block body', () => {
    expect(lint(`export const X = () => <ol><li><a href="/a">A</a></li><li><Link to="/b">B</Link></li></ol>`)).toHaveLength(1)
    expect(lint(`export const X = ({ r }) => <ul>{r.map((x) => { return <li key={x}><a href={x}>{x}</a></li> })}</ul>`)).toHaveLength(1)
  })

  it('leaves a list with anything beside a link alone', () => {
    expect(lint(`export const X = () => <ul><li><Link to="/a">A</Link> (2)</li></ul>`)).toEqual([])
    expect(lint(`export const X = () => <ul><li><Link to="/a">A</Link><Button>Unlink</Button></li></ul>`)).toEqual([])
    expect(lint(`export const X = () => <ul><li>Plain</li></ul>`)).toEqual([])
    expect(lint(`export const X = ({ r }) => <ul>{r.map((x) => <Item key={x} />)}</ul>`)).toEqual([])
    expect(lint(`export const X = () => <ul />`)).toEqual([])
  })

  it('leaves a nav list and a list with a role alone', () => {
    expect(lint(`export const X = () => <nav><ul><li><Link to="/a">A</Link></li></ul></nav>`)).toEqual([])
    expect(lint(`export const X = () => <ul role="menu"><li><a href="/a">A</a></li></ul>`)).toEqual([])
  })

  it('is on in the app config only when asked for', () => {
    const rulesOf = (configs: ReturnType<typeof uiFoundation>) => configs.flatMap((config) => Object.keys(config.rules ?? {}))
    expect(rulesOf(uiFoundation())).not.toContain('ui-foundation/bare-link-list')
    expect(rulesOf(uiFoundation({ warnBareLinkLists: true }))).toContain('ui-foundation/bare-link-list')
  })
})
