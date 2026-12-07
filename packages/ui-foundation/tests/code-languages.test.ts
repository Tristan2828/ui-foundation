// The languages a code block colours as (src/lib/code-languages.ts): the
// list is lowlight's `common` set, each alias one lowlight knows for the
// same grammar, and a fence's language read the way it's typed.
import { common, createLowlight } from 'lowlight'
import { describe, expect, it } from 'vitest'
import { CODE_LANGUAGES, codeLanguage, codeLanguageLabel, isPlainCode, PLAIN_TEXT_NAMES } from '../src/lib/code-languages'

const lowlight = createLowlight(common)
// A few lines every grammar reads differently from another's.
const SAMPLE = 'def main(x):\n  return "a" + 1 # done\n<a href="/">x</a>\nSELECT * FROM t;\n'

describe('the list', () => {
  it("is lowlight's common set, plain text aside", () => {
    const listed = CODE_LANGUAGES.map((language) => language.id).sort()
    const common = lowlight.listLanguages().filter((name) => name !== 'plaintext').sort()
    expect(listed).toEqual(common)
  })

  it('names each alias for the grammar lowlight reads it as', () => {
    for (const language of CODE_LANGUAGES) {
      const own = lowlight.highlight(language.id, SAMPLE).children
      for (const alias of language.aliases) {
        expect(lowlight.registered(alias), alias).toBe(true)
        expect(lowlight.highlight(alias, SAMPLE).children, `${alias} as ${language.id}`).toEqual(own)
      }
    }
  })

  it('has no name twice, and plain text names none of its languages', () => {
    const names = CODE_LANGUAGES.flatMap((language) => [language.id, ...language.aliases])
    expect(new Set(names).size).toBe(names.length)
    for (const plain of PLAIN_TEXT_NAMES) expect(names).not.toContain(plain)
    expect(PLAIN_TEXT_NAMES.every((name) => lowlight.registered(name))).toBe(true)
  })

  it('is in order by name, for the picker', () => {
    const shown = CODE_LANGUAGES.map((language) => language.name)
    expect(shown).toEqual([...shown].sort((a, b) => a.localeCompare(b, 'en')))
  })
})

describe('a fence’s language', () => {
  it('reads common aliases as typed', () => {
    const ids = Object.fromEntries(['js', 'ts', 'py', 'sh', 'yml', 'html', 'c++', 'c#', 'rb', 'rs', 'golang', 'md', 'toml', 'jsx', 'tsx', 'json'].map((alias) => [alias, codeLanguage(alias)?.id]))
    expect(ids).toEqual({
      js: 'javascript',
      ts: 'typescript',
      py: 'python',
      sh: 'bash',
      yml: 'yaml',
      html: 'xml',
      'c++': 'cpp',
      'c#': 'csharp',
      rb: 'ruby',
      rs: 'rust',
      golang: 'go',
      md: 'markdown',
      toml: 'ini',
      jsx: 'javascript',
      tsx: 'typescript',
      json: 'json',
    })
  })

  it('takes its first word, in any case', () => {
    expect(codeLanguage('Python')?.id).toBe('python')
    expect(codeLanguage('  TS  ')?.id).toBe('typescript')
    expect(codeLanguage('js title="app.js" {1,3}')?.id).toBe('javascript')
  })

  it('is plain with none, or text', () => {
    for (const plain of ['', '   ', null, undefined, 'text', 'TXT', 'plaintext']) {
      expect(isPlainCode(plain), String(plain)).toBe(true)
      expect(codeLanguage(plain), String(plain)).toBeNull()
      expect(codeLanguageLabel(plain), String(plain)).toBeNull()
    }
    expect(isPlainCode('python')).toBe(false)
  })

  it('is nothing to colour when not in the list, and keeps its own word as its label', () => {
    expect(codeLanguage('brainfreeze')).toBeNull()
    expect(isPlainCode('brainfreeze')).toBe(false)
    expect(codeLanguageLabel('Brainfreeze extra')).toBe('Brainfreeze')
  })

  it("is labelled by its language's name", () => {
    expect(codeLanguageLabel('py')).toBe('Python')
    expect(codeLanguageLabel('c#')).toBe('C#')
    expect(codeLanguageLabel('yml')).toBe('YAML')
  })
})
