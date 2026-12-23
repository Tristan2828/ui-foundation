import type { ReactNode } from 'react'
import { cn } from 'cn'
import type { ItemProps } from './item-props'
import { MediaItem } from './media-item'
import { MediaPicture, type MediaShape } from './media-picture'

type MediaCardProps = ItemProps & {
  /** 16:9 or 2:3. */
  shape: MediaShape
  /** The picture's address. */
  image?: string
  /** Drawn in the picture's place until `image` has loaded, when it can't, and without one. */
  art?: ReactNode
  title: string
  meta?: ReactNode
  /** A badge on the picture. Text gets the kit's badge; anything else is drawn as it is. */
  topLeft?: ReactNode
  bottomRight?: ReactNode
  /** How far through it is, 0 to 1: a bar along the picture's foot. */
  progress?: number
  /** Set back from the others: finished, or not there yet. */
  dimmed?: boolean
}

/** A record as a card: its picture, its title and a line under it. As wide as its shape in a Shelf, as its column in a CardGrid. */
export function MediaCard({ shape, image, art, title, meta, topLeft, bottomRight, progress, dimmed = false, ...item }: MediaCardProps) {
  const done = progress === undefined ? undefined : Math.min(1, Math.max(0, progress)) * 100
  return (
    <MediaItem
      {...item}
      className={cn('flex flex-col', shape === 'landscape' ? 'w-(--tv-card-width,var(--tv-landscape-width))' : 'w-(--tv-card-width,var(--tv-portrait-width))')}
    >
      <MediaPicture shape={shape} image={image} art={art} dimmed={dimmed} className="w-full">
        <Slot className="top-2 left-2">{topLeft}</Slot>
        <Slot className={cn('right-2', done === undefined ? 'bottom-2' : 'bottom-3.5')}>{bottomRight}</Slot>
        {done !== undefined && (
          <span className="absolute inset-x-0 bottom-0 block h-1.5 bg-background/80">
            <span className="block h-full bg-primary" style={{ width: `${done}%` }} />
            <span className="sr-only">{Math.round(done)}% done</span>
          </span>
        )}
      </MediaPicture>
      <span className={cn('mt-2.5 block w-full truncate text-base font-semibold', dimmed && 'text-muted-foreground')}>{title}</span>
      {meta !== undefined && <span className="block w-full truncate text-sm text-muted-foreground">{meta}</span>}
    </MediaItem>
  )
}

function Slot({ className, children }: { className: string; children: ReactNode }) {
  if (children === undefined || children === null || children === false) return null
  const isText = typeof children === 'string' || typeof children === 'number'
  return (
    <span className={cn('absolute flex', className, isText && 'rounded-md bg-background/90 px-2 py-0.5 text-xs font-medium text-foreground tabular-nums')}>
      {children}
    </span>
  )
}
