// Which build is live, as the shell's sidebar footer says it ("Version
// abc1234 · PR #12"), linking to its PR or commit: for an app that shows it
// somewhere of its own (a bare shell has no sidebar). Nothing without a
// commit, so development shows nothing.
import { versionHref, versionLabel, type AppShellVersion } from '@/components/app/app-shell-version'
import { cn } from 'cn'

export function AppVersion({ version, className }: { version: AppShellVersion; className?: string }) {
  const label = versionLabel(version)
  if (!label) return null
  const href = versionHref(version)
  const classes = cn('type-caption text-muted-foreground', className)
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" data-slot="app-version" className={cn(classes, 'hover:underline')}>
      {label}
    </a>
  ) : (
    <span data-slot="app-version" className={classes}>
      {label}
    </span>
  )
}
