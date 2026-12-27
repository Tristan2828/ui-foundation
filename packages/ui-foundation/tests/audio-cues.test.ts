// The audio cues (src/lib/audio-cues.ts) against a fake Web Audio and speech synthesis that record what
// they're asked: silent before unlockAudio(), envelopes, sequences, booked chimes and cancels, and no-ops without the API.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAudioCues } from '../src/lib/audio-cues'

type Strike = { pitch: number; start: number; stop: number; gain: [string, number, number][]; cancelled: boolean }

// A line's clip as booked: its buffer's text, when it starts, every stop() asked of it, its volume.
type Played = { text: string; start: number; stops: (number | undefined)[]; volume: number; cancelled: boolean }

function fakeAudio(initialState: AudioContextState = 'suspended') {
  const contexts: FakeContext[] = []
  const strikes: Strike[] = []
  const played: Played[] = []
  // Each decode asked for, by the clip's text (the fake bytes are the text).
  const decoded: string[] = []

  class FakeContext {
    state: AudioContextState = initialState
    currentTime = 10
    destination = {}
    resumes = 0
    // Set false to leave it stuck, as iOS does while a call is on.
    resumeWorks = true
    private listeners: (() => void)[] = []
    // A chime makes its oscillator, then its gain: both record here.
    private building: Strike | null = null
    constructor() {
      contexts.push(this)
    }
    addEventListener(type: string, listener: () => void) {
      if (type === 'statechange') this.listeners.push(listener)
    }
    removeEventListener(type: string, listener: () => void) {
      if (type === 'statechange') this.listeners = this.listeners.filter((other) => other !== listener)
    }
    suspends = 0
    suspend() {
      this.suspends++
      return Promise.resolve().then(() => this.change('suspended'))
    }
    closes = 0
    close() {
      this.closes++
      this.change('closed')
      return Promise.resolve()
    }
    // The browser changing the state, and saying so.
    change(state: string) {
      this.state = state as AudioContextState
      this.listeners.forEach((listener) => listener())
    }
    resume() {
      this.resumes++
      if (!this.resumeWorks) return Promise.reject(new Error('not allowed'))
      return Promise.resolve().then(() => this.change('running'))
    }
    createOscillator() {
      const strike: Strike = { pitch: 0, start: 0, stop: 0, gain: [], cancelled: false }
      this.building = strike
      return {
        type: '',
        frequency: { setValueAtTime: (value: number) => (strike.pitch = value) },
        connect: (node: unknown) => node,
        start: (time: number) => {
          strike.start = time
          strikes.push(strike)
        },
        stop: (time?: number) => {
          if (time !== undefined) strike.stop = time
        },
        onended: null,
      }
    }
    // A clip's bytes are its text, and it lasts a second per character; a
    // clip with "broken" in it won't decode.
    decodeAudioData(data: ArrayBuffer) {
      const text = new TextDecoder().decode(data)
      decoded.push(text)
      if (text.includes('broken')) return Promise.reject(new Error('EncodingError'))
      return Promise.resolve({ duration: text.length, text } as unknown as AudioBuffer)
    }
    createBufferSource() {
      const line: Played = { text: '', start: 0, stops: [], volume: 1, cancelled: false }
      const strike: Strike = { pitch: 0, start: 0, stop: 0, gain: [], cancelled: false }
      this.building = strike
      const source = {
        buffer: null as (AudioBuffer & { text: string }) | null,
        connect: (node: unknown) => node,
        start: (time: number) => {
          line.text = source.buffer!.text
          line.start = time
          played.push(line)
        },
        stop: (time?: number) => void line.stops.push(time),
        onended: null,
      }
      // Its gain, made next, reports a cancel and the volume here.
      this.line = line
      return source
    }
    private line: Played | null = null
    createGain() {
      const strike = this.building!
      const line = this.line
      this.line = null
      if (line) {
        return {
          gain: { setValueAtTime: (value: number) => (line.volume = value) },
          connect: (node: unknown) => node,
          disconnect: () => (line.cancelled = true),
        }
      }
      return {
        gain: {
          setValueAtTime: (value: number, time: number) => strike.gain.push(['set', value, time]),
          exponentialRampToValueAtTime: (value: number, time: number) => strike.gain.push(['ramp', value, time]),
        },
        connect: (node: unknown) => node,
        disconnect: () => (strike.cancelled = true),
      }
    }
  }
  return { AudioContext: FakeContext as unknown as new () => AudioContext, contexts, strikes, played, decoded }
}

function fakeSpeech() {
  const spoken: { text: string; volume: number; lang: string }[] = []
  // Each line as spoken, so a test can end it (onend) as the browser would.
  const lines: SpeechSynthesisUtterance[] = []
  let cancels = 0
  // What the browser reports: a line speaking, or queued to.
  const state = { speaking: false, pending: false }
  class Utterance {
    volume = 1
    lang = ''
    rate = 1
    constructor(public text = '') {}
  }
  return {
    env: {
      speechSynthesis: {
        speak: (line: SpeechSynthesisUtterance) => {
          lines.push(line)
          spoken.push({ text: line.text, volume: line.volume, lang: line.lang })
        },
        cancel: () => void cancels++,
        get speaking() {
          return state.speaking
        },
        get pending() {
          return state.pending
        },
      },
      SpeechSynthesisUtterance: Utterance as unknown as new (text?: string) => SpeechSynthesisUtterance,
    },
    spoken,
    lines,
    state,
    get cancels() {
      return cancels
    },
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('audio cues', () => {
  it('drops a chime before unlockAudio(), rather than playing it late', () => {
    const audio = fakeAudio()
    const cues = createAudioCues({ AudioContext: audio.AudioContext })
    cues.chime()
    expect(audio.contexts).toHaveLength(0)
    expect(audio.strikes).toHaveLength(0)
  })

  it('unlockAudio() makes one context and resumes it; a chime in the same click plays', async () => {
    const audio = fakeAudio()
    const cues = createAudioCues({ AudioContext: audio.AudioContext })
    cues.unlockAudio()
    cues.chime({ pitch: 523 })
    expect(audio.contexts).toHaveLength(1)
    expect(audio.contexts[0].resumes).toBe(1)
    expect(audio.strikes.map((s) => s.pitch)).toEqual([523])
    await settle()
    cues.unlockAudio()
    expect(audio.contexts).toHaveLength(1)
    expect(audio.contexts[0].resumes).toBe(1)
  })

  it('a chime rises in 15ms and fades over its duration, from and to near silence', () => {
    const audio = fakeAudio('running')
    const cues = createAudioCues({ AudioContext: audio.AudioContext })
    cues.unlockAudio()
    cues.chime({ volume: 0.5, duration: 1000 })
    const [strike] = audio.strikes
    expect(strike.start).toBe(10)
    expect(strike.gain).toEqual([
      ['set', 0.0001, 10],
      ['ramp', 0.5, 10.015],
      ['ramp', 0.0001, 11],
    ])
    expect(strike.stop).toBeCloseTo(11.05)
  })

  it('a sequence strikes each chime `spacing` apart', () => {
    const audio = fakeAudio('running')
    const cues = createAudioCues({ AudioContext: audio.AudioContext })
    cues.unlockAudio()
    cues.sequence([{ pitch: 660 }, { pitch: 880 }], { spacing: 250 })
    expect(audio.strikes.map((s) => [s.pitch, s.start])).toEqual([
      [660, 10],
      [880, 10.25],
    ])
  })

  it('a chime booked `at` a later time is scheduled that far ahead on the audio clock', () => {
    const audio = fakeAudio('running')
    let time = 50_000
    const cues = createAudioCues({ AudioContext: audio.AudioContext, now: () => time })
    cues.unlockAudio()
    cues.chime({ pitch: 523, at: 52_500 })
    cues.sequence([{ pitch: 660 }, { pitch: 880 }], { spacing: 250, at: 60_000 })
    // Already past: it strikes now, as chime() does.
    time = 61_000
    cues.chime({ pitch: 440, at: 60_000 })
    expect(audio.strikes.map((s) => [s.pitch, s.start])).toEqual([
      [523, 12.5],
      [660, 20],
      [880, 20.25],
      [440, 10],
    ])
  })

  it('cancelCues() takes back every strike not yet sounded, and leaves one sounding to ring out', () => {
    const audio = fakeAudio('running')
    const cues = createAudioCues({ AudioContext: audio.AudioContext, now: () => 0 })
    cues.unlockAudio()
    cues.chime({ pitch: 440 })
    cues.chime({ pitch: 523, at: 5_000 })
    cues.sequence([{ pitch: 660 }, { pitch: 880 }], { at: 9_000 })
    audio.contexts[0].currentTime = 10.5
    cues.cancelCues()
    expect(audio.strikes.map((s) => [s.pitch, s.cancelled])).toEqual([
      [440, false],
      [523, true],
      [660, true],
      [880, true],
    ])
    // Booking again after a cancel works as before.
    cues.chime({ pitch: 523, at: 5_000 })
    expect(audio.strikes.at(-1)).toMatchObject({ pitch: 523, cancelled: false })
  })

  it("a cue's own cancel() takes back only its strikes, the rest of a sequence included", () => {
    const audio = fakeAudio('running')
    const cues = createAudioCues({ AudioContext: audio.AudioContext, now: () => 0 })
    cues.unlockAudio()
    const pair = cues.sequence([{ pitch: 660 }, { pitch: 880 }], { spacing: 1_000 })
    const later = cues.chime({ pitch: 523, at: 5_000 })
    // The first of the pair has struck; the second hasn't.
    audio.contexts[0].currentTime = 10.5
    pair.cancel()
    expect(audio.strikes.map((s) => [s.pitch, s.cancelled])).toEqual([
      [660, false],
      [880, true],
      [523, false],
    ])
    later.cancel()
    expect(audio.strikes.at(-1)!.cancelled).toBe(true)
  })

  it('a booking before unlockAudio() is dropped, and its cancel() does nothing', () => {
    const audio = fakeAudio('running')
    const cues = createAudioCues({ AudioContext: audio.AudioContext })
    const cue = cues.chime({ at: Date.now() + 5_000 })
    cue.cancel()
    cues.cancelCues()
    expect(audio.strikes).toHaveLength(0)
  })

  it('a context suspended again later (iOS interrupts it) stays silent until the next unlock', async () => {
    const audio = fakeAudio()
    const cues = createAudioCues({ AudioContext: audio.AudioContext })
    cues.unlockAudio()
    await settle()
    audio.contexts[0].state = 'suspended'
    cues.chime()
    expect(audio.strikes).toHaveLength(0)
    cues.unlockAudio()
    cues.chime()
    expect(audio.strikes).toHaveLength(1)
  })

  it('say() cuts off the line before; hush() stops it', () => {
    const speech = fakeSpeech()
    const cues = createAudioCues(speech.env)
    cues.say('Next: stretch, 2 minutes', { lang: 'en-GB' })
    expect(speech.cancels).toBe(1)
    expect(speech.spoken).toEqual([{ text: 'Next: stretch, 2 minutes', volume: 1, lang: 'en-GB' }])
    cues.hush()
    expect(speech.cancels).toBe(2)
  })

  it('unlockAudio() primes speech with a silent, empty line (iOS)', () => {
    const speech = fakeSpeech()
    createAudioCues(speech.env).unlockAudio()
    expect(speech.spoken).toEqual([{ text: '', volume: 0, lang: '' }])
  })

  it('vibrate() passes the pattern on where there is a motor', () => {
    const patterns: (number | number[])[] = []
    const cues = createAudioCues({ vibrate: (pattern) => (patterns.push(pattern), true) })
    cues.vibrate([200, 100, 200])
    expect(patterns).toEqual([[200, 100, 200]])
  })

  it('every cue is a no-op where the browser has none of the APIs', () => {
    const cues = createAudioCues({})
    expect(() => {
      cues.unlockAudio()
      cues.chime()
      cues.sequence([{}, {}], { at: 1 }).cancel()
      cues.cancelCues()
      cues.say('Done')
      cues.hush()
      cues.vibrate(200)
    }).not.toThrow()
  })

  it('a context the browser refuses to create leaves every chime a no-op', () => {
    const Refusing = class {
      constructor() {
        throw new DOMException('Not allowed', 'NotAllowedError')
      }
    } as unknown as new () => AudioContext
    const cues = createAudioCues({ AudioContext: Refusing })
    expect(() => {
      cues.unlockAudio()
      cues.chime()
    }).not.toThrow()
  })
})

// On iOS the audio clock stops while the context is interrupted. The
// cues resume it, take back what was booked on the stopped clock, and say so.
describe('recovering from an interruption', () => {
  function fakePage() {
    const listeners: (() => void)[] = []
    return {
      visibilityState: 'hidden' as DocumentVisibilityState,
      addEventListener: (_type: string, listener: () => void) => void listeners.push(listener),
      show() {
        this.visibilityState = 'visible'
        listeners.forEach((listener) => listener())
      },
    }
  }

  const started = async (page?: ReturnType<typeof fakePage>) => {
    const audio = fakeAudio()
    let wall = 1000
    const cues = createAudioCues({
      AudioContext: audio.AudioContext,
      document: page as unknown as Pick<Document, 'addEventListener' | 'visibilityState'>,
      now: () => wall,
    })
    cues.unlockAudio()
    await settle()
    return { audio, cues, context: audio.contexts[0], advance: (ms: number) => (wall += ms) }
  }

  it('resumes a context that stops, then takes back its bookings and calls back once', async () => {
    const { audio, cues, context } = await started()
    const recovered = vi.fn()
    cues.onCuesRecovered(recovered)
    cues.chime({ at: 6000 })
    expect(audio.strikes[0].cancelled).toBe(false)

    context.change('interrupted')
    expect(context.resumes).toBe(2)
    expect(recovered).not.toHaveBeenCalled()
    await settle()

    expect(recovered).toHaveBeenCalledTimes(1)
    expect(audio.strikes[0].cancelled).toBe(true)
    cues.chime({ at: 6000 })
    expect(audio.strikes).toHaveLength(2)
  })

  it('takes back a strike the stopped clock had reached, too: it would ring on late', async () => {
    const { audio, cues, context } = await started()
    cues.chime()
    context.currentTime = 12
    context.change('suspended')
    await settle()
    expect(audio.strikes[0].cancelled).toBe(true)
  })

  it("the context's first run is not a recovery", async () => {
    const audio = fakeAudio()
    const cues = createAudioCues({ AudioContext: audio.AudioContext })
    const recovered = vi.fn()
    cues.onCuesRecovered(recovered)
    cues.unlockAudio()
    await settle()
    expect(audio.contexts[0].state).toBe('running')
    expect(recovered).not.toHaveBeenCalled()
  })

  it('a callback that unsubscribed is not called, and one that throws does not stop the others', async () => {
    const { cues, context } = await started()
    const gone = vi.fn()
    const after = vi.fn()
    cues.onCuesRecovered(gone)()
    cues.onCuesRecovered(() => {
      throw new Error('a screen failed')
    })
    cues.onCuesRecovered(after)
    context.change('interrupted')
    await settle()
    expect(gone).not.toHaveBeenCalled()
    expect(after).toHaveBeenCalledTimes(1)
  })

  it('a refused resume is tried again when the page is visible again', async () => {
    const page = fakePage()
    const { cues, context } = await started(page)
    const recovered = vi.fn()
    cues.onCuesRecovered(recovered)
    context.resumeWorks = false
    context.change('interrupted')
    await settle()
    expect(recovered).not.toHaveBeenCalled()

    context.resumeWorks = true
    page.show()
    await settle()
    expect(context.resumes).toBe(3)
    expect(recovered).toHaveBeenCalledTimes(1)
  })

  it('a click on unlockAudio() recovers a context whose change was never announced', async () => {
    const { cues, context } = await started()
    const recovered = vi.fn()
    cues.onCuesRecovered(recovered)
    context.state = 'interrupted' as AudioContextState
    cues.unlockAudio()
    await settle()
    expect(recovered).toHaveBeenCalledTimes(1)
  })

  it('works with a stand-in context that has no addEventListener', async () => {
    const audio = fakeAudio()
    Reflect.deleteProperty(audio.AudioContext.prototype, 'addEventListener')
    const cues = createAudioCues({ AudioContext: audio.AudioContext })
    expect(() => cues.unlockAudio()).not.toThrow()
    await settle()
    expect(() => cues.chime()).not.toThrow()
    expect(audio.strikes).toHaveLength(1)
  })
})

// On iOS a line starting to speak interrupts the audio context, and resuming
// the context then takes the audio back and cuts the line off partway: the
// resume waits for the line to end. Nothing but the next line or hush() stops one.
describe('a line being spoken', () => {
  const speaking = async () => {
    const audio = fakeAudio()
    const speech = fakeSpeech()
    const fallbacks: { callback: () => void; ms: number }[] = []
    const cues = createAudioCues({
      AudioContext: audio.AudioContext,
      ...speech.env,
      setTimeout: (callback, ms) => fallbacks.push({ callback, ms }),
    })
    cues.unlockAudio()
    await settle()
    const context = audio.contexts[0]
    const recovered = vi.fn()
    cues.onCuesRecovered(recovered)
    return { audio, speech, cues, context, recovered, fallbacks, resumes: context.resumes }
  }
  const end = (line: SpeechSynthesisUtterance) => line.onend?.(new Event('end') as SpeechSynthesisEvent)

  it('is not cut off by resuming the context its speaking stopped: the resume waits for its end', async () => {
    const { speech, cues, context, recovered, resumes } = await speaking()
    cues.say('Get ready. First: Plank')
    const cancels = speech.cancels
    context.change('interrupted')
    await settle()
    expect(context.resumes).toBe(resumes)
    expect(recovered).not.toHaveBeenCalled()

    end(speech.lines.at(-1)!)
    expect(context.resumes).toBe(resumes + 1)
    await settle()
    expect(recovered).toHaveBeenCalledTimes(1)
    expect(speech.cancels).toBe(cancels)
  })

  it('is not stopped by the next beep, a booked chime, a sequence or cancelCues()', async () => {
    const { audio, speech, cues } = await speaking()
    cues.say('4')
    const cancels = speech.cancels
    cues.chime()
    cues.chime({ at: Date.now() + 1000 })
    cues.sequence([{ pitch: 523 }, { pitch: 784 }])
    cues.cancelCues()
    expect(audio.strikes).toHaveLength(4)
    expect(speech.cancels).toBe(cancels)
  })

  it('hush() stops it and lets the waiting resume go at once', async () => {
    const { speech, cues, context, recovered, resumes } = await speaking()
    cues.say('Rest. Next: Plank')
    context.change('interrupted')
    const cancels = speech.cancels
    cues.hush()
    expect(speech.cancels).toBe(cancels + 1)
    expect(context.resumes).toBe(resumes + 1)
    await settle()
    expect(recovered).toHaveBeenCalledTimes(1)
  })

  it('cut off by the next line, holds the resume for that one instead', async () => {
    const { speech, cues, context, resumes } = await speaking()
    cues.say('Get ready')
    context.change('interrupted')
    const first = speech.lines.at(-1)!
    cues.say('30 left')
    // The first line's end arrives late, after the cancel: not the one speaking.
    end(first)
    expect(context.resumes).toBe(resumes)
    end(speech.lines.at(-1)!)
    expect(context.resumes).toBe(resumes + 1)
  })

  it("whose end never comes holds the resume only until its fallback, longer for a longer line", async () => {
    const { cues, context, fallbacks, resumes } = await speaking()
    cues.say('4')
    cues.say('Switch sides. Next: Quad, right side')
    expect(fallbacks.at(-1)!.ms).toBeGreaterThan(fallbacks.at(-2)!.ms)
    context.change('interrupted')
    fallbacks.at(-2)!.callback()
    expect(context.resumes).toBe(resumes)
    fallbacks.at(-1)!.callback()
    expect(context.resumes).toBe(resumes + 1)
  })

  it('an interruption with nothing being spoken is resumed at once, as before', async () => {
    const { speech, cues, context, resumes } = await speaking()
    cues.say('Plank')
    end(speech.lines.at(-1)!)
    context.change('interrupted')
    expect(context.resumes).toBe(resumes + 1)
  })
})

describe('cuesInSync', () => {
  const booked = async () => {
    const audio = fakeAudio('running')
    let wall = 1000
    const cues = createAudioCues({ AudioContext: audio.AudioContext, now: () => wall })
    cues.unlockAudio()
    cues.chime({ at: 9000 })
    return { audio, cues, context: audio.contexts[0], advance: (ms: number) => (wall += ms) }
  }

  it('is true with nothing booked, and before any context', () => {
    const cues = createAudioCues({ AudioContext: fakeAudio('running').AudioContext })
    expect(cues.cuesInSync()).toBe(true)
    cues.unlockAudio()
    expect(cues.cuesInSync()).toBe(true)
  })

  it('is true while the audio clock keeps time with Date.now()', async () => {
    const { cues, context, advance } = await booked()
    advance(5000)
    context.currentTime += 5
    expect(cues.cuesInSync()).toBe(true)
  })

  it('is false once the audio clock has stood still, and true again after a rebook', async () => {
    const { cues, context, advance } = await booked()
    advance(5000)
    context.currentTime += 1 // the clock stopped for four seconds
    expect(cues.cuesInSync()).toBe(false)

    cues.cancelCues()
    expect(cues.cuesInSync()).toBe(true)
    cues.chime({ at: 9000 })
    advance(1000)
    context.currentTime += 1
    expect(cues.cuesInSync()).toBe(true)
  })

  it('allows 250 ms of drift and no more', async () => {
    const { cues, context, advance } = await booked()
    advance(1000)
    context.currentTime += 1.25
    expect(cues.cuesInSync()).toBe(true)
    context.currentTime += 0.01
    expect(cues.cuesInSync()).toBe(false)
  })

  it('takes the time to compare against, for a screen that already has it', async () => {
    const { cues, context } = await booked()
    context.currentTime += 2
    expect(cues.cuesInSync(3000)).toBe(true)
    expect(cues.cuesInSync(9000)).toBe(false)
  })

  it('is false while the audio is stopped', async () => {
    const { cues, context } = await booked()
    context.resumeWorks = false
    context.change('interrupted')
    expect(cues.cuesInSync()).toBe(false)
  })
})

// At Go a screen books from the click while the context is still starting,
// so its clock stands still. Until it first runs the bookings count as in
// step; its first run takes back those still to come and calls back once, so
// the screen books once more on the running clock, not on every tick.
describe("the context's first run", () => {
  const clip = (text: string) => ({ text, data: new TextEncoder().encode(text).buffer as ArrayBuffer })

  // A context made before the click (loadLines()), unlocked, with a chime and
  // lines booked from that same click, before its first run.
  const bookedAtGo = async () => {
    const audio = fakeAudio('suspended')
    let wall = 1000
    const cues = createAudioCues({ AudioContext: audio.AudioContext, now: () => wall })
    await cues.loadLines([clip('Get ready'), clip('3')])
    const context = audio.contexts[0]
    // The context starts when the test says, not on the next microtask.
    let starting: () => void = () => {}
    context.resume = () => {
      context.resumes++
      return new Promise((resolve) => (starting = () => (context.change('running'), resolve(undefined))))
    }
    const recovered = vi.fn()
    cues.onCuesRecovered(recovered)
    cues.unlockAudio()
    cues.say('Get ready')
    cues.say('3', { at: 8000 })
    cues.chime({ at: 9000 })
    const runs = async () => {
      starting()
      await settle()
    }
    return { audio, cues, context, recovered, runs, advance: (ms: number) => (wall += ms) }
  }

  it('reads as in step until the context first runs, its clock standing still', async () => {
    const { cues, recovered, advance } = await bookedAtGo()
    advance(3000)
    expect(cues.cuesInSync()).toBe(true)
    expect(recovered).not.toHaveBeenCalled()
  })

  it('takes back the bookings still to come, keeps the line due now, and calls back once', async () => {
    const { audio, recovered, runs } = await bookedAtGo()
    await runs()
    expect(recovered).toHaveBeenCalledTimes(1)
    expect(audio.played.map((line) => [line.text, line.cancelled])).toEqual([
      ['Get ready', false],
      ['3', true],
    ])
    expect(audio.strikes.map((strike) => strike.cancelled)).toEqual([true])
  })

  it('anchors cuesInSync() afresh from the first run', async () => {
    const { cues, context, runs, advance } = await bookedAtGo()
    // The clock stood still for two seconds after the click.
    advance(2000)
    await runs()
    advance(1000)
    context.currentTime += 1
    // "Get ready" is still booked; against the click's anchor this would be 2 s off.
    expect(cues.cuesInSync()).toBe(true)
    context.currentTime += 0.5
    expect(cues.cuesInSync()).toBe(false)
  })

  it('a later run with no stop between fires nothing', async () => {
    const { cues, context, recovered, runs } = await bookedAtGo()
    await runs()
    cues.chime({ at: 9000 })
    context.change('running')
    await settle()
    expect(recovered).toHaveBeenCalledTimes(1)
  })

  it('with nothing booked before it, fires nothing', async () => {
    const audio = fakeAudio('suspended')
    const cues = createAudioCues({ AudioContext: audio.AudioContext })
    const recovered = vi.fn()
    cues.onCuesRecovered(recovered)
    cues.unlockAudio()
    await settle()
    expect(recovered).not.toHaveBeenCalled()
  })

  it('a stop after the first run is still a full recovery', async () => {
    const { audio, cues, context, recovered, runs } = await bookedAtGo()
    await runs()
    cues.chime({ at: 9000 })
    context.change('interrupted')
    await runs()
    expect(recovered).toHaveBeenCalledTimes(2)
    expect(audio.played[0].cancelled).toBe(true)
    expect(audio.strikes.at(-1)!.cancelled).toBe(true)
  })
})

describe('canVibrate', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  // A fresh module each time: the shared cues are built once, on first use.
  const load = () => import('../src/lib/audio-cues')

  it('is true where navigator.vibrate exists, and vibrate() reaches it', async () => {
    const patterns: (number | number[])[] = []
    vi.stubGlobal('navigator', { vibrate: (pattern: number | number[]) => (patterns.push(pattern), true) })
    const { canVibrate, vibrate } = await load()
    expect(canVibrate()).toBe(true)
    vibrate([200, 100, 200])
    expect(patterns).toEqual([[200, 100, 200]])
  })

  it('is false where navigator has no vibrate (iPhone browsers), and vibrate() is a no-op', async () => {
    vi.stubGlobal('navigator', {})
    const { canVibrate, vibrate } = await load()
    expect(canVibrate()).toBe(false)
    expect(() => vibrate(200)).not.toThrow()
  })

  it('is false where there is no navigator at all (server rendering)', async () => {
    vi.stubGlobal('navigator', undefined)
    const { canVibrate } = await load()
    expect(canVibrate()).toBe(false)
  })
})

describe('spoken lines as clips', () => {
  const clip = (text: string) => ({ text, data: new TextEncoder().encode(text).buffer as ArrayBuffer })

  const loaded = async (texts: string[], initialState: AudioContextState = 'running') => {
    const audio = fakeAudio(initialState)
    const speech = fakeSpeech()
    const fallbacks: { callback: () => void; ms: number }[] = []
    const page = { visibilityState: 'visible' as DocumentVisibilityState, addEventListener: () => {} }
    const cues = createAudioCues({
      AudioContext: audio.AudioContext,
      ...speech.env,
      now: () => 0,
      document: page,
      setTimeout: (callback, ms) => fallbacks.push({ callback, ms }),
    })
    await cues.loadLines(texts.map(clip))
    cues.unlockAudio()
    await settle()
    return { audio, speech, cues, fallbacks, page, context: audio.contexts[0] }
  }

  it('a loaded line books its clip at `at` on the audio clock, with no speech at all', async () => {
    const { audio, speech, cues } = await loaded(['Get ready', '4'])
    expect(cues.hasLine('4')).toBe(true)
    cues.say('Get ready')
    cues.say('4', { at: 12_000, volume: 0.5 })
    expect(audio.played.map((line) => [line.text, line.start, line.volume])).toEqual([
      ['Get ready', 10, 1],
      ['4', 22, 0.5],
    ])
    expect(speech.spoken).toEqual([])
    expect(speech.cancels).toBe(0)
  })

  it('decodes before the click, so unlockAudio() needs no speech primer', async () => {
    const { audio, speech } = await loaded(['Get ready'], 'suspended')
    expect(audio.decoded).toEqual(['Get ready'])
    expect(speech.spoken).toEqual([])
  })

  it('a context made by loadLines() plays nothing before unlockAudio()', async () => {
    const audio = fakeAudio('suspended')
    const speech = fakeSpeech()
    const cues = createAudioCues({ AudioContext: audio.AudioContext, ...speech.env })
    await cues.loadLines([clip('4')])
    cues.chime()
    cues.say('4')
    expect(audio.strikes).toEqual([])
    expect(audio.played).toEqual([])
    // Not playable yet, so the line is spoken, as before.
    expect(speech.spoken.map((line) => line.text)).toEqual(['4'])
  })

  it('still primes speech while a line has no clip', async () => {
    const { speech } = await loaded(['broken line'])
    expect(speech.spoken).toEqual([{ text: '', volume: 0, lang: '' }])
  })

  it('a line with no clip, or one that would not decode, is spoken', async () => {
    const { audio, speech, cues } = await loaded(['4', 'broken line'])
    expect(cues.hasLine('broken line')).toBe(false)
    cues.say('Last one', { lang: 'en-US' })
    cues.say('broken line')
    expect(audio.played).toEqual([])
    expect(speech.spoken.slice(1).map((line) => [line.text, line.lang])).toEqual([
      ['Last one', 'en-US'],
      ['broken line', ''],
    ])
  })

  it('a spoken line booked ahead waits for its time, and is dropped if the page is hidden by then', async () => {
    const { speech, cues, fallbacks, page } = await loaded([])
    const before = speech.spoken.length
    cues.say('Last one', { at: 4000 })
    cues.say('Rest', { at: 9000 })
    expect(speech.spoken).toHaveLength(before)
    const [last, rest] = fallbacks.slice(-2)
    expect([last.ms, rest.ms]).toEqual([4000, 9000])
    last.callback()
    expect(speech.spoken.at(-1)!.text).toBe('Last one')
    page.visibilityState = 'hidden'
    rest.callback()
    expect(speech.spoken.at(-1)!.text).toBe('Last one')
  })

  it('cancelCues() takes back a booked line and a held spoken one; a sounding line plays on', async () => {
    const { audio, speech, cues, fallbacks, context } = await loaded(['Get ready', '4'])
    cues.say('Get ready')
    cues.say('4', { at: 5000 })
    cues.say('Last one', { at: 6000 })
    const before = speech.spoken.length
    cues.cancelCues()
    fallbacks.at(-1)!.callback()
    expect(speech.spoken).toHaveLength(before)
    expect(audio.played.map((line) => [line.text, line.cancelled])).toEqual([
      ['Get ready', false],
      ['4', true],
    ])
    // Cut short for "4" at 15 s, then let run to its own end again once "4" was taken back.
    expect(audio.played[0].stops).toEqual([15, 19])
    expect(context.currentTime).toBe(10)
  })

  it('a line starting while another sounds cuts that one off at its start', async () => {
    const { audio, cues } = await loaded(['Rest. Next: Plank', '3'])
    cues.say('Rest. Next: Plank')
    cues.say('3', { at: 2000 })
    expect(audio.played[0].stops).toEqual([12])
    expect(audio.played[1].stops).toEqual([])
  })

  it('a line booked later than one already booked is cut off by that one', async () => {
    const { audio, cues } = await loaded(['Rest. Next: Plank', '3'])
    cues.say('3', { at: 2000 })
    cues.say('Rest. Next: Plank')
    expect(audio.played.map((line) => [line.text, line.stops])).toEqual([
      ['3', []],
      ['Rest. Next: Plank', [12]],
    ])
  })

  it('hush() stops every line sounding or booked, and held speech, and leaves chimes', async () => {
    const { audio, speech, cues, fallbacks } = await loaded(['Get ready', '4'])
    cues.say('Get ready')
    cues.say('4', { at: 3000 })
    cues.say('Last one', { at: 4000 })
    cues.chime({ at: 5000 })
    const cancels = speech.cancels
    cues.hush()
    expect(audio.played.every((line) => line.cancelled)).toBe(true)
    expect(audio.strikes.map((strike) => strike.cancelled)).toEqual([false])
    // Nothing was being spoken, so the browser's speech is left alone (iOS).
    expect(speech.cancels).toBe(cancels)
    const before = speech.spoken.length
    fallbacks.at(-1)!.callback()
    expect(speech.spoken).toHaveLength(before)
  })

  it('hush() with every line a clip never touches the speech', async () => {
    const { speech, cues } = await loaded(['Get ready'])
    cues.say('Get ready')
    cues.hush()
    cues.hush()
    expect(speech.cancels).toBe(0)
  })

  it('hush() cancels the speech while a fallback line speaks, or the browser says one speaks or waits', async () => {
    const { speech, cues } = await loaded([])
    cues.say('Last one')
    let cancels = speech.cancels
    cues.hush()
    expect(speech.cancels).toBe(cancels + 1)

    // The line is over (hush() ended it): nothing to stop now.
    cancels = speech.cancels
    cues.hush()
    expect(speech.cancels).toBe(cancels)

    speech.state.speaking = true
    cues.hush()
    expect(speech.cancels).toBe(cancels + 1)
    speech.state.speaking = false
    speech.state.pending = true
    cues.hush()
    expect(speech.cancels).toBe(cancels + 2)
  })

  it('a clip line starting now cuts off the speech still speaking', async () => {
    const { speech, cues } = await loaded(['4'])
    cues.say('Last one')
    const cancels = speech.cancels
    cues.say('4')
    expect(speech.cancels).toBe(cancels + 1)
  })

  it('speech starting now cuts off a clip line sounding', async () => {
    const { audio, cues } = await loaded(['Get ready'])
    cues.say('Get ready')
    cues.say('Last one')
    expect(audio.played[0].stops).toEqual([10])
  })

  it('a recovery takes back booked lines and held speech, and the callback books them again', async () => {
    const { audio, speech, cues, fallbacks, context } = await loaded(['4'])
    const recovered = vi.fn(() => cues.say('4', { at: 2000 }))
    cues.onCuesRecovered(recovered)
    cues.say('4', { at: 1000 })
    cues.say('Last one', { at: 3000 })
    context.change('interrupted')
    await settle()
    expect(recovered).toHaveBeenCalledTimes(1)
    expect(audio.played.map((line) => [line.start, line.cancelled])).toEqual([
      [11, true],
      [12, false],
    ])
    const before = speech.spoken.length
    fallbacks.at(-1)!.callback()
    expect(speech.spoken).toHaveLength(before)
  })

  it('a booked line counts for cuesInSync()', async () => {
    const { cues, context } = await loaded(['4'])
    cues.say('4', { at: 5000 })
    context.currentTime += 1
    expect(cues.cuesInSync(0)).toBe(false)
  })

  it('loads a line once: loading it again neither replaces nor decodes it again', async () => {
    const { audio, cues } = await loaded(['4'])
    await cues.loadLines([clip('4'), clip('Last one')])
    expect(audio.decoded).toEqual(['4', 'Last one'])
    expect(cues.hasLine('Last one')).toBe(true)
  })

  it('with no Web Audio, loadLines() resolves and every line is spoken', async () => {
    const speech = fakeSpeech()
    const cues = createAudioCues(speech.env)
    await cues.loadLines([clip('4')])
    cues.unlockAudio()
    cues.say('4')
    expect(cues.hasLine('4')).toBe(false)
    expect(speech.spoken.map((line) => line.text)).toEqual(['', '4'])
  })
})

// iOS can leave a context dead for good: "interrupted" with a resume() that
// never settles, a resume() refused, or "running" with a clock standing
// still. The click that starts or resumes a run replaces it there and then.
describe('replacing a dead context', () => {
  const clip = (text: string) => ({ text, data: new TextEncoder().encode(text).buffer as ArrayBuffer })
  const never = (context: { resumes: number; resume: () => Promise<void> }) => {
    context.resume = () => {
      context.resumes++
      return new Promise<void>(() => {})
    }
  }

  // A run started with a click, its clock keeping time with the wall's
  // unless the test stops it, the click's watch held for the test to run.
  const running = async ({ lines = [] as string[], speech = false } = {}) => {
    const audio = fakeAudio()
    const speaking = fakeSpeech()
    let wall = 1000
    const timers: (() => void)[] = []
    const stuck = new Set<object>()
    const cues = createAudioCues({
      AudioContext: audio.AudioContext,
      ...(speech || lines.length > 0 ? speaking.env : {}),
      now: () => wall,
      setTimeout: (callback) => void timers.push(callback),
    })
    if (lines.length > 0) await cues.loadLines(lines.map(clip))
    const recovered = vi.fn()
    cues.onCuesRecovered(recovered)
    const reasons: string[] = []
    cues.onAudioMended(({ action, reason }) => reasons.push(action === 'replaced' ? reason : `${action}:${reason}`))
    cues.unlockAudio()
    await settle()
    const advance = (ms: number) => {
      wall += ms
      for (const context of audio.contexts) if (context.state === 'running' && !stuck.has(context)) context.currentTime += ms / 1000
    }
    // Runs the watch each click left.
    const watch = () => timers.splice(0).forEach((callback) => callback())
    const freeze = (context: object) => stuck.add(context)
    const thaw = (context: object) => stuck.delete(context)
    return { audio, speaking, cues, recovered, reasons, advance, watch, freeze, thaw, first: audio.contexts[0] }
  }

  it('a click replaces a context left interrupted whose resume never settles', async () => {
    const { audio, cues, recovered, reasons, first } = await running()
    never(first)
    first.change('interrupted')
    expect(first.resumes).toBe(2)
    cues.unlockAudio()
    cues.chime({ pitch: 523 })
    expect(audio.contexts).toHaveLength(2)
    expect(reasons).toEqual(['stopped'])
    expect(first.closes).toBe(1)
    expect(audio.contexts[1].resumes).toBe(1)
    // The chime from the click is booked on the new context.
    expect(audio.strikes.map((strike) => strike.pitch)).toEqual([523])
    await settle()
    expect(audio.contexts[1].state).toBe('running')
    expect(recovered).toHaveBeenCalledTimes(1)
  })

  it('a click replaces a context left suspended, and a resume refused before it', async () => {
    const { audio, cues, reasons, first } = await running()
    first.resumeWorks = false
    first.change('suspended')
    await settle()
    cues.unlockAudio()
    expect(audio.contexts).toHaveLength(2)
    expect(reasons).toEqual(['stopped'])
  })

  it("a click's own resume that never settles is caught by its watch; the next click replaces it", async () => {
    const audio = fakeAudio('suspended')
    let wall = 1000
    const timers: (() => void)[] = []
    const cues = createAudioCues({
      AudioContext: audio.AudioContext,
      now: () => wall,
      setTimeout: (callback) => void timers.push(callback),
    })
    const reasons: string[] = []
    cues.onAudioMended(({ action, reason }) => reasons.push(action === 'replaced' ? reason : `${action}:${reason}`))
    await cues.loadLines([clip('Go')])
    never(audio.contexts[0])
    cues.unlockAudio()
    wall += 2000
    timers.splice(0).forEach((callback) => callback())
    // Nothing is booked on a clock that won't start.
    cues.chime()
    expect(audio.strikes).toHaveLength(0)
    cues.unlockAudio()
    expect(reasons).toEqual(['resume-stuck'])
    expect(audio.contexts).toHaveLength(2)
    cues.chime()
    expect(audio.strikes).toHaveLength(1)
  })

  it("a click's resume left pending past the watch is replaced by the next click, without the watch", async () => {
    const { audio, cues, reasons, first, advance } = await running()
    never(first)
    first.state = 'interrupted' as AudioContextState
    // Its interruption was never announced: only the click asks for a resume.
    cues.unlockAudio()
    expect(audio.contexts).toHaveLength(2)
    expect(reasons).toEqual(['stopped'])
    never(audio.contexts[1])
    audio.contexts[1].state = 'suspended'
    advance(2500)
    cues.unlockAudio()
    expect(reasons).toEqual(['stopped', 'resume-stuck'])
  })

  it("a click's resume that is refused marks the context dead, and the next click replaces it", async () => {
    const audio = fakeAudio('suspended')
    const cues = createAudioCues({ AudioContext: audio.AudioContext, setTimeout: () => {} })
    const reasons: string[] = []
    cues.onAudioMended(({ action, reason }) => reasons.push(action === 'replaced' ? reason : `${action}:${reason}`))
    await cues.loadLines([clip('Go')])
    audio.contexts[0].resumeWorks = false
    cues.unlockAudio()
    await settle()
    expect(audio.contexts[0].state).toBe('suspended')
    expect(reasons).toEqual([])
    cues.unlockAudio()
    expect(reasons).toEqual(['resume-refused'])
    expect(audio.contexts).toHaveLength(2)
  })

  it('a click restarts a context that says "running" while its clock stands still: suspended, then resumed', async () => {
    const { audio, cues, recovered, reasons, first, advance, freeze, thaw } = await running()
    freeze(first)
    advance(1500)
    thaw(first)
    cues.unlockAudio()
    cues.chime({ at: 4000 })
    expect(reasons).toEqual(['restarted:clock-frozen'])
    expect(audio.contexts).toHaveLength(1)
    expect(first.suspends).toBe(1)
    await settle()
    expect(first.state).toBe('running')
    expect(first.resumes).toBe(2)
    // The chime booked on the frozen clock is taken back and the screen rebooks, once.
    expect(audio.strikes[0].cancelled).toBe(true)
    expect(recovered).toHaveBeenCalledTimes(1)
    // Its clock moves again: the next click leaves it be.
    advance(3000)
    cues.unlockAudio()
    expect(reasons).toEqual(['restarted:clock-frozen'])
  })

  it('a clock a restart did not bring back is replaced by the next click', async () => {
    const { audio, cues, recovered, reasons, first, advance, freeze, watch } = await running()
    freeze(first)
    advance(1500)
    cues.unlockAudio()
    await settle()
    advance(2000)
    watch()
    cues.unlockAudio()
    cues.chime({ at: 9000 })
    expect(reasons).toEqual(['restarted:clock-frozen', 'clock-frozen'])
    expect(audio.contexts).toHaveLength(2)
    expect(first.closes).toBe(1)
    await settle()
    expect(recovered).toHaveBeenCalledTimes(2)
  })

  it('a clock that froze again after a restart that worked is restarted again, not replaced', async () => {
    const { audio, cues, reasons, first, advance, freeze, thaw, watch } = await running()
    freeze(first)
    advance(1500)
    thaw(first)
    cues.unlockAudio()
    await settle()
    advance(2000)
    // The click's watch sees the clock moving again.
    watch()
    freeze(first)
    advance(1500)
    cues.unlockAudio()
    expect(reasons).toEqual(['restarted:clock-frozen', 'restarted:clock-frozen'])
    expect(audio.contexts).toHaveLength(1)
  })

  it('a context with no suspend() is replaced at once for a frozen clock', async () => {
    const { audio, cues, reasons, first, advance, freeze } = await running()
    Reflect.set(first, 'suspend', undefined)
    freeze(first)
    advance(1500)
    cues.unlockAudio()
    expect(reasons).toEqual(['clock-frozen'])
    expect(audio.contexts).toHaveLength(2)
  })

  it('a clock that stops after the click is caught by its watch', async () => {
    const { cues, reasons, first, advance, freeze, watch } = await running()
    freeze(first)
    advance(2000)
    watch()
    cues.unlockAudio()
    expect(reasons).toEqual(['restarted:clock-frozen'])
  })

  it('a context that dies in a run is noticed on the tick, and the next click brings the sound back once', async () => {
    const { audio, cues, recovered, reasons, first, advance, freeze, thaw } = await running()
    cues.chime({ at: 6000 })
    advance(500)
    expect(cues.cuesInSync()).toBe(true)
    freeze(first)
    advance(500)
    expect(cues.cuesInSync()).toBe(false)
    advance(1000)
    expect(cues.cuesInSync()).toBe(false)
    // The screen's Resume: unlock, then book again from where the run is.
    thaw(first)
    cues.unlockAudio()
    cues.chime({ at: 6000 })
    expect(reasons).toEqual(['restarted:clock-frozen'])
    await settle()
    expect(audio.strikes.map((strike) => strike.cancelled)).toEqual([true, true])
    expect(recovered).toHaveBeenCalledTimes(1)
    // The clock keeps time again: nothing more, nor a second callback.
    advance(3000)
    cues.unlockAudio()
    await settle()
    expect(audio.contexts).toHaveLength(1)
    expect(reasons).toEqual(['restarted:clock-frozen'])
    expect(recovered).toHaveBeenCalledTimes(1)
  })

  it('calls back once for a replaced run even when the click books nothing', async () => {
    const { cues, recovered, first } = await running()
    cues.chime({ at: 6000 })
    never(first)
    first.change('interrupted')
    cues.unlockAudio()
    await settle()
    expect(recovered).toHaveBeenCalledTimes(1)
  })

  it("closes the old context; its late events and bookings don't reach the new one", async () => {
    const { audio, cues, recovered, first } = await running()
    cues.chime({ at: 6000 })
    never(first)
    first.change('interrupted')
    cues.unlockAudio()
    await settle()
    const fresh = audio.contexts[1]
    expect(first.state).toBe('closed')
    expect(audio.strikes[0].cancelled).toBe(true)
    first.change('running')
    first.change('interrupted')
    await settle()
    expect(fresh.resumes).toBe(1)
    expect(recovered).toHaveBeenCalledTimes(1)
    cues.chime({ at: 6000 })
    expect(cues.cuesInSync()).toBe(true)
  })

  it("a resume of the old context settling late doesn't count for the new one", async () => {
    const { audio, cues, reasons, first, advance } = await running()
    let settleOld: () => void = () => {}
    first.resume = () => {
      first.resumes++
      return new Promise<void>((resolve) => (settleOld = resolve))
    }
    first.change('interrupted')
    // Every context made from now on is left starting.
    audio.AudioContext.prototype.resume = function (this: { resumes: number }) {
      this.resumes++
      return new Promise<void>(() => {})
    }
    cues.unlockAudio()
    expect(audio.contexts).toHaveLength(2)
    settleOld()
    await settle()
    advance(2500)
    cues.unlockAudio()
    expect(reasons).toEqual(['stopped', 'resume-stuck'])
  })

  it('ignores late events from an old context that has no removeEventListener', async () => {
    const audio = fakeAudio()
    Reflect.deleteProperty(audio.AudioContext.prototype, 'removeEventListener')
    const cues = createAudioCues({ AudioContext: audio.AudioContext, setTimeout: () => {} })
    const recovered = vi.fn()
    cues.onCuesRecovered(recovered)
    cues.unlockAudio()
    await settle()
    const first = audio.contexts[0]
    never(first)
    first.change('interrupted')
    cues.unlockAudio()
    await settle()
    first.change('suspended')
    first.change('running')
    await settle()
    expect(audio.contexts[1].resumes).toBe(1)
    expect(recovered).toHaveBeenCalledTimes(1)
  })

  it('loaded lines play as clips on the new context, decoded once, with no speech', async () => {
    const { audio, speaking, cues, first } = await running({ lines: ['Get ready', '3'] })
    never(first)
    first.change('interrupted')
    cues.unlockAudio()
    cues.say('Get ready')
    expect(audio.contexts).toHaveLength(2)
    expect(cues.hasLine('3')).toBe(true)
    expect(audio.played.map((line) => line.text)).toEqual(['Get ready'])
    expect(audio.decoded).toEqual(['Get ready', '3'])
    expect(speaking.spoken).toEqual([])
  })

  it('a healthy context is not replaced: a pause and resume mid-run, or after a recovered interruption', async () => {
    const { audio, cues, recovered, reasons, first, advance, watch } = await running()
    cues.chime({ at: 6000 })
    advance(1500)
    watch()
    cues.cancelCues()
    advance(5000)
    cues.unlockAudio()
    cues.chime({ at: 12000 })
    first.change('interrupted')
    await settle()
    expect(recovered).toHaveBeenCalledTimes(1)
    advance(2000)
    watch()
    cues.unlockAudio()
    expect(audio.contexts).toHaveLength(1)
    expect(reasons).toEqual([])
  })

  it('a context a spoken line is holding stopped is not replaced: the resume waits for the line', async () => {
    const { audio, speaking, cues, first } = await running({ speech: true })
    cues.say('Next: stretch')
    first.change('interrupted')
    cues.unlockAudio()
    expect(audio.contexts).toHaveLength(1)
    speaking.lines.find((line) => line.text === 'Next: stretch')!.onend?.(new Event('end') as SpeechSynthesisEvent)
    await settle()
    expect(first.state).toBe('running')
  })
})

// Reports say a new context in a tab whose output died is heard only once
// the audio session's type has changed; keepAudioAlive's "playback" is left alone.
describe('the audio session around a replacement', () => {
  const replaced = async (type: string) => {
    const audio = fakeAudio()
    const sets: string[] = []
    let current = type
    const audioSession = {
      get type() {
        return current
      },
      set type(value: string) {
        sets.push(value)
        current = value
      },
    }
    const cues = createAudioCues({ AudioContext: audio.AudioContext, audioSession, setTimeout: () => {} })
    cues.unlockAudio()
    await settle()
    const first = audio.contexts[0]
    first.resume = () => new Promise<void>(() => {})
    first.change('interrupted')
    const before = sets.length
    cues.unlockAudio()
    return { audio, sets: sets.slice(before), type: () => current }
  }

  it('changes an "auto" session to "ambient" and puts it back, around closing the old context', async () => {
    const { audio, sets, type } = await replaced('auto')
    expect(audio.contexts).toHaveLength(2)
    expect(sets).toEqual(['ambient', 'auto'])
    expect(type()).toBe('auto')
  })

  it('changes an "ambient" session to "auto" and puts it back', async () => {
    const { sets, type } = await replaced('ambient')
    expect(sets).toEqual(['auto', 'ambient'])
    expect(type()).toBe('ambient')
  })

  it('leaves a "playback" session alone', async () => {
    const { audio, sets } = await replaced('playback')
    expect(audio.contexts).toHaveLength(2)
    expect(sets).toEqual([])
  })

  it('never touches the session when nothing is replaced', async () => {
    const audio = fakeAudio()
    const sets: string[] = []
    const audioSession = { get type() { return 'auto' }, set type(value: string) { sets.push(value) } }
    const cues = createAudioCues({ AudioContext: audio.AudioContext, audioSession, setTimeout: () => {} })
    cues.unlockAudio()
    await settle()
    cues.unlockAudio()
    expect(sets).toEqual([])
  })
})
