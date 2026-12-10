import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { fixtureId } from './harness/fixture-ids'

// Every fixture the harness has, read from the `*.fixtures.tsx` files in
// Node, so a spec can make one test per fixture (the harness's registry
// does the same in the browser, with `import.meta.glob`). It reads each
// file's `export default meta` for the title and each `export const` for a
// state, and throws on a file it can't read that way rather than leave its
// states out. `fixtures-visual.spec.ts` checks the list against the
// harness's index page.
export type ListedFixture = { id: string; file: string }

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')

function fixtureFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) return fixtureFiles(full)
      return entry.name.endsWith('.fixtures.tsx') ? [full] : []
    })
}

// `{ ... }`, `{ ... } satisfies Meta`, `{ ... } as Meta`.
function objectLiteral(node: ts.Expression | undefined): ts.ObjectLiteralExpression | undefined {
  if (!node) return undefined
  if (ts.isObjectLiteralExpression(node)) return node
  if (ts.isSatisfiesExpression(node) || ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) {
    return objectLiteral(node.expression)
  }
  return undefined
}

function titleOf(meta: ts.ObjectLiteralExpression): string | undefined {
  for (const property of meta.properties) {
    if (!ts.isPropertyAssignment(property) || property.name.getText() !== 'title') continue
    const value = property.initializer
    if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) return value.text
  }
  return undefined
}

function readFile(file: string): ListedFixture[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const relative = path.relative(SRC, file).replaceAll('\\', '/')
  const objects = new Map<string, ts.ObjectLiteralExpression | undefined>()
  const exported: string[] = []
  let metaName: string | undefined
  let title: string | undefined

  for (const statement of source.statements) {
    if (ts.isVariableStatement(statement)) {
      const isExport = statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) continue
        objects.set(declaration.name.text, objectLiteral(declaration.initializer))
        if (isExport) exported.push(declaration.name.text)
      }
    } else if (ts.isExportAssignment(statement)) {
      if (ts.isIdentifier(statement.expression)) metaName = statement.expression.text
      else {
        const meta = objectLiteral(statement.expression)
        if (meta) title = titleOf(meta)
      }
    } else if (
      ts.isExportDeclaration(statement) ||
      (ts.isFunctionDeclaration(statement) && statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))
    ) {
      throw new Error(`${relative}: export each state as \`export const Name: StoryObj = { ... }\`; this list can't read that form`)
    }
  }
  if (metaName) {
    const meta = objects.get(metaName)
    if (meta) title = titleOf(meta)
  }
  if (title === undefined) throw new Error(`${relative}: no \`export default meta\` with a literal \`title\` found`)
  return exported.map((name) => ({ id: fixtureId(title, name), file: relative }))
}

export const listedFixtures: ListedFixture[] = fixtureFiles(SRC)
  .sort((a, b) => a.localeCompare(b))
  .flatMap(readFile)
