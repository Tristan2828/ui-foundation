import type { ReactNode } from 'react'

type TvPageProps = {
  title: string
  /** Under the title: a PillTabs. */
  tabs?: ReactNode
  children: ReactNode
}

/** A page of a couch app: its title, its tabs, then what is on it. */
export function TvPage({ title, tabs, children }: TvPageProps) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-(length:--tv-page-title) leading-tight font-bold tracking-tight">{title}</h1>
      {tabs}
      {children}
    </div>
  )
}
