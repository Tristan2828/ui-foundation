// A full-screen view for a timed screen (a paced timer, a step-by-step
// player, anything followed from across the room): the whole viewport over
// the app shell, inside the phone's safe-area insets. It's a modal dialog,
// so focus stays in it and Esc closes it through onOpenChange, and it's
// named by its title. It fades in, never zooms.
//
// Optional: a "Full screen" control that also asks the browser for real
// fullscreen and quietly isn't there where the browser can't (iOS Safari
// on a phone), and keepAwake, which holds a screen wake lock while open and
// its condition holds (`keepAwake={running}`). `align="center"` centres the
// content. `chrome="auto"` is for a reader or player: the header steps aside
// after a pause and comes back on the pointer moving, a tap or a key, or
// focus reaching it; Esc closes the view either way.
// `dark` renders the view in the dark theme whatever the app's (the dark
// stage): the dark tokens are scoped to the view, so the page under
// it keeps its own. SessionStage, below, is the stage under the header, and
// SessionStageTime the big time on it, which gives way on a short screen.
// Recipes for its states in Playwright: docs/foundation/timed-screens.md.
import * as React from 'react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { Maximize2Icon, Minimize2Icon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogPortal, DialogTitle } from '@/components/ui/dialog'
import { useWakeLock } from '@/hooks/use-wake-lock'

export type SessionViewProps = {
  open: boolean
  /** Called with false on Esc and on the Close button. */
  onOpenChange: (open: boolean) => void
  /** Names the view for screen readers, and heads it on screen. */
  title: React.ReactNode
  children: React.ReactNode
  /**
   * Hold a screen wake lock while the view is open and this is true
   * (useWakeLock). Any condition: `keepAwake={running}` keeps the screen lit
   * only while the run counts, with no second useWakeLock beside the view.
   */
  keepAwake?: boolean
  /** Show a "Full screen" control that asks the browser for real fullscreen too. */
  fullscreenControl?: boolean
  /** What takes focus on open (default: the first focusable control, which is the header's). */
  initialFocus?: DialogPrimitive.Popup.Props['initialFocus']
  /** Render the view with the dark theme's tokens, whatever the app's theme. */
  dark?: boolean
  /** `center` centres `children` in the view both ways (a timed screen's run); default `start`. */
  align?: SessionAlign
  /**
   * `auto` (a reader or player): the header lies over the content and steps
   * aside after a pause, coming back while the pointer moves, on a tap or a
   * key, and while focus is in it. Focus starts on the view itself unless
   * `initialFocus` says otherwise. Default `always`: the header always shows.
   */
  chrome?: 'always' | 'auto'
  /** On the area below the header, which holds `children`. */
  className?: string
}

export type SessionAlign = 'start' | 'center'

// The safe variants keep content taller than the view scrollable from its top.
const ALIGN: Record<SessionAlign, string | undefined> = {
  start: undefined,
  center: 'items-center-safe justify-center-safe',
}

// How long the header of a `chrome="auto"` view stays after the last movement.
const CHROME_PAUSE = 3000

export function SessionView({
  open,
  onOpenChange,
  title,
  children,
  keepAwake = false,
  fullscreenControl = false,
  initialFocus,
  dark = false,
  align = 'start',
  chrome = 'always',
  className,
}: SessionViewProps) {
  useWakeLock(open && keepAwake)
  const fullscreen = useDocumentFullscreen(open)
  const popup = React.useRef<HTMLDivElement>(null)
  const auto = chrome === 'auto'

  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogPortal>
        <DialogPrimitive.Popup
          data-slot="session-view"
          data-look={dark ? 'dark' : undefined}
          ref={popup}
          initialFocus={initialFocus ?? (auto ? popup : undefined)}
          className={cn(
            'fixed inset-0 z-50 flex flex-col bg-background text-foreground outline-none',
            // theme.css's .dark block remaps the tokens for this subtree only.
            dark && 'dark scheme-dark',
            // The insets are 0 unless the page's viewport meta has viewport-fit=cover.
            'pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]',
            'duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
          )}
        >
          <SessionHeader auto={auto}>
            <DialogTitle className="min-w-0 flex-1 truncate type-section-title">{title}</DialogTitle>
            {fullscreenControl && fullscreen.supported && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Full Screen"
                aria-pressed={fullscreen.active}
                onClick={fullscreen.toggle}
              >
                {fullscreen.active ? <Minimize2Icon /> : <Maximize2Icon />}
              </Button>
            )}
            <DialogClose render={<Button variant="ghost" size="icon" aria-label="Close" />}>
              <XIcon />
            </DialogClose>
          </SessionHeader>
          <div className={cn('flex min-h-0 flex-1 flex-col overflow-auto px-4 pb-4', auto && 'pt-4', ALIGN[align], className)}>
            {children}
          </div>
        </DialogPrimitive.Popup>
      </DialogPortal>
    </Dialog>
  )
}

// The header. With `auto` it lies over the content, below the top inset, and
// steps aside (faded out, but still in the dialog's focus order and named
// for screen readers) once CHROME_PAUSE passes with no pointer movement, tap
// or key; any of those brings it back, and it stays while the pointer is on
// it or focus is in it. Mounted with the popup, so each open starts shown.
function SessionHeader({ auto, children }: { auto: boolean; children: React.ReactNode }) {
  const [shown, setShown] = React.useState(true)
  const held = React.useRef({ pointer: false, focus: false })
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const schedule = React.useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (!held.current.pointer && !held.current.focus) setShown(false)
    }, CHROME_PAUSE)
  }, [])

  React.useEffect(() => {
    if (!auto) return
    // The view covers the viewport, so any movement on the page is on it.
    const wake = () => {
      setShown(true)
      schedule()
    }
    schedule()
    window.addEventListener('pointermove', wake)
    window.addEventListener('pointerdown', wake)
    window.addEventListener('keydown', wake)
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [auto, schedule])

  if (!auto) return <header className="flex items-center gap-1 px-4 py-2">{children}</header>

  const hold = (which: 'pointer' | 'focus', on: boolean) => {
    held.current[which] = on
    if (on) setShown(true)
    else schedule()
  }

  return (
    <header
      data-chrome={shown ? 'shown' : 'hidden'}
      onPointerEnter={() => hold('pointer', true)}
      onPointerLeave={() => hold('pointer', false)}
      onFocus={() => hold('focus', true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) hold('focus', false)
      }}
      className={cn(
        'absolute inset-x-0 top-[env(safe-area-inset-top)] z-10 flex items-center gap-1 bg-background/90 px-4 py-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]',
        'transition-opacity duration-200 motion-reduce:transition-none',
        !shown && 'pointer-events-none opacity-0',
      )}
    >
      {children}
    </header>
  )
}

// The whole page in the browser's fullscreen (not the view's own element:
// popups inside the view portal to <body>, and would vanish outside a
// fullscreen element). Followed through `fullscreenchange`, since the
// browser's own Esc leaves it too. Left when the view closes, if the view
// was what entered it.
function useDocumentFullscreen(open: boolean) {
  const [supported] = React.useState(
    () => typeof document !== 'undefined' && document.fullscreenEnabled === true && !!document.documentElement.requestFullscreen,
  )
  const [active, setActive] = React.useState(false)
  const entered = React.useRef(false)

  React.useEffect(() => {
    if (!supported) return
    const onChange = () => {
      const now = document.fullscreenElement !== null
      setActive(now)
      if (!now) entered.current = false
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [supported])

  React.useEffect(() => {
    if (open || !entered.current) return
    entered.current = false
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [open])

  React.useEffect(
    () => () => {
      if (entered.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    },
    [],
  )

  const toggle = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {})
      return
    }
    // Refused (no gesture, a policy, an iframe without allowfullscreen):
    // the view stays as it is, already covering the page.
    document.documentElement.requestFullscreen().then(
      () => (entered.current = true),
      () => {},
    )
  }

  return { supported, active, toggle }
}

export type SessionStageTone = 'neutral' | 'success' | 'info' | 'warning' | 'destructive'

// Each tone's solid fill (the glow) and its text shade (the lit time).
// Neutral glows with the foreground, faintly, and lights in it.
const STAGE_TONES: Record<SessionStageTone, { solid: string; text: string; wash: string }> = {
  neutral: { solid: 'var(--foreground)', text: 'var(--foreground)', wash: '8%' },
  success: { solid: 'var(--success)', text: 'var(--success-text)', wash: '24%' },
  info: { solid: 'var(--info)', text: 'var(--info-text)', wash: '24%' },
  warning: { solid: 'var(--warning)', text: 'var(--warning-text)', wash: '26%' },
  destructive: { solid: 'var(--destructive)', text: 'var(--destructive-text)', wash: '24%' },
}

export type SessionStageProps = React.ComponentProps<'div'> & {
  /** The phase's tone: what the glow and `sessionStageLit` take. */
  tone?: SessionStageTone
  /** A soft wash of the tone behind the centre of the stage. */
  glow?: boolean
  /** `center` centres the stage's content both ways; default `start`. */
  align?: SessionAlign
  /**
   * Make the stage a size container, so what's inside can size by its height
   * as well as its width (`cqb`, `cqmin`) and query its orientation, and
   * `SessionStageTime` can give way. Its height must then come from around it,
   * as it does under `SessionView`: a stage in a box of automatic height would
   * collapse. Default false, where the stage's content can still give it height.
   */
  fit?: boolean
}

// The stage: the area a timed screen draws its run in, filling the view
// below the header. It sets --stage-tone (the tone's solid) and
// --stage-tone-text (its text shade) for what's inside, and with `glow` a
// radial wash of the tone on the page colour, fading out to the edges. Made
// for a dark SessionView, where the wash reads as light; on a light page it
// is a faint tint.
export function SessionStage({
  tone = 'neutral',
  glow = false,
  align = 'start',
  fit = false,
  className,
  style,
  ...props
}: SessionStageProps) {
  const t = STAGE_TONES[tone]
  return (
    <div
      data-slot="session-stage"
      data-tone={tone}
      data-glow={glow || undefined}
      className={cn(
        'relative flex min-h-0 flex-1 flex-col',
        fit && '@container-[size]',
        ALIGN[align],
        glow &&
          'bg-[radial-gradient(ellipse_70%_60%_at_50%_52%,color-mix(in_oklab,var(--stage-tone)_var(--stage-wash),var(--background))_0,var(--background)_75%)]',
        className,
      )}
      style={
        { '--stage-tone': t.solid, '--stage-tone-text': t.text, '--stage-wash': t.wash, ...style } as React.CSSProperties
      }
      {...props}
    />
  )
}

export type SessionStageTimeProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  /**
   * The time's size when there is room: any CSS length (`17cqi`,
   * `clamp(52px,17cqi,330px)`). Container units are the stage's. Pick one
   * whose longest text fits the stage's width: only the height is fitted.
   */
  size: string
  /** The least it shrinks to (a CSS length). Below it, what's around it has to scroll. Default `0px`. */
  minSize?: string
  children: React.ReactNode
}

// The big time on a SessionStage with `fit`: `size` tall when there is room,
// and the first thing to shrink when there isn't. The outer box is `size`
// tall and takes the whole shortfall before any sibling that can shrink; the
// figures are the smaller of `size` and the box's height. It must be a child
// of a column flexbox whose height is bounded (`min-h-0` up to the stage; the
// stage itself is one), with its siblings `shrink-0`. `className` and the
// other props go on the figures' element, so `role="timer"` is their own box;
// a font size or line height in `className` is dropped, since either would
// undo the fit.
export function SessionStageTime({ size, minSize = '0px', className, ...props }: SessionStageTimeProps) {
  return (
    <div
      data-slot="session-stage-time-box"
      style={{ fontSize: size, minHeight: minSize }}
      className="@container-[size] flex w-full shrink-[1000] grow-0 basis-[1em] items-center justify-center"
    >
      <div
        data-slot="session-stage-time"
        className={cn('whitespace-nowrap', className, 'text-[min(1em,100cqh)] leading-none')}
        {...props}
      />
    </div>
  )
}

/** The big time on a stage: the tone's text shade, with a glow of the tone around the figures. */
export const sessionStageLit =
  'text-[var(--stage-tone-text)] [text-shadow:0_0_0.3em_color-mix(in_oklab,var(--stage-tone)_55%,transparent)]'

/** A quiet outline control on a stage: no fill, a faint border, dimmed text that brightens on hover. */
export const sessionStageQuiet =
  'border-foreground/25 bg-transparent text-muted-foreground shadow-none hover:border-foreground hover:bg-transparent hover:text-foreground dark:border-foreground/25 dark:bg-transparent dark:hover:border-foreground dark:hover:bg-transparent'

/** The main control on a stage (Start, Done): an outline too, in the foreground colour. */
export const sessionStageMain =
  'border-foreground bg-transparent text-foreground shadow-none hover:bg-foreground/10 hover:text-foreground dark:border-foreground dark:bg-transparent dark:hover:bg-foreground/10'
