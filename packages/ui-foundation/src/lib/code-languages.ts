// The languages a code block in written text can be coloured as: the
// `common` set of lowlight (highlight.js's grammars), by the name and the
// aliases highlight.js gives each, so a fence written ```py, ```ts, ```sh
// or ```yml colours as typed. Kept here, apart from the grammars, so the
// language picker and the read-only label can name a block's language
// before the grammars have loaded (src/lib/code-highlight.ts loads them
// the first time a block needs them). tests/code-languages.test.ts checks
// this list against lowlight's own.
//
// A block with no language, or `text`/`plaintext`, is plain; so is one
// whose language isn't here (it's never guessed: guessing is slow, and
// wrong on a few lines). The fence keeps whatever was written either way.

export type CodeLanguage = {
  /** highlight.js's name for the grammar: what lowlight highlights with, and what the picker writes. */
  id: string
  /** What the picker and the read-only label show. */
  name: string
  /** Other names a fence may use for it (highlight.js's aliases). */
  aliases: readonly string[]
}

/** The languages a code block can be coloured as, in the picker's order (by name). */
export const CODE_LANGUAGES: readonly CodeLanguage[] = [
  { id: 'arduino', name: 'Arduino', aliases: ['ino'] },
  { id: 'bash', name: 'Bash', aliases: ['sh', 'zsh'] },
  { id: 'c', name: 'C', aliases: ['h'] },
  { id: 'csharp', name: 'C#', aliases: ['cs', 'c#'] },
  { id: 'cpp', name: 'C++', aliases: ['cc', 'c++', 'h++', 'hpp', 'hh', 'hxx', 'cxx'] },
  { id: 'css', name: 'CSS', aliases: [] },
  { id: 'diff', name: 'Diff', aliases: ['patch'] },
  { id: 'go', name: 'Go', aliases: ['golang'] },
  { id: 'graphql', name: 'GraphQL', aliases: ['gql'] },
  { id: 'xml', name: 'HTML and XML', aliases: ['html', 'xhtml', 'rss', 'atom', 'xjb', 'xsd', 'xsl', 'plist', 'wsf', 'svg'] },
  { id: 'ini', name: 'INI and TOML', aliases: ['toml'] },
  { id: 'java', name: 'Java', aliases: ['jsp'] },
  { id: 'javascript', name: 'JavaScript', aliases: ['js', 'jsx', 'mjs', 'cjs'] },
  { id: 'json', name: 'JSON', aliases: ['jsonc', 'json5'] },
  { id: 'kotlin', name: 'Kotlin', aliases: ['kt', 'kts'] },
  { id: 'less', name: 'Less', aliases: [] },
  { id: 'lua', name: 'Lua', aliases: ['pluto'] },
  { id: 'makefile', name: 'Makefile', aliases: ['mk', 'mak', 'make'] },
  { id: 'markdown', name: 'Markdown', aliases: ['md', 'mkdown', 'mkd'] },
  { id: 'objectivec', name: 'Objective-C', aliases: ['mm', 'objc', 'obj-c', 'obj-c++', 'objective-c++'] },
  { id: 'perl', name: 'Perl', aliases: ['pl', 'pm'] },
  { id: 'php', name: 'PHP', aliases: [] },
  { id: 'php-template', name: 'PHP Template', aliases: [] },
  { id: 'python', name: 'Python', aliases: ['py', 'gyp', 'ipython'] },
  { id: 'python-repl', name: 'Python REPL', aliases: ['pycon'] },
  { id: 'r', name: 'R', aliases: [] },
  { id: 'ruby', name: 'Ruby', aliases: ['rb', 'gemspec', 'podspec', 'thor', 'irb'] },
  { id: 'rust', name: 'Rust', aliases: ['rs'] },
  { id: 'scss', name: 'SCSS', aliases: [] },
  { id: 'shell', name: 'Shell Session', aliases: ['console', 'shellsession'] },
  { id: 'sql', name: 'SQL', aliases: [] },
  { id: 'swift', name: 'Swift', aliases: [] },
  { id: 'typescript', name: 'TypeScript', aliases: ['ts', 'tsx', 'mts', 'cts'] },
  { id: 'vbnet', name: 'Visual Basic .NET', aliases: ['vb'] },
  { id: 'wasm', name: 'WebAssembly', aliases: [] },
  { id: 'yaml', name: 'YAML', aliases: ['yml'] },
]

/** The names a fence may use for plain text: it stays plain. */
export const PLAIN_TEXT_NAMES: readonly string[] = ['plaintext', 'text', 'txt']

const BY_NAME = new Map<string, CodeLanguage>()
for (const language of CODE_LANGUAGES) for (const name of [language.id, ...language.aliases]) BY_NAME.set(name, language)

// The fence's language: its first word (```python title="x" is Python),
// looked up in lower case (```Python is too).
function firstWord(raw: string | null | undefined): string {
  return (raw ?? '').trim().split(/\s+/)[0]
}
const word = (raw: string | null | undefined) => firstWord(raw).toLowerCase()

/** The language a fence's language names (`py` → Python), or `null` when it's plain or one not in the list. */
export function codeLanguage(raw: string | null | undefined): CodeLanguage | null {
  return BY_NAME.get(word(raw)) ?? null
}

/** Whether a fence's language means plain text: none, or `text`/`plaintext`/`txt`. */
export function isPlainCode(raw: string | null | undefined): boolean {
  const name = word(raw)
  return name === '' || PLAIN_TEXT_NAMES.includes(name)
}

/**
 * What a code block's language reads as: its name when it's one in the
 * list (`py` reads "Python"), the fence's own word when it isn't (```foo
 * reads "foo": kept, never coloured), and `null` for plain text, which
 * shows no label.
 */
export function codeLanguageLabel(raw: string | null | undefined): string | null {
  if (isPlainCode(raw)) return null
  return codeLanguage(raw)?.name ?? firstWord(raw)
}
