import type { Chapter } from './chapters'
import { formatClock } from './format-clock'
import { chapterMask, seekPercent } from './seek-layout'

export type SeekBarProps = {
  /** Every time is in seconds. */
  position: number
  duration: number
  /** How far the video has loaded. */
  buffered?: number
  /** A gap is cut at each start. */
  chapters?: readonly Chapter[]
  /** Stretches to mark, such as ones the player skips. */
  segments?: readonly { start: number; end: number }[]
}

/** How far a video is, read-only: the player's own actions move it. */
export function SeekBar({ position, duration, buffered = 0, chapters = [], segments = [] }: SeekBarProps) {
  const length = Number.isFinite(duration) ? Math.max(0, duration) : 0
  const at = Number.isFinite(position) ? Math.min(length, Math.max(0, position)) : 0
  const [now, total] = [formatClock(at), formatClock(length)]
  const place = (start: number, end: number) => {
    const left = seekPercent(start, length)
    return { left: `${left}%`, width: `${Math.max(0, seekPercent(end, length) - left)}%` }
  }
  return (
    <div data-slot="seek-bar" className="flex items-center gap-4 type-label text-foreground tabular-nums">
      {/* As wide as the full time, so the bar stays put as the hours come. */}
      <span style={{ minWidth: `${total.length}ch` }}>
        {now}
      </span>
      <div
        role="slider"
        aria-label="Position"
        aria-readonly
        aria-valuemin={0}
        aria-valuemax={Math.floor(length)}
        aria-valuenow={Math.floor(at)}
        aria-valuetext={`${now} of ${total}`}
        className="relative h-2 min-w-0 grow overflow-hidden rounded-full"
        style={{ maskImage: chapterMask(chapters, length) }}
      >
        <div data-slot="seek-bar-track" className="absolute inset-0 bg-foreground/20" />
        <div data-slot="seek-bar-buffered" className="absolute inset-y-0 bg-foreground/20" style={place(0, buffered)} />
        {segments.map(({ start, end }) => (
          <div key={`${start}-${end}`} data-slot="seek-bar-segment" className="absolute inset-y-0 bg-muted-foreground" style={place(start, end)} />
        ))}
        {/* Over the segments, so how far it has played always reads. */}
        <div data-slot="seek-bar-played" className="absolute inset-y-0 bg-primary" style={place(0, at)} />
      </div>
      <span>{total}</span>
    </div>
  )
}
