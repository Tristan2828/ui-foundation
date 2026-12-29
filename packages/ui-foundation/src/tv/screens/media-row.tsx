import type { ReactNode } from 'react'
import { cn } from 'cn'
import type { ItemProps } from './item-props'
import { MediaItem } from './media-item'
import { MediaPicture, type MediaShape } from './media-picture'

type MediaRowProps = ItemProps & {
  /** 16:9 or 2:3. */
  shape: MediaShape
  /** The picture's address. */
  image?: string
  /** Drawn in the picture's place until `image` has loaded, when it can't, and without one. */
  art?: ReactNode
  title: string
  meta?: ReactNode
  /** The one a list with `enter="current"` is entered at: the next episode. */
  current?: boolean
}

/** The record a MediaCard shows, as a row: its picture on the left. */
export function MediaRow({ shape, image, art, title, meta, current = false, ...item }: MediaRowProps) {
  return (
    <MediaItem {...item} current={current} className={cn('flex w-full items-center gap-4', current && 'rounded-lg bg-accent pr-4 text-accent-foreground')}>
      <MediaPicture shape={shape} image={image} art={art} className={shape === 'landscape' ? 'w-(--tv-row-landscape-width)' : 'w-(--tv-row-portrait-width)'} />
      <span className="block min-w-0 grow">
        <span className="block truncate text-base font-semibold">{title}</span>
        {meta !== undefined && <span className="block truncate text-sm text-muted-foreground">{meta}</span>}
      </span>
    </MediaItem>
  )
}
