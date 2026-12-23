import type { ReactNode } from 'react'
import { cn } from 'cn'
import { PadGlyphs } from '@/components/app/pad-glyph'
import { Kbd } from '@/components/ui/kbd'
import { keyLabel } from '@/hooks/use-controls'
import { useFocusContext } from '../focus/focus-context'
import { useInputMode } from '../focus/hooks'
import { HintBar } from '../screens/hint-bar'
import { SeekBar, type SeekBarProps } from './seek-bar'

// A player's stage with its chrome over it. The chrome takes no focus and no
// click: a player acts through `useFocusActions`, and shows and hides this
// with `useIdleChrome`.

export type PlayerChromeProps = {
  /** `useIdleChrome`'s. */
  visible: boolean
  title: string
  subtitle?: string
  /** Where back goes, beside its button: "Home". */
  back?: string
  /** Top right: a quality, a playback speed. */
  badge?: ReactNode
  seek: SeekBarProps
  /** A line under the seek bar. */
  note?: ReactNode
  /** What plays after this, above the title. */
  upNext?: ReactNode
  /** The stage: the video. It fills the player, which fills its parent. */
  children: ReactNode
}

function BackHint({ label }: { label: string }) {
  const { controls, letters } = useFocusContext()
  const mode = useInputMode()
  const back = controls.find(({ action }) => action === 'back')
  const key = back?.keys?.[0]
  return (
    <p data-slot="player-back" className="flex items-center gap-2 type-label">
      {mode === 'pad' ? <PadGlyphs buttons={back?.buttons ?? []} letters={letters} /> : key && <Kbd className="border border-border">{keyLabel(key)}</Kbd>}
      <span>{label}</span>
    </p>
  )
}

/** The stage, and over it what is playing, how far it is, what comes next and what the buttons do. */
export function PlayerChrome({ visible, title, subtitle, back, badge, seek, note, upNext, children }: PlayerChromeProps) {
  return (
    <div data-slot="player" className="relative isolate size-full overflow-hidden bg-background text-foreground">
      <div data-slot="player-stage" className="absolute inset-0">
        {children}
      </div>
      <div
        data-slot="player-chrome"
        data-visible={visible}
        className={cn(
          'pointer-events-none absolute inset-0 flex flex-col justify-between transition-[opacity,visibility] duration-200 motion-reduce:transition-none',
          !visible && 'invisible opacity-0',
        )}
      >
        <div className="flex items-start justify-between gap-8 bg-linear-to-b from-background via-background/80 to-transparent px-12 pt-8 pb-16">
          <div>{back && <BackHint label={back} />}</div>
          {badge && <div data-slot="player-badge">{badge}</div>}
        </div>
        <div className="flex flex-col gap-4 bg-linear-to-t from-background via-background/85 via-70% to-transparent px-12 pt-24 pb-8">
          {upNext && <div data-slot="player-up-next">{upNext}</div>}
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="truncate type-page-title">{title}</h1>
            {subtitle && <p className="truncate type-body text-muted-foreground">{subtitle}</p>}
          </div>
          <SeekBar {...seek} />
          {note && <div className="type-body text-muted-foreground">{note}</div>}
          <HintBar />
        </div>
      </div>
    </div>
  )
}
