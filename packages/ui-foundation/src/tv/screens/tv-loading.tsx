import { cn } from 'cn'
import { Skeleton } from '@/components/ui/skeleton'
import type { MediaShape } from './media-picture'

type TvLoadingProps = {
  /** The cards on their way: 16:9 or 2:3. Default landscape. */
  shape?: MediaShape
  /** How many. Default 8; those past the screen's edge are cut. */
  count?: number
}

/** A Shelf on its way: its title line and its cards, in the places they will have. Focus passes it by. */
export function TvLoading({ shape = 'landscape', count = 8 }: TvLoadingProps) {
  return (
    <div role="status" aria-label="Loading" data-slot="tv-loading" className="flex flex-col gap-1.5">
      <Skeleton className="h-7 w-48" />
      <div className="-mr-(--tv-page-pad) flex gap-4 overflow-hidden py-3">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={cn('shrink-0', shape === 'landscape' ? 'w-(--tv-landscape-width)' : 'w-(--tv-portrait-width)')}>
            <Skeleton className={cn('w-full rounded-lg', shape === 'landscape' ? 'aspect-video' : 'aspect-2/3')} />
            <Skeleton className="mt-3.5 h-4 w-4/5" />
            <Skeleton className="mt-2 h-3.5 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  )
}
