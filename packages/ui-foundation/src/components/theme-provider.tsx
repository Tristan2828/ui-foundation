import { ThemeProvider as NextThemesProvider, type ThemeProviderProps } from 'next-themes'

// Thin wrapper so the rest of the app imports from @/components/theme-provider
// rather than next-themes directly. Toggles the .dark class that
// src/styles/theme.css already keys its dark-mode block on.
//
// next-themes renders an inline <script> (its no-flash theme script) inside
// the tree. Rendered on the client, React never runs it, and React 19 warns
// "Encountered a script tag" in development on every page (#474). In the
// browser it is given a data-block type, which React doesn't warn about and
// which changes nothing: a script React creates on the client never ran
// anyway, and next-themes applies the theme from its own effects. A server
// render keeps the real script, so its no-flash loading still works there.
// An app's own `scriptProps` wins.
const CLIENT_SCRIPT_PROPS = { type: 'application/json' } as const

export function ThemeProvider({ children, scriptProps, ...props }: ThemeProviderProps) {
  const script = scriptProps ?? (typeof window === 'undefined' ? undefined : CLIENT_SCRIPT_PROPS)
  return (
    <NextThemesProvider {...props} scriptProps={script}>
      {children}
    </NextThemesProvider>
  )
}
