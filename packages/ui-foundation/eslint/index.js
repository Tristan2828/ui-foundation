// `@tristan2828/ui-foundation/eslint` — the lint half of the Hard Rules
// (AGENTS.md), shared so every app enforces the same ones and gets new ones
// by upgrading the package. An app's whole eslint.config.js:
//
//   import uiFoundation from '@tristan2828/ui-foundation/eslint'
//   export default uiFoundation()
//
// Plain JavaScript on purpose: ESLint loads this before any TypeScript
// tooling runs. The plugins are the app's own devDependencies (optional
// peer dependencies of the package).
import { existsSync, readdirSync } from 'node:fs'
import { posix } from 'node:path'
import js from '@eslint/js'
import tanstackQuery from '@tanstack/eslint-plugin-query'
import checkFile from 'eslint-plugin-check-file'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export const PACKAGE_NAME = '@tristan2828/ui-foundation'

// The primitives the package ships, read from what was built (dist/) or,
// inside this repo before a build, from source. An app importing one of
// these from its own src/components/ui/ has a second, unpatched copy —
// usually because `shadcn add` pulled it in as another primitive's
// dependency.
function shippedPrimitives() {
  for (const dir of ['../dist/components/ui', '../src/components/ui']) {
    try {
      return readdirSync(new URL(dir, import.meta.url))
        .filter((file) => /^[a-z0-9-]+\.(js|tsx)$/.test(file) && !file.includes('.fixtures.'))
        .map((file) => file.replace(/\.(js|tsx)$/, ''))
    } catch {
      // Not there — try the next location.
    }
  }
  return []
}
export const PRIMITIVES = shippedPrimitives()

// Raw Tailwind palette classes bypass the semantic token layer — this is
// what makes "dark mode looks right" a lint error instead of a visual
// surprise. Any string or template text holding one is refused, not only a
// literal `className`: a class passed through `cn()`, kept in a variable
// or a variants map reaches the page all the same.
const TAILWIND_PALETTE_CLASS =
  '/\\b(bg|text|border|ring|fill|stroke)-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\\d{2,3}\\b/'
const HEX_COLOR = '/#[0-9a-f]{3,8}/i'

export const TOKEN_SYNTAX_RULES = [
  {
    selector: `Literal[value=${TAILWIND_PALETTE_CLASS}]`,
    message:
      'Use semantic tokens (bg-primary, text-muted-foreground, ...), not raw Tailwind palette classes. See the design-language doc.',
  },
  {
    selector: `TemplateElement[value.raw=${TAILWIND_PALETTE_CLASS}]`,
    message:
      'Use semantic tokens (bg-primary, text-muted-foreground, ...), not raw Tailwind palette classes. See the design-language doc.',
  },
  {
    selector: `JSXAttribute[name.name='style'] Property Literal[value=${HEX_COLOR}]`,
    message: 'No raw hex colors in style props. Use a semantic token.',
  },
]

const NO_FETCH_MESSAGE =
  'Do not call fetch directly. All server state goes through TanStack Query, which calls src/api/gateway/, which builds on the foundation gateway entry point.'

export const NO_BARE_FETCH = {
  selector: "CallExpression[callee.name='fetch']",
  message: NO_FETCH_MESSAGE,
}

// `fetch` read off `window`, `globalThis` or `self` (called, bound or
// kept): the same network call by another name. Every config that has
// NO_BARE_FETCH has this beside it.
export const NO_GLOBAL_FETCH = {
  selector: "MemberExpression[object.name=/^(window|globalThis|self)$/][property.name='fetch']",
  message: NO_FETCH_MESSAGE,
}

// Every list says how its rows open their records (DataTable's `opens`:
// a dialog, a dialog only, its page, the panel, or edited in its rows), so
// a change to how the foundation opens a record reaches every list. On in
// an app with `uiFoundation({ requireTableOpens: true })`.
export const TABLE_OPENS = {
  selector: "JSXOpeningElement[name.name='DataTable']:not(:has(JSXAttribute[name.name='opens']))",
  message:
    "Say how this list opens a record: DataTable's `opens` (dialog, dialog-only, page, panel or rows). See add-an-entity.md \"How a list opens a record\".",
}

// A list whose every item is only a link (`<ul>` of `<li><Link>…</Link></li>`)
// is a FactList: each item marked, a wrapped title indented after its
// mark, the package's link look (design-language.md "A list of things in
// a box"). A list inside a <nav>, or one with a `role` (a menu, a
// listbox), is left alone. On in an app with
// `uiFoundation({ warnBareLinkLists: true })`, as a warning.
const LINK_ELEMENTS = new Set(['Link', 'NavLink', 'a'])
const jsxName = (element) => (element.openingElement.name.type === 'JSXIdentifier' ? element.openingElement.name.name : null)
const jsxContent = (children) =>
  children.filter(
    (child) =>
      !(child.type === 'JSXText' && child.value.trim() === '') &&
      !(child.type === 'JSXExpressionContainer' && child.expression.type === 'JSXEmptyExpression'),
  )
const holdsOnlyALink = (li) => {
  const content = jsxContent(li.children)
  return content.length === 1 && content[0].type === 'JSXElement' && LINK_ELEMENTS.has(jsxName(content[0]))
}
// `items.map((item) => <li>…</li>)`: the <li> it returns.
function mappedItem(expression) {
  if (expression.type !== 'CallExpression' || expression.callee.type !== 'MemberExpression') return null
  if (expression.callee.property.type !== 'Identifier' || expression.callee.property.name !== 'map') return null
  const callback = expression.arguments[0]
  if (!callback || (callback.type !== 'ArrowFunctionExpression' && callback.type !== 'FunctionExpression')) return null
  let body = callback.body
  if (body.type === 'BlockStatement') body = body.body.find((statement) => statement.type === 'ReturnStatement')?.argument
  return body?.type === 'JSXElement' && jsxName(body) === 'li' ? body : null
}

export const BARE_LINK_LIST_RULE = {
  meta: {
    type: 'suggestion',
    docs: { description: 'A list whose every item is only a link is a FactList.' },
    messages: {
      factList:
        "A list of links is a FactList: FactListItem's `to` or `href` draws each link, marked, indented when it wraps, in the package's link look. See design-language.md \"A list of things in a box\".",
    },
    schema: [],
  },
  create(context) {
    return {
      JSXElement(node) {
        const tag = jsxName(node)
        if (tag !== 'ul' && tag !== 'ol') return
        if (node.openingElement.attributes.some((attribute) => attribute.type === 'JSXAttribute' && attribute.name.name === 'role')) return
        for (let parent = node.parent; parent; parent = parent.parent) {
          if (parent.type === 'JSXElement' && jsxName(parent) === 'nav') return
        }
        const items = []
        for (const child of jsxContent(node.children)) {
          const item =
            child.type === 'JSXElement' && jsxName(child) === 'li'
              ? child
              : child.type === 'JSXExpressionContainer'
                ? mappedItem(child.expression)
                : null
          if (!item) return
          items.push(item)
        }
        if (items.length > 0 && items.every(holdsOnlyALink)) context.report({ node: node.openingElement, messageId: 'factList' })
      },
    }
  },
}

// A browser's own date or time input (`<Input type="date">`, `"time"`,
// `"datetime-local"`): it looks and behaves differently on each browser and
// phone, and types no day the way DateField does. A day is DateField (a
// list's filter, FilterDate). The package has no time field yet, so a time
// input is only named for what it is. On in an app with
// `uiFoundation({ warnRawDateInputs: true })`, as a warning.
const RAW_DATE_TYPES = { date: 'date', 'datetime-local': 'dateTime', time: 'time' }

export const RAW_DATE_INPUT_RULE = {
  meta: {
    type: 'suggestion',
    docs: { description: "A day is DateField, not the browser's own date input." },
    messages: {
      date: 'A raw date input: a day is DateField (FilterDate for a list\'s filter), typed and picked in the app\'s look. See add-an-entity.md "A date".',
      dateTime:
        'A raw date-and-time input: the day is DateField (FilterDate for a list\'s filter). The package has no time field yet, so a time beside it is its own input. See add-an-entity.md "A date".',
      time: 'A raw time input: it looks and behaves differently on each browser and phone. The package has no time field yet.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'type') return
        const value = node.value
        const text =
          value?.type === 'Literal'
            ? value.value
            : value?.type === 'JSXExpressionContainer' && value.expression.type === 'Literal'
              ? value.expression.value
              : undefined
        if (typeof text !== 'string' || !Object.hasOwn(RAW_DATE_TYPES, text)) return
        const element = node.parent
        if (element?.type !== 'JSXOpeningElement' || element.name.type !== 'JSXIdentifier') return
        if (element.name.name !== 'input' && element.name.name !== 'Input') return
        context.report({ node, messageId: RAW_DATE_TYPES[text] })
      },
    }
  },
}

// Module walls: in an app of walled modules (a folder each under one `dir`,
// `src/modules/<name>/`), a module never imports from another, so one big
// app doesn't become one tangled app. `entries` and `importers` close the
// other side: what a file outside `dir` may import from a module, and which
// files may. Covers '@/…' (the app's src/) and relative paths, in static and
// dynamic imports and re-exports. On in an app with
// `uiFoundation({ moduleWalls: { dir: 'src/modules' } })`. A rule of its own,
// not `no-restricted-imports`: a second setting of that one replaces the
// first, and the gateway boundary with it.
const ESLINT_CONFIGS = ['js', 'mjs', 'cjs', 'ts', 'mts', 'cts'].map((extension) => `eslint.config.${extension}`)
const CODE_EXTENSION = /(\.d)?\.[cm]?[jt]sx?$/

// Every path is compared with forward slashes and a lower-case drive letter:
// ESLint gives Windows paths with backslashes, and an editor may spell the
// drive its own way.
const slashed = (file) => file.replace(/\\/g, '/').replace(/^[A-Z]:/, (drive) => drive.toLowerCase())
const tidy = (file) => posix.normalize(slashed(file)).replace(/\/$/, '')

// The folder `dir` and `importers` are written from: the nearest one above
// the file holding an ESLint config, as ESLint itself finds it, so linting
// from another folder (a monorepo's root, an editor) checks the same.
const appRoots = new Map()
function appRootOf(filename, cwd) {
  const start = posix.dirname(slashed(filename))
  if (!appRoots.has(start)) {
    let folder = start
    while (!ESLINT_CONFIGS.some((name) => existsSync(`${folder}/${name}`))) {
      const above = posix.dirname(folder)
      if (above === folder || above === '.') {
        folder = null
        break
      }
      folder = above
    }
    appRoots.set(start, folder)
  }
  return appRoots.get(start) ?? tidy(cwd)
}

// Whether a path inside a module, as an import writes it, is one of its
// entries: `section`, `section.tsx` and `section.js` are section.tsx, and a
// folder is its index file.
function isEntry(written, entries) {
  const file = written.replace(CODE_EXTENSION, '')
  const asIndex = file === '' ? 'index' : `${file}/index`
  return entries.some((entry) => {
    const name = tidy(entry).replace(CODE_EXTENSION, '')
    return name === file || name === asIndex
  })
}

export const MODULE_WALLS_RULE = {
  meta: {
    type: 'problem',
    docs: { description: 'A module never imports from another; a file outside imports one only as the app allows.' },
    messages: {
      crossModule:
        '{{dir}}/{{from}} may not import from {{dir}}/{{to}}: modules never import each other. Move what both need to a shared folder outside {{dir}}.',
      pastEntry: 'Outside {{dir}}, import {{dir}}/{{to}} only through {{entries}}: the rest of a module is its own.',
      notAnImporter: 'This file may not import from {{dir}}/{{to}}: outside {{dir}}, only {{importers}} may import a module.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          dir: { type: 'string', minLength: 1 },
          entries: { type: 'array', items: { type: 'string' } },
          importers: { type: 'array', items: { type: 'string' } },
        },
        required: ['dir'],
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const { entries, importers } = context.options[0]
    const dir = tidy(context.options[0].dir)
    const root = appRootOf(context.filename, context.cwd)
    const filename = tidy(context.filename)
    const walls = `${root}/${dir}/`
    // The module a path is in and the path inside it, or null outside `dir`.
    const placeOf = (file) => {
      if (!file.startsWith(walls)) return null
      const [name, ...rest] = file.slice(walls.length).split('/')
      return { name, inside: rest.join('/') }
    }
    const from = placeOf(filename)
    if (!from && !entries && !importers) return {}
    const mayImport = !importers || importers.some((file) => `${root}/${tidy(file)}` === filename)

    const check = (node) => {
      const source = node?.value
      if (typeof source !== 'string') return
      const written = source.replace(/\?.*$/, '')
      let target
      if (written.startsWith('@/')) target = `${root}/src/${written.slice(2)}`
      else if (written.startsWith('.')) target = `${posix.dirname(filename)}/${written}`
      else return
      const to = placeOf(tidy(target))
      if (!to) return
      if (from) {
        if (to.name !== from.name) context.report({ node, messageId: 'crossModule', data: { dir, from: from.name, to: to.name } })
      } else if (!mayImport) {
        context.report({ node, messageId: 'notAnImporter', data: { dir, to: to.name, importers: importers.join(', ') || 'no file' } })
      } else if (entries && !isEntry(to.inside, entries)) {
        context.report({ node, messageId: 'pastEntry', data: { dir, to: to.name, entries: entries.join(', ') || 'no file' } })
      }
    }
    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
    }
  },
}

function moduleWallsConfig(moduleWalls) {
  // Only src/ is linted for this, so another folder would pass unchecked.
  if (typeof moduleWalls.dir !== 'string' || !tidy(moduleWalls.dir).startsWith('src/')) {
    throw new Error(`uiFoundation: moduleWalls.dir is a folder under src/, written from the app's root ('src/modules'), not ${JSON.stringify(moduleWalls.dir)}.`)
  }
  return {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'ui-foundation': FOUNDATION_PLUGIN },
    rules: { 'ui-foundation/module-walls': ['error', moduleWalls] },
  }
}

/** The package's own lint rules, as an ESLint plugin (`ui-foundation/<rule>`). */
export const FOUNDATION_PLUGIN = {
  rules: { 'bare-link-list': BARE_LINK_LIST_RULE, 'raw-date-input': RAW_DATE_INPUT_RULE, 'module-walls': MODULE_WALLS_RULE },
}

// A list's columns built once, not in render: TanStack's `flexRender` treats
// each column's `cell` as a component, so columns rebuilt on every render
// remount every cell (focus lost, an open editor closed, sorting reset).
// Flags an array or a call written straight into DataTable's or
// RelatedTable's `columns`; a module constant, a variable or a `useMemo`
// result passes. On in an app with `uiFoundation({ requireStableColumns: true })`.
export const STABLE_COLUMNS = {
  selector:
    "JSXOpeningElement[name.name=/^(DataTable|RelatedTable)$/] > JSXAttribute[name.name='columns'] > JSXExpressionContainer > " +
    ":matches(ArrayExpression, CallExpression:not([callee.name='useMemo']):not([callee.property.name='useMemo']))",
  message:
    'Build the columns once, not in render: a module constant, or `useMemo(() => buildXColumns(), [])`. Columns rebuilt on every render remount every cell. See add-an-entity.md "Keep column definitions stable".',
}

// shadcn's Alert in an app is nearly always a job the package has a part
// for, and Alert carries role="alert", so a callout drawn with it is read
// out as an interruption whenever the page opens. A warning, not an
// error: a real exception says why in a disable comment.
export const ALERT_IMPORT = {
  name: `${PACKAGE_NAME}/ui/alert`,
  message:
    'Use the part for the job: Notice for a state or a callout (`live` if it appears after the page loads), ActionError for a failed action, ErrorState for a failed load. See design-language.md "Notices".',
}

// The rules every TypeScript file gets, before any boundary rule.
export function baseConfig() {
  return {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  }
}

export function kebabCaseFilenames(files, ignores = []) {
  return {
    files,
    ignores,
    plugins: { 'check-file': checkFile },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
    },
  }
}

const GATEWAY_ONLY = {
  group: [`${PACKAGE_NAME}/gateway`],
  message:
    'Only src/api/gateway/ may import the foundation gateway entry point. Components and hooks call a gateway module through TanStack Query.',
}

const PACKAGE_INTERNALS = {
  group: [`${PACKAGE_NAME}/dist/*`, `${PACKAGE_NAME}/src/*`],
  message: `Import from ${PACKAGE_NAME}'s public entry points only. Need something it doesn't export? Raise it for the foundation instead of reaching in.`,
}

function appImportPatterns({ allowGateway }) {
  const patterns = [PACKAGE_INTERNALS]
  if (!allowGateway) patterns.push(GATEWAY_ONLY)
  if (PRIMITIVES.length > 0) {
    patterns.push({
      regex: `^@/components/ui/(${PRIMITIVES.join('|')})$`,
      message: `The foundation ships this primitive: import it from ${PACKAGE_NAME}/ui/<name> and delete the app's copy (shadcn add re-creates one when another primitive depends on it).`,
    })
  }
  return patterns
}

/**
 * The lint config for an app built on the foundation.
 * @param {{ ignores?: string[], requireTableOpens?: boolean, warnBareLinkLists?: boolean, warnRawDateInputs?: boolean, requireStableColumns?: boolean, moduleWalls?: { dir: string, entries?: string[], importers?: string[] } }} [options]
 *   `ignores`: extra paths to ignore, on top of build output and generated files; `requireTableOpens`: every DataTable
 *   must say how it opens a record (`opens`); `warnBareLinkLists`: a warning on a list whose every item is only a link
 *   (a FactList); `warnRawDateInputs`: a warning on the browser's own date, time and date-and-time inputs (DateField);
 *   `requireStableColumns`: a table's `columns` isn't built inline in render; `moduleWalls`: the folders in `dir` never
 *   import each other, and a file outside imports one only through `entries`, and only if it is in `importers`
 */
export default function uiFoundation(options = {}) {
  return defineConfig([
    // .claude/worktrees: a session running in a git worktree nested under
    // the project root is normal in an agent-built repo; without this, one
    // session's in-progress files fail another session's verify.
    globalIgnores([
      'dist',
      'test-results',
      'playwright-report',
      'public/mockServiceWorker.js',
      '.claude/worktrees',
      'backend',
      ...(options.ignores ?? []),
    ]),
    {
      ...baseConfig(),
      rules: {
        'no-restricted-syntax': [
          'error',
          ...TOKEN_SYNTAX_RULES,
          NO_BARE_FETCH,
          NO_GLOBAL_FETCH,
          ...(options.requireTableOpens ? [TABLE_OPENS] : []),
          ...(options.requireStableColumns ? [STABLE_COLUMNS] : []),
        ],
        'no-restricted-imports': ['error', { patterns: appImportPatterns({ allowGateway: false }) }],
        '@typescript-eslint/no-restricted-imports': ['warn', { paths: [ALERT_IMPORT] }],
      },
    },
    ...(options.warnBareLinkLists
      ? [
          {
            files: ['src/**/*.tsx'],
            plugins: { 'ui-foundation': FOUNDATION_PLUGIN },
            rules: { 'ui-foundation/bare-link-list': 'warn' },
          },
        ]
      : []),
    ...(options.warnRawDateInputs
      ? [
          {
            files: ['src/**/*.tsx'],
            plugins: { 'ui-foundation': FOUNDATION_PLUGIN },
            rules: { 'ui-foundation/raw-date-input': 'warn' },
          },
        ]
      : []),
    ...(options.moduleWalls ? [moduleWallsConfig(options.moduleWalls)] : []),
    {
      // App-added shadcn primitives: CLI-installed, and shadcn's convention
      // exports a component alongside its `*Variants` helper from one file
      // — a false positive for fast-refresh.
      files: ['src/components/ui/**/*.{ts,tsx}'],
      rules: { 'react-refresh/only-export-components': 'off' },
    },
    {
      // The gateway is the one layer allowed onto the network.
      files: ['src/api/gateway/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': ['error', { patterns: appImportPatterns({ allowGateway: true }) }],
      },
    },
    // Kebab-case for everything hand-authored. App.tsx and main.tsx are
    // Vite's own scaffold names; src/components/ui/ is shadcn's.
    kebabCaseFilenames(['src/**/*.{ts,tsx}', 'e2e/**/*.ts', 'tests/**/*.ts'], [
      'src/App.tsx',
      'src/main.tsx',
      'src/components/ui/**',
    ]),
    {
      // Tests exercise the HTTP boundary directly (gateway tests stub
      // fetch, conformance tests call it against MSW, e2e specs call it in
      // the page) — the no-bare-fetch rule keeps app code on the gateway,
      // not tests off the primitive they're testing.
      files: ['tests/**/*.{ts,tsx}', 'e2e/**/*.{ts,tsx}'],
      rules: { 'no-restricted-syntax': ['error', ...TOKEN_SYNTAX_RULES] },
    },
    ...tanstackQuery.configs['flat/recommended'],
  ])
}
