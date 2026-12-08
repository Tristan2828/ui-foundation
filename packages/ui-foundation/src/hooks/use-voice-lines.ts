import { useQuery } from '@tanstack/react-query'
import { getVoiceLine, renderVoiceLines } from '@/api/gateway/voice'
import { hasLine as browserHasLine, loadLines as browserLoadLines, type VoiceLineClip } from '@/lib/audio-cues'

// A timed screen's spoken lines as clips (docs/foundation/timed-screens.md
// "Sound"): the screen lists every line it may say, in the order it first
// says them, as it opens; this renders the ones not loaded yet on the
// server, in batches, fetches each clip and hands it to the audio cues, so
// say() plays it through the cue context. Nothing waits for it: a line not
// loaded yet, or a backend with the voice off, falls back to the browser's
// speech, and a failure is silent. The list may grow (a routine's overtime
// minutes): only the new lines are fetched.

/** Lines per POST /voice/lines: the first batch is playable while the next renders. */
export const VOICE_BATCH = 25

/** What loadVoiceLines needs of the gateway and the cues; tests pass fakes. */
export type VoiceLinesEnvironment = {
  render: (texts: readonly string[]) => Promise<{ text: string; id: string }[]>
  fetchClip: (id: string) => Promise<ArrayBuffer>
  loadLines: (lines: readonly VoiceLineClip[]) => Promise<void>
  hasLine: (text: string) => boolean
}

const browserVoice: VoiceLinesEnvironment = {
  render: renderVoiceLines,
  fetchClip: getVoiceLine,
  loadLines: browserLoadLines,
  hasLine: browserHasLine,
}

/** The distinct, trimmed, non-empty lines, in the order first given. */
export function voiceLineList(texts: readonly string[]): string[] {
  return [...new Set(texts.map((text) => text.trim()).filter(Boolean))]
}

/**
 * Loads each line not loaded yet, a batch at a time in the order given:
 * renders the batch, fetches its clips and hands them over. Resolves with
 * how many of `texts` have a clip now.
 */
export async function loadVoiceLines(texts: readonly string[], env: VoiceLinesEnvironment = browserVoice): Promise<number> {
  const wanted = voiceLineList(texts).filter((text) => !env.hasLine(text))
  for (let from = 0; from < wanted.length; from += VOICE_BATCH) {
    const rendered = await env.render(wanted.slice(from, from + VOICE_BATCH))
    // A clip that won't come is left out: its line alone falls back.
    const fetched = await Promise.all(
      rendered.map(({ text, id }) =>
        env.fetchClip(id).then(
          (data): VoiceLineClip | null => ({ text, data }),
          () => null,
        ),
      ),
    )
    await env.loadLines(fetched.filter((clip): clip is VoiceLineClip => clip !== null))
  }
  return voiceLineList(texts).filter((text) => env.hasLine(text)).length
}

/** How far a screen's lines have loaded: for a sound log, or a test. */
export type VoiceLinesState = {
  /** The screen's distinct lines. */
  total: number
  /** How many have a clip; the rest are spoken by the browser. */
  loaded: number
}

/**
 * Renders and loads a timed screen's spoken lines, so say() plays them as
 * clips booked with the chimes. Call it as the screen opens, with every line
 * it may say in the order first said. Nothing waits for it, and a failure is
 * silent: a line with no clip is spoken by the browser instead.
 */
export function useVoiceLines(texts: readonly string[]): VoiceLinesState {
  const lines = voiceLineList(texts)
  const { data } = useQuery({
    queryKey: ['voice-lines', lines],
    queryFn: () => loadVoiceLines(lines),
    enabled: lines.length > 0,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    // A failure is the fallback, not an error to show.
    throwOnError: false,
  })
  return { total: lines.length, loaded: data ?? lines.filter((text) => browserVoice.hasLine(text)).length }
}
