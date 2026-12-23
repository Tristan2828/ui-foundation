import { useState, type ReactNode } from 'react'
import { cn } from 'cn'

export type MediaShape = 'landscape' | 'portrait'

type MediaPictureProps = {
  shape: MediaShape
  image?: string
  art?: ReactNode
  dimmed?: boolean
  className?: string
  children?: ReactNode
}

/** A record's picture: what the ring goes round and what lifts. `art` shows until `image` has loaded, and when it can't. */
export function MediaPicture({ shape, image, art, dimmed = false, className, children }: MediaPictureProps) {
  const [failed, setFailed] = useState<string>()
  return (
    <span
      data-focus-ring=""
      data-focus-lift=""
      className={cn('relative block shrink-0 overflow-hidden rounded-lg bg-muted', shape === 'landscape' ? 'aspect-video' : 'aspect-2/3', className)}
    >
      <span className={cn('absolute inset-0 block input-mouse:group-hover/media:brightness-115', dimmed && 'opacity-40 grayscale')}>
        {art}
        {image !== undefined && image !== failed && (
          <img
            src={image}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setFailed(image)}
            className="absolute inset-0 size-full object-cover"
          />
        )}
      </span>
      {children}
    </span>
  )
}
