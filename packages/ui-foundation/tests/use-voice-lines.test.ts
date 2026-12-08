// useVoiceLines' loader (src/hooks/use-voice-lines.ts) against a fake gateway
// and cues, and the /voice/* mocks (src/mocks/voice.ts) over MSW.
import { setupServer } from 'msw/node'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { loadVoiceLines, voiceLineList, VOICE_BATCH, type VoiceLinesEnvironment } from '../src/hooks/use-voice-lines'
import { authHandlers, getMockVoiceLines, mockVoiceClip, mockVoiceClipText, mockVoiceLineId, resetMockAuth, resetMockVoice, voiceHandlers } from '../src/mocks'

function fakeVoice(refuse: string[] = []) {
  const loaded = new Set<string>()
  const posts: string[][] = []
  const env: VoiceLinesEnvironment = {
    render: async (texts) => {
      posts.push([...texts])
      return texts.map((text) => ({ text, id: `id:${text}` }))
    },
    fetchClip: async (id) => {
      if (refuse.includes(id.slice(3))) throw new Error('404')
      return new TextEncoder().encode(id).buffer as ArrayBuffer
    },
    loadLines: async (lines) => void lines.forEach(({ text }) => loaded.add(text)),
    hasLine: (text) => loaded.has(text),
  }
  return { env, posts, loaded }
}

describe('loadVoiceLines', () => {
  it('lists each line once, trimmed, in the order first given', () => {
    expect(voiceLineList([' Get ready ', '4', '', 'Get ready', '3'])).toEqual(['Get ready', '4', '3'])
  })

  it('renders the lines in batches, in order, and loads every clip', async () => {
    const texts = Array.from({ length: VOICE_BATCH + 3 }, (_, i) => `line ${i}`)
    const { env, posts } = fakeVoice()
    expect(await loadVoiceLines(texts, env)).toBe(texts.length)
    expect(posts.map((batch) => batch.length)).toEqual([VOICE_BATCH, 3])
    expect(posts.flat()).toEqual(texts)
  })

  it('fetches only the lines not loaded yet, as the list grows', async () => {
    const { env, posts } = fakeVoice()
    await loadVoiceLines(['1 minute over', 'done'], env)
    await loadVoiceLines(['1 minute over', 'done', '2 minutes over'], env)
    expect(posts).toEqual([['1 minute over', 'done'], ['2 minutes over']])
  })

  it('a clip that won’t come leaves only its line out', async () => {
    const { env, loaded } = fakeVoice(['Last one'])
    expect(await loadVoiceLines(['4', 'Last one', 'Rest'], env)).toBe(2)
    expect([...loaded]).toEqual(['4', 'Rest'])
  })

  it('a refused render rejects (the hook keeps it silent), with nothing loaded', async () => {
    const { env, loaded } = fakeVoice()
    env.render = async () => Promise.reject(new Error('404'))
    await expect(loadVoiceLines(['4'], env)).rejects.toThrow()
    expect(loaded.size).toBe(0)
  })
})

describe('voice mocks', () => {
  const server = setupServer(...authHandlers, ...voiceHandlers)
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
  afterAll(() => server.close())
  beforeEach(() => {
    resetMockAuth()
    resetMockVoice()
  })

  const render = (body: unknown) =>
    fetch('http://localhost/api/voice/lines', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })

  it('renders each text with an id from its text, and serves a WAV for it', async () => {
    const res = await render({ texts: [' Get ready ', 'Last one'] })
    expect(res.status).toBe(200)
    const { lines } = (await res.json()) as { lines: { text: string; id: string }[] }
    expect(lines).toEqual([
      { text: 'Get ready', id: mockVoiceLineId('Get ready') },
      { text: 'Last one', id: mockVoiceLineId('Last one') },
    ])
    expect(getMockVoiceLines()).toEqual(['Get ready', 'Last one'])
    const clip = await fetch(`http://localhost/api/voice/lines/${lines[0].id}`)
    expect(clip.headers.get('content-type')).toBe('audio/wav')
    const bytes = new Uint8Array(await clip.arrayBuffer())
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('RIFF')
    // The samples, then the line as the WAV's comment: "Get ready" and its NUL, 10 bytes.
    expect(bytes.length).toBe(44 + 2205 * 2 + 8 + 4 + 8 + 10)
    expect(mockVoiceClipText(bytes.buffer)).toBe('Get ready')
  })

  it('a clip with no text has no comment, and an odd-length line is padded', () => {
    expect(mockVoiceClip().byteLength).toBe(44 + 2205 * 2)
    expect(mockVoiceClipText(mockVoiceClip())).toBeNull()
    expect(mockVoiceClipText(mockVoiceClip('Last one'))).toBe('Last one')
    expect(mockVoiceClipText(mockVoiceClip('4'))).toBe('4')
  })

  it('refuses what isn’t lines, and a clip never rendered', async () => {
    expect((await render({ texts: [] })).status).toBe(422)
    expect((await render({ texts: ['  '] })).status).toBe(422)
    expect((await fetch(`http://localhost/api/voice/lines/${mockVoiceLineId('4')}`)).status).toBe(404)
  })
})
