// Sound cues for timed screens: a sine-tone chime (a short attack, a slow
// fade) from Web Audio, spoken lines as audio clips played through the same
// context (the browser's speech synthesis only for a line with no clip), and
// a vibration on Android.
//
// Browsers block sound until the person has clicked or tapped, so a
// session's start button calls unlockAudio() from its click; every cue
// before that is silently dropped rather than played late. Everything
// here is a no-op where the browser can't make the sound
// (docs/foundation/timed-screens.md "Sound").
//
// A chime can be booked ahead (`at`): it's scheduled on the Web
// Audio clock, so it strikes on time in a background tab, whose timers
// and frames the browser slows or stops. cancelCues() takes back every
// booked strike that hasn't sounded yet (on pause, skip or leaving), so a
// screen rebooks from its new position.
//
// On iOS the audio clock stops whenever the context is interrupted (speech
// speaking, a call, the lock screen) and booked strikes go silent or late.
// The context is resumed as soon as it stops, and once it runs again every
// booking is taken back and onCuesRecovered() callbacks fire, so the screen
// rebooks from where its run is now. Speech is the exception: a line starting
// to speak is itself what stops the context, and resuming it then takes the
// audio back and cuts the line off partway, so while a line is being spoken
// the resume waits for its end (or hush(), or a fallback for a line whose end
// never comes). cuesInSync() catches the case
// where no statechange came, by comparing the audio clock with Date.now().
//
// A screen books at its start click, while the context is still starting and
// its clock stands still. That isn't drift: cuesInSync() is true until the
// context first runs. Its first run anchors the comparison afresh, takes back
// the bookings still to come (a booking whose start the clock has reached,
// such as a line said at the click, plays on) and fires onCuesRecovered()
// once, so the screen books once more from where its run is.
//
// Spoken lines are clips (loadLines(), from the app's /voice/lines, which
// useVoiceLines fetches): say() books a loaded line's clip on the audio clock
// like a chime, in the same bookings, so cancelCues(), cuesInSync() and a
// recovery cover lines too and a screen rebooks them with its chimes. Speech
// and Web Audio fight over iOS's audio session (every line interrupted the
// context, and a resume cut the line off), so with clips the two never mix.
// A line with no clip falls back to speech, with the rule above.
//
// createAudioCues takes the browser's APIs, so the rules are unit tested
// against fakes (tests/audio-cues.test.ts); the functions exported below
// are one shared instance over the real ones.

export type ChimeOptions = {
  /** Frequency in Hz (default 660, an E5). */
  pitch?: number
  /** 0 to 1 at the chime's peak (default 0.25). */
  volume?: number
  /** Milliseconds from strike to silence (default 1200). */
  duration?: number
}

export type CueTime = {
  /**
   * When to strike, in `Date.now()` milliseconds, booked on the audio
   * clock so it's on time in a background tab. Left out, or already past,
   * it strikes now.
   */
  at?: number
}

export type SequenceOptions = CueTime & {
  /** Milliseconds between one chime's strike and the next's (default 180). */
  spacing?: number
}

/** A chime or sequence as booked. */
export type Cue = {
  /** Takes back its strikes that haven't sounded yet; one already sounding rings out. */
  cancel: () => void
}

export type SayOptions = CueTime & {
  /** A BCP 47 tag for the speech fallback; the browser's default voice when left out. */
  lang?: string
  /** 0.1 to 10 (default 1), for the speech fallback; a clip plays at its own pace. */
  rate?: number
  /** 0 to 1 (default 1). */
  volume?: number
}

/** A rendered line: its text, as say() is given it, and its clip's bytes (a WAV). */
export type VoiceLineClip = { text: string; data: ArrayBuffer }

export type AudioCuesEnvironment = {
  AudioContext?: new () => AudioContext
  /** `speaking` and `pending` let hush() leave alone a speech that has nothing to stop. */
  speechSynthesis?: Pick<SpeechSynthesis, 'speak' | 'cancel'> & Partial<Pick<SpeechSynthesis, 'speaking' | 'pending'>>
  SpeechSynthesisUtterance?: new (text?: string) => SpeechSynthesisUtterance
  vibrate?: (pattern: number | number[]) => boolean
  /** The clock `at` is read on (default `Date.now`). */
  now?: () => number
  /** The page, for noticing it's visible again after the audio stopped. */
  document?: Pick<Document, 'addEventListener' | 'visibilityState'>
  /** For the fallback that ends a line whose end never comes (default the global one). */
  setTimeout?: (callback: () => void, ms: number) => unknown
}

export type AudioCues = {
  /** Call from the click or tap that starts a session; sound is allowed from then on. */
  unlockAudio: () => void
  chime: (options?: ChimeOptions & CueTime) => Cue
  /** Several chimes in a row (a closing pair), `spacing` apart, from `at`. */
  sequence: (chimes: ChimeOptions[], options?: SequenceOptions) => Cue
  /** Takes back every booked strike that hasn't sounded yet. */
  cancelCues: () => void
  /**
   * Calls `callback` when the audio runs again after something stopped it (a
   * call, a notification, speech, the lock screen on iOS). The package has
   * already taken back every booked strike by then, since they would strike
   * late, so the callback books again from where the run is now. Also called
   * once when the context first runs with cues booked from the start click:
   * those still to come are taken back by then (one already due plays on).
   * Returns the unsubscribe.
   */
  onCuesRecovered: (callback: () => void) => () => void
  /**
   * False when the audio clock has drifted from `Date.now()` by more than
   * 250 ms since the bookings were made, or the audio is stopped: rebook
   * (`cancelCues()`, then book again). True when nothing is booked, and until
   * the context first runs. Check it on a tick, for where no recovery was
   * announced. `now` is for tests.
   */
  cuesInSync: (now?: number) => boolean
  /**
   * Holds each line's clip and decodes it, so say() plays it. Resolves when
   * they're decoded; a clip that won't decode is left out, and its line
   * falls back to speech. A line already loaded is kept.
   */
  loadLines: (lines: readonly VoiceLineClip[]) => Promise<void>
  /** Whether `text` has a decoded clip, so say() plays it rather than speaking it. */
  hasLine: (text: string) => boolean
  /**
   * Says `text`, now or booked `at`. A loaded line's clip is booked on the
   * audio clock like a chime: cancelCues() takes it back before it starts,
   * and a line starting while another sounds cuts that one off. A line with
   * no clip is spoken by the browser, cutting off any line still being
   * spoken, and nothing else cuts it short (a chime, cancelCues(), and an
   * interruption the line itself causes, on iOS, wait for it to end); a
   * future `at` holds it until then (cancelCues() takes it back), and it's
   * dropped if the page is hidden by then.
   */
  say: (text: string, options?: SayOptions) => void
  /**
   * Stops every line sounding, being spoken or booked. Chimes ring on. The
   * browser's speech is cancelled only when a line is speaking or pending.
   */
  hush: () => void
  /** A vibration pattern in milliseconds; Android only, a no-op elsewhere. */
  vibrate: (pattern: number | number[]) => void
}

const ATTACK = 0.015
// An exponential ramp can't reach zero, so a chime starts and ends here.
const SILENT = 0.0001
// How far the audio clock may drift from Date.now() before cuesInSync() says so.
const SYNC_MARGIN = 250
// A line whose end never comes (a browser that drops onend) holds an
// interrupted context's resume no longer than this, plus its length's worth.
const LINE_MS = 3000
const LINE_MS_PER_CHARACTER = 120

// A chime's strike or a line's clip, as booked. A line keeps its clip's own
// end, since a later line may cut it short and a cancel of that one puts it back.
type Strike = {
  start: number
  end: number
  source: AudioScheduledSourceNode
  gain: GainNode
  line?: { naturalEnd: number }
}

type Clip = { data?: ArrayBuffer; buffer?: AudioBuffer; decoding?: Promise<void>; failed?: boolean }

const NO_CUE: Cue = { cancel: () => {} }

export function createAudioCues(env: AudioCuesEnvironment): AudioCues {
  const now = env.now ?? Date.now
  let context: AudioContext | null = null
  // Strikes booked and not yet over, so a cancel can reach them.
  const booked = new Set<Strike>()
  // A resume asked for from a click: the context is still "suspended" for
  // a moment, and a chime from that same click should still play.
  let resuming = false
  // Whether the context has run, and whether it has stopped since: a context
  // that never ran is just waiting for the click.
  let everRan = false
  let stopped = false
  let watchingPage = false
  const recovered = new Set<() => void>()
  // The audio clock against Date.now() when the first of the current bookings
  // was made, for cuesInSync().
  let anchor: { audio: number; wall: number } | null = null
  // The line being spoken, if any: while it speaks, a stopped context waits
  // for its end to be resumed, since resuming it cuts the line off.
  let speaking: SpeechSynthesisUtterance | null = null
  const later = env.setTimeout ?? ((callback: () => void, ms: number) => globalThis.setTimeout(callback, ms))
  // Each line's clip, by its text, kept for the page's life.
  const clips = new Map<string, Clip>()
  // Speech held for a future `at` (a line with no clip): a cancel empties it.
  const held = new Set<object>()

  const playable = () => context !== null && (context.state === 'running' || resuming)

  const strike = (
    ctx: AudioContext,
    { pitch = 660, volume = 0.25, duration = 1200 }: ChimeOptions,
    delay: number,
  ): Strike => {
    const start = ctx.currentTime + Math.max(delay, 0) / 1000
    const end = start + Math.max(duration, 50) / 1000
    const peak = Math.min(Math.max(volume, SILENT), 1)
    const oscillator = ctx.createOscillator()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(pitch, start)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(SILENT, start)
    gain.gain.exponentialRampToValueAtTime(peak, start + ATTACK)
    gain.gain.exponentialRampToValueAtTime(SILENT, end)
    oscillator.connect(gain).connect(ctx.destination)
    oscillator.start(start)
    oscillator.stop(end + 0.05)
    return track(ctx, { start, end, source: oscillator, gain })
  }

  const track = (ctx: AudioContext, booking: Strike): Strike => {
    for (const old of booked) if (old.end < ctx.currentTime) booked.delete(old)
    if (booked.size === 0) anchor = { audio: ctx.currentTime, wall: now() }
    booked.add(booking)
    booking.source.onended = () => booked.delete(booking)
    return booking
  }

  const stopAt = (booking: Strike, time: number) => {
    try {
      booking.source.stop(time)
    } catch {
      // Already stopped (an older Safari also refuses a second stop()).
    }
  }

  // A line ends where the next booked line starts, or at its clip's end:
  // called whenever lines are booked or taken back.
  const recut = () => {
    const lines = [...booked].filter((booking) => booking.line).sort((a, b) => a.start - b.start)
    lines.forEach((booking, index) => {
      const next = lines[index + 1]
      const end = Math.min(booking.line!.naturalEnd, next ? next.start : Infinity)
      if (end === booking.end) return
      booking.end = end
      stopAt(booking, end)
    })
  }

  const bookLine = (ctx: AudioContext, buffer: AudioBuffer, delay: number, volume = 1): Strike => {
    const start = ctx.currentTime + Math.max(delay, 0) / 1000
    const end = start + buffer.duration
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(Math.min(Math.max(volume, 0), 1), start)
    source.connect(gain).connect(ctx.destination)
    source.start(start)
    const booking = track(ctx, { start, end, source, gain, line: { naturalEnd: end } })
    recut()
    return booking
  }

  // Silences a strike that hasn't sounded yet: one already sounding rings out,
  // unless `force`, for a clock that stood still (what was sounding is long over).
  const unbook = (ctx: AudioContext, booking: Strike, force = false) => {
    if (!booked.has(booking)) return
    if (!force && booking.start <= ctx.currentTime) return
    booked.delete(booking)
    try {
      booking.gain.disconnect()
      booking.source.stop()
    } catch {
      // Already stopped.
    }
  }

  const book = (ctx: AudioContext, strikes: Strike[]): Cue => ({
    cancel: () => {
      strikes.forEach((booking) => unbook(ctx, booking))
      recut()
    },
  })

  const delayUntil = (at: number | undefined) => (at === undefined ? 0 : at - now())

  const resume = (ctx: AudioContext) => {
    try {
      Promise.resolve(ctx.resume()).catch(() => {})
    } catch {
      // Not allowed yet: the next click or return to the page tries again.
    }
  }

  // Safari's own "interrupted" isn't in the DOM types, hence the string.
  const stoppedState = (state: string) => state !== 'running' && state !== 'closed'

  const announceRecovery = () => {
    for (const callback of [...recovered]) {
      try {
        callback()
      } catch {
        // One screen's callback failing mustn't keep the others from rebooking.
      }
    }
  }

  // The context's first run, after the start click: what was booked while it
  // was starting was booked on a clock standing still. The bookings still to
  // come are taken back (one whose start has come plays on, and held speech
  // is left to its own timer), the comparison is anchored from now, and the
  // screen books once more from where its run is.
  const firstRun = (ctx: AudioContext) => {
    if (booked.size === 0) return
    for (const booking of [...booked]) unbook(ctx, booking)
    recut()
    anchor = { audio: ctx.currentTime, wall: now() }
    announceRecovery()
  }

  // Called on every statechange, on the page becoming visible again and
  // after unlockAudio()'s resume: notices the audio stopping (and resumes
  // it) and running again (and says so).
  const check = () => {
    const ctx = context
    if (!ctx) return
    if (ctx.state === 'running') {
      if (!everRan) {
        everRan = true
        firstRun(ctx)
        return
      }
      if (!stopped) return
      stopped = false
      for (const booking of [...booked]) unbook(ctx, booking, true)
      held.clear()
      anchor = null
      announceRecovery()
    } else if (everRan && stoppedState(ctx.state)) {
      stopped = true
      if (!speaking) resume(ctx)
    }
  }

  // The line has ended (or been cut off by hush()): a context it stopped is
  // resumed now. A line cut off by the next say() isn't the one speaking.
  const lineOver = (line: SpeechSynthesisUtterance | null) => {
    if (!line || speaking !== line) return
    speaking = null
    if (context && stopped) resume(context)
  }

  // Made by unlockAudio(), or earlier by loadLines() to decode clips: a
  // context made before the click waits, suspended, and plays nothing until
  // unlockAudio() resumes it.
  const makeContext = (): AudioContext | null => {
    if (context || !env.AudioContext) return context
    try {
      context = new env.AudioContext()
      watch(context)
    } catch {
      context = null
    }
    return context
  }

  const decode = (text: string): Promise<void> => {
    const clip = clips.get(text)
    const ctx = context
    if (!clip || clip.buffer || clip.failed || !clip.data) return Promise.resolve()
    if (clip.decoding) return clip.decoding
    if (!ctx) return Promise.resolve()
    const data = clip.data
    clip.decoding = new Promise<void>((resolve) => {
      let settled = false
      const done = (buffer: AudioBuffer | null) => {
        if (settled) return
        settled = true
        if (buffer) clip.buffer = buffer
        else clip.failed = true
        clip.data = undefined
        clip.decoding = undefined
        resolve()
      }
      try {
        // decodeAudioData takes the bytes over (detaches them): it gets a copy.
        // An older Safari answers only through the callbacks.
        const promise = ctx.decodeAudioData(data.slice(0), done, () => done(null)) as Promise<AudioBuffer> | undefined
        promise?.then?.(done, () => done(null))
      } catch {
        done(null)
      }
    })
    return clip.decoding
  }

  // A line sounding now is cut off where the speech fallback starts.
  const cutSounding = () => {
    if (!context) return
    const at = context.currentTime
    for (const booking of booked) if (booking.line && booking.start <= at && booking.end > at) {
      booking.end = at
      booking.line.naturalEnd = at
      stopAt(booking, at)
    }
  }

  const speak = (text: string, { lang, rate, volume }: SayOptions) => {
    if (!env.speechSynthesis || !env.SpeechSynthesisUtterance) return
    cutSounding()
    try {
      // The line cut off here ends without letting a stopped context go:
      // the next one speaks straight after.
      speaking = null
      env.speechSynthesis.cancel()
      const line = new env.SpeechSynthesisUtterance(text)
      if (lang) line.lang = lang
      if (rate !== undefined) line.rate = rate
      if (volume !== undefined) line.volume = volume
      const over = () => lineOver(line)
      line.onend = over
      line.onerror = over
      speaking = line
      env.speechSynthesis.speak(line)
      later(over, LINE_MS + text.length * LINE_MS_PER_CHARACTER)
    } catch {
      // Speech unavailable: the cue is dropped.
      speaking = null
      if (context && stopped) resume(context)
    }
  }

  // Whether a line of the browser's speech is speaking or waiting to.
  const speechBusy = () => {
    if (speaking) return true
    try {
      return !!(env.speechSynthesis?.speaking || env.speechSynthesis?.pending)
    } catch {
      return false
    }
  }

  const stopSpeech = () => {
    try {
      env.speechSynthesis?.cancel()
    } catch {
      // Nothing to stop.
    }
    lineOver(speaking)
  }

  const watch = (ctx: AudioContext) => {
    ctx.addEventListener?.('statechange', check)
    const page = env.document
    if (page && !watchingPage) {
      watchingPage = true
      page.addEventListener('visibilitychange', () => {
        if (page.visibilityState === 'visible') check()
      })
    }
  }

  return {
    unlockAudio() {
      if (env.AudioContext) {
        try {
          makeContext()
          if (!context) throw new Error('No Web Audio')
          for (const text of clips.keys()) void decode(text)
          check()
          if (context.state !== 'running' && context.state !== 'closed') {
            resuming = true
            const done = () => {
              resuming = false
              check()
            }
            context.resume().then(done, done)
          }
        } catch {
          context = null
        }
      }
      // iOS speaks only once speech has started from a gesture: a silent,
      // empty line here lets later cues through. Only where a line may still
      // be spoken: with every line's clip decoded there's no speech at all,
      // and so no primer to interrupt the audio or be cut off.
      const speechNeeded = clips.size === 0 || [...clips.values()].some((clip) => !clip.buffer)
      if (speechNeeded && env.speechSynthesis && env.SpeechSynthesisUtterance) {
        try {
          const primer = new env.SpeechSynthesisUtterance('')
          primer.volume = 0
          env.speechSynthesis.speak(primer)
        } catch {
          // No speech: say() stays a no-op.
        }
      }
    },
    chime({ at, ...options } = {}) {
      if (!playable() || !context) return NO_CUE
      return book(context, [strike(context, options, delayUntil(at))])
    },
    sequence(chimes, { spacing = 180, at } = {}) {
      if (!playable() || !context) return NO_CUE
      const ctx = context
      const delay = Math.max(delayUntil(at), 0)
      return book(
        ctx,
        chimes.map((options, index) => strike(ctx, options, delay + index * spacing)),
      )
    },
    cancelCues() {
      held.clear()
      if (!context) return
      const ctx = context
      for (const booking of [...booked]) unbook(ctx, booking)
      recut()
    },
    onCuesRecovered(callback) {
      recovered.add(callback)
      return () => void recovered.delete(callback)
    },
    cuesInSync(at = now()) {
      if (!context || !everRan || !anchor || booked.size === 0) return true
      if (stopped) return false
      const audioElapsed = (context.currentTime - anchor.audio) * 1000
      return Math.abs(audioElapsed - (at - anchor.wall)) <= SYNC_MARGIN
    },
    loadLines(lines) {
      for (const { text, data } of lines) {
        const clip = clips.get(text)
        if (clip && !clip.failed) continue
        clips.set(text, { data })
      }
      if (lines.length > 0) makeContext()
      return Promise.all(lines.map(({ text }) => decode(text))).then(() => {})
    },
    hasLine(text) {
      return !!clips.get(text)?.buffer
    },
    say(text, { at, ...options } = {}) {
      const delay = delayUntil(at)
      const buffer = clips.get(text)?.buffer
      if (buffer && playable() && context) {
        // A line starting now cuts off one the browser is speaking.
        if (delay <= 0 && speaking) stopSpeech()
        bookLine(context, buffer, delay, options.volume)
        return
      }
      if (delay <= 0) {
        speak(text, options)
        return
      }
      const hold = {}
      held.add(hold)
      later(() => {
        if (!held.delete(hold)) return
        if (env.document?.visibilityState === 'hidden') return
        speak(text, options)
      }, delay)
    },
    hush() {
      held.clear()
      if (context) {
        const ctx = context
        for (const booking of [...booked]) if (booking.line) unbook(ctx, booking, true)
      }
      if (speechBusy()) stopSpeech()
    },
    vibrate(pattern) {
      try {
        env.vibrate?.(pattern)
      } catch {
        // No vibration motor, or not allowed here.
      }
    },
  }
}

/**
 * Whether this browser can vibrate: Android browsers can, iPhone browsers
 * can't. The same test vibrate() makes, so a Vibrate setting offered only
 * where this is true never sets something that does nothing. Read it once;
 * it doesn't change during a session.
 */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
}

let shared: AudioCues | null = null

function browserCues(): AudioCues {
  if (shared) return shared
  const win: (typeof window & { webkitAudioContext?: new () => AudioContext }) | undefined =
    typeof window === 'undefined' ? undefined : window
  shared = createAudioCues({
    AudioContext: win?.AudioContext ?? win?.webkitAudioContext,
    speechSynthesis: win?.speechSynthesis,
    SpeechSynthesisUtterance: win?.SpeechSynthesisUtterance,
    document: typeof document === 'undefined' ? undefined : document,
    vibrate: canVibrate() ? (pattern) => navigator.vibrate(pattern) : undefined,
  })
  return shared
}

/** Call from the click or tap that starts a session; sound is allowed from then on. */
export const unlockAudio: AudioCues['unlockAudio'] = () => browserCues().unlockAudio()
/**
 * A soft sine chime, now or booked `at` a `Date.now()` time; dropped before
 * unlockAudio() or where there's no Web Audio.
 */
export const chime: AudioCues['chime'] = (options) => browserCues().chime(options)
/** Several chimes `spacing` ms apart (a closing pair), now or from `at`. */
export const sequence: AudioCues['sequence'] = (chimes, options) => browserCues().sequence(chimes, options)
/** Takes back every booked chime that hasn't sounded yet: on pause, skip, back or leaving. */
export const cancelCues: AudioCues['cancelCues'] = () => browserCues().cancelCues()
/**
 * Calls back when the audio runs again after an interruption, with every
 * booked chime already taken back: book again from where the run is now.
 * Returns the unsubscribe (call it in an effect's cleanup).
 */
export const onCuesRecovered: AudioCues['onCuesRecovered'] = (callback) => browserCues().onCuesRecovered(callback)
/**
 * False when booked chimes have drifted from `Date.now()` (or the audio is
 * stopped): rebook. True until the audio first runs.
 */
export const cuesInSync: AudioCues['cuesInSync'] = (now) => browserCues().cuesInSync(now)
/**
 * Holds and decodes the clips of a screen's lines (useVoiceLines calls it),
 * so say() plays them through the cue context. Resolves when decoded.
 */
export const loadLines: AudioCues['loadLines'] = (lines) => browserCues().loadLines(lines)
/** Whether a line has a decoded clip (for a sound log, or a test). */
export const hasLine: AudioCues['hasLine'] = (text) => browserCues().hasLine(text)
/**
 * Says a line, now or booked `at`: its clip if loaded, booked like a chime,
 * else the browser's speech. A no-op with neither.
 */
export const say: AudioCues['say'] = (text, options) => browserCues().say(text, options)
/** Stops every line sounding, spoken or booked; chimes ring on. Leaves idle speech alone. */
export const hush: AudioCues['hush'] = () => browserCues().hush()
/** A vibration pattern in ms; Android only, a no-op elsewhere. */
export const vibrate: AudioCues['vibrate'] = (pattern) => browserCues().vibrate(pattern)
