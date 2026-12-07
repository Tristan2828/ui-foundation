// A code block's colours (src/lib/code-highlight.ts): lowlight's scopes
// turned into runs of one token each, the innermost coloured scope
// winning, so the editor's decorations and <Markdown>'s spans agree.
import { beforeAll, describe, expect, it } from 'vitest'
import { codeRuns, loadCodeHighlighter, loadedCodeHighlighter, type CodeHighlighter, type CodeRun } from '../src/lib/code-highlight'

let highlighter: CodeHighlighter
beforeAll(async () => {
  highlighter = await loadCodeHighlighter()
})

// Each run as its words and token.
const words = (code: string, runs: CodeRun[]) => runs.map((run) => [code.slice(run.from, run.to), run.token])

describe('codeRuns', () => {
  it('colours Python: keywords, a function, a string, a number and a comment', () => {
    const code = 'def area(r):\n    return 3.14 * r * r  # "pi" r squared\nprint("done")\n'
    const runs = codeRuns(highlighter, 'python', code)
    expect(words(code, runs)).toEqual([
      ['def', 'keyword'],
      ['area', 'function'],
      ['return', 'keyword'],
      ['3.14', 'number'],
      ['# "pi" r squared', 'comment'],
      ['print', 'type'],
      ['"done"', 'string'],
    ])
  })

  it('reads an alias, in any case, as its language', () => {
    const code = 'const a = 1'
    expect(codeRuns(highlighter, 'JS', code)).toEqual(codeRuns(highlighter, 'javascript', code))
    expect(codeRuns(highlighter, 'js', code).length).toBeGreaterThan(0)
  })

  it('takes the innermost coloured scope: a number inside a template string', () => {
    const code = 'const s = `n is ${1 + n}`'
    expect(words(code, codeRuns(highlighter, 'ts', code))).toEqual([
      ['const', 'keyword'],
      ['`n is ${', 'string'],
      ['1', 'number'],
      [' + n}`', 'string'],
    ])
  })

  it("draws a class's name as a type, and `this` as a keyword", () => {
    const code = 'class Box extends Base { f() { return this } }'
    const runs = words(code, codeRuns(highlighter, 'javascript', code))
    expect(runs).toContainEqual(['Box', 'type'])
    expect(runs).toContainEqual(['Base', 'type'])
    expect(runs).toContainEqual(['this', 'keyword'])
  })

  it('leaves plain text, no language and one not in the list uncoloured', () => {
    const code = 'def f(): return 1'
    for (const language of ['', null, undefined, 'text', 'plaintext', 'brainfreeze']) expect(codeRuns(highlighter, language, code), String(language)).toEqual([])
    expect(codeRuns(highlighter, 'python', '')).toEqual([])
  })

  it('gives runs in order, none overlapping, each inside the code', () => {
    const code = '<a href="/x" class=\'y\'>Hi &amp; bye</a>\n<!-- note -->\n'
    const runs = codeRuns(highlighter, 'html', code)
    expect(runs.length).toBeGreaterThan(3)
    let at = 0
    for (const run of runs) {
      expect(run.from).toBeGreaterThanOrEqual(at)
      expect(run.to).toBeGreaterThan(run.from)
      at = run.to
    }
    expect(at).toBeLessThanOrEqual(code.length)
  })
})

describe('loading', () => {
  it('is loaded once asked for, and the same highlighter after', async () => {
    expect(loadedCodeHighlighter()).toBe(highlighter)
    expect(await loadCodeHighlighter()).toBe(highlighter)
  })
})
