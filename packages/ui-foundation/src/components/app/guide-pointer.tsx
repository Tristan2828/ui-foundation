// "New here?": a Notice pointing a new device at the app's guide, shown
// until it has opened the guide or dismissed this (useGuideFirstVisit), so
// an overview can say it once (design-language.md "A guide page").
import type { ReactNode } from 'react'
import { BookOpenIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button, buttonVariants } from '@/components/ui/button'
import { useGuideFirstVisit } from '@/hooks/use-guide-first-visit'
import { Notice } from './notice'

export type GuidePointerProps = {
  /** The app's key, as `useGuideFirstVisit` and `GuidePage`'s `seenKey` take it. */
  app: string
  /** The guide's address ('/guide'). */
  to: string
  /** The message. Defaults to "New here? The guide shows what it does." */
  children?: ReactNode
  /** The link's words. Defaults to "Open the Guide". */
  linkLabel?: string
  className?: string
}

/** The pointer at the guide, for a device that hasn't seen it; nothing once it has. */
export function GuidePointer({
  app,
  to,
  children = 'New here? The guide shows what it does.',
  linkLabel = 'Open the Guide',
  className,
}: GuidePointerProps) {
  const { firstVisit, markSeen } = useGuideFirstVisit(app)
  if (!firstVisit) return null
  return (
    <Notice
      icon={BookOpenIcon}
      className={className}
      action={
        <>
          <Link to={to} onClick={markSeen} className={buttonVariants({ size: 'sm', variant: 'outline' })}>
            {linkLabel}
          </Link>
          <Button size="sm" variant="ghost" onClick={markSeen}>
            Dismiss
          </Button>
        </>
      }
    >
      {children}
    </Notice>
  )
}
