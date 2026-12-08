// MSW handlers for /voice/* (openapi/foundation.yaml), for an app whose
// contract has them. Like the reference backend they need the mock
// session and refuse what isn't lines (a 422). Every clip is the same
// 100 ms tone, made here, so a Playwright run can see a line play as a
// buffer source. A line's id is its text in hex (mockVoiceLineId), so a
// spec can refuse one clip by its path and watch that line fall back to
// speech.
import { http, HttpResponse } from 'msw'
import { isMockAuthenticated } from './auth'

/** The id the mock gives a line: its UTF-8 bytes in hex. */
export function mockVoiceLineId(text: string): string {
  return [...new TextEncoder().encode(text.trim())].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

const textOf = (id: string): string | null => {
  if (!/^(?:[0-9a-f]{2})+$/.test(id)) return null
  const bytes = new Uint8Array(id.match(/../g)!.map((pair) => parseInt(pair, 16)))
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

let rendered = new Set<string>()

/** The texts POST /voice/lines has rendered since the last reset, in order. */
export function getMockVoiceLines(): readonly string[] {
  return [...rendered]
}

export function resetMockVoice(): void {
  rendered = new Set()
}

/** A mono 16-bit WAV: 100 ms of a soft 440 Hz tone at 22.05 kHz. */
export function mockVoiceClip(): ArrayBuffer {
  const rate = 22050
  const count = rate / 10
  const buffer = new ArrayBuffer(44 + count * 2)
  const view = new DataView(buffer)
  const ascii = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  ascii(0, 'RIFF')
  view.setUint32(4, 36 + count * 2, true)
  ascii(8, 'WAVE')
  ascii(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  ascii(36, 'data')
  view.setUint32(40, count * 2, true)
  for (let i = 0; i < count; i++) view.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 3000), true)
  return buffer
}

const unauthorized = () => HttpResponse.json({ detail: 'Not authenticated' }, { status: 401 })
const invalid = (msg: string) =>
  HttpResponse.json({ detail: [{ loc: ['body', 'texts'], msg, type: 'value_error' }] }, { status: 422 })

export const voiceHandlers = [
  http.post('*/api/voice/lines', async ({ request }) => {
    if (!isMockAuthenticated()) return unauthorized()
    const texts = ((await request.json()) as { texts?: unknown }).texts
    if (!Array.isArray(texts) || texts.length < 1 || texts.length > 100) return invalid('1 to 100 lines.')
    const trimmed = texts.map((text) => String(text).trim())
    if (trimmed.some((text) => !text || text.length > 200)) return invalid('A line is 1 to 200 characters.')
    for (const text of trimmed) rendered.add(text)
    return HttpResponse.json({ lines: trimmed.map((text) => ({ text, id: mockVoiceLineId(text) })) })
  }),
  http.get('*/api/voice/lines/:id', ({ params }) => {
    if (!isMockAuthenticated()) return unauthorized()
    const text = textOf(String(params.id))
    if (text === null || !rendered.has(text)) return HttpResponse.json({ detail: 'No such line.' }, { status: 404 })
    return HttpResponse.arrayBuffer(mockVoiceClip(), {
      headers: { 'content-type': 'audio/wav', 'cache-control': 'private, max-age=31536000, immutable' },
    })
  }),
]
