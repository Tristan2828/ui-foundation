import type { ESLint, Linter, Rule } from 'eslint'

export declare const PACKAGE_NAME: string
export declare const PRIMITIVES: string[]
export declare const TOKEN_SYNTAX_RULES: { selector: string; message: string }[]
export declare const NO_BARE_FETCH: { selector: string; message: string }
export declare const TABLE_OPENS: { selector: string; message: string }
/** A list whose every item is only a link is a FactList (`ui-foundation/bare-link-list`). */
export declare const BARE_LINK_LIST_RULE: Rule.RuleModule
/** The package's own lint rules, as an ESLint plugin. */
export declare const FOUNDATION_PLUGIN: ESLint.Plugin
export declare function baseConfig(): Linter.Config
export declare function kebabCaseFilenames(files: string[], ignores?: string[]): Linter.Config

/** The lint config for an app built on the foundation. */
export default function uiFoundation(options?: {
  ignores?: string[]
  /** Every DataTable must say how it opens a record (`opens`). */
  requireTableOpens?: boolean
  /** A warning on a list whose every item is only a link: a FactList. */
  warnBareLinkLists?: boolean
}): Linter.Config[]
