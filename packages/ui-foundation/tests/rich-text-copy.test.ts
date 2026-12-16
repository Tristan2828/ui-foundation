// What a copy out of the rich-text editor carries of its pictures
// (src/components/app/rich-text-copy.ts planCopy): in document order, each
// picture on this site read and under the limit, the rest left out. The
// copy and paste in a browser are e2e/rich-text-copy.spec.ts.
import { Fragment, Schema } from '@milkdown/kit/prose/model'
import { describe, expect, it } from 'vitest'
import { ANDROID_COPY_CHARACTERS, copyLimit, COPY_PICTURE_BYTES, ownAddress, PictureCache, picturesLeftOut, planCopy, type ReadPicture } from '../src/components/app/rich-text-copy'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    text: { group: 'inline' },
    image: { group: 'inline', inline: true, attrs: { src: { default: '' }, alt: { default: '' } } },
  },
})

const BASE = 'https://notes.example/notes/4'
const DESKTOP = copyLimit('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/159.0')
const image = (src: string) => schema.nodes.image.create({ src })
const fragment = (...srcs: string[]) => Fragment.from(schema.nodes.paragraph.create(null, [schema.text('Words '), ...srcs.map(image)]))
const picture = (bytes: number): ReadPicture => ({ dataUrl: `data:image/png;base64,${'A'.repeat(Math.ceil((bytes * 4) / 3))}`, bytes })

// The pictures read, by full address, from `src` and picture pairs.
const read = (...entries: [string, ReadPicture][]) => new Map(entries.map(([src, picture]) => [new URL(src, BASE).href, picture]))

const carried = (plan: ReturnType<typeof planCopy>) => plan.pictures.map((each) => (each.dataUrl ? `${each.src}:carried` : `${each.src}:left out`))

describe('planCopy', () => {
  it('carries each picture read, in document order, with its full address', () => {
    const pictures = read(
      ['/api/files/1/content', picture(100)],
      ['/api/files/2/content', picture(200)],
    )
    const plan = planCopy(fragment('/api/files/1/content', '/api/files/2/content'), pictures, DESKTOP, BASE)
    expect(plan.leftOut).toBe(0)
    expect(plan.pictures.map((each) => each.address)).toEqual(['https://notes.example/api/files/1/content', 'https://notes.example/api/files/2/content'])
    expect(plan.pictures.every((each) => each.dataUrl?.startsWith('data:image/png'))).toBe(true)
  })

  it('leaves out a picture not read yet, and counts it', () => {
    const plan = planCopy(fragment('/a.png', '/b.png'), read(['/b.png', picture(10)]), DESKTOP, BASE)
    expect(carried(plan)).toEqual(['/a.png:left out', '/b.png:carried'])
    expect(plan.leftOut).toBe(1)
  })

  it('leaves out one that would pass the limit, and a smaller one after it may still go', () => {
    const limit = { by: 'bytes' as const, max: 1000 }
    const pictures = read(
      ['/a.png', picture(600)],
      ['/b.png', picture(600)],
      ['/c.png', picture(300)],
    )
    const plan = planCopy(fragment('/a.png', '/b.png', '/c.png'), pictures, limit, BASE)
    expect(carried(plan)).toEqual(['/a.png:carried', '/b.png:left out', '/c.png:carried'])
    expect(plan.leftOut).toBe(1)
  })

  it('is 20 MB of pictures on a laptop', () => {
    expect(DESKTOP).toEqual({ by: 'bytes', max: COPY_PICTURE_BYTES })
    const pictures = read(
      ['/a.png', picture(15 * 1024 * 1024)],
      ['/b.png', picture(6 * 1024 * 1024)],
    )
    expect(planCopy(fragment('/a.png', '/b.png'), pictures, DESKTOP, BASE).leftOut).toBe(1)
  })

  it("on Android, 300,000 characters of data: (its clipboard's limit)", () => {
    const android = copyLimit('Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/159.0 Mobile')
    expect(android).toEqual({ by: 'characters', max: ANDROID_COPY_CHARACTERS })
    const pictures = read(
      ['/a.png', picture(150_000)],
      ['/b.png', picture(150_000)],
      ['/c.png', picture(20_000)],
    )
    // 200,000 characters each for the first two: only one fits, then the small one.
    expect(carried(planCopy(fragment('/a.png', '/b.png', '/c.png'), pictures, android, BASE))).toEqual(['/a.png:carried', '/b.png:left out', '/c.png:carried'])
  })

  it("leaves a picture on another site, or one that isn't an address, as it is: not counted", () => {
    const plan = planCopy(fragment('https://cdn.example/a.png', 'blob:https://notes.example/x', 'data:image/png;base64,AAAA'), new Map(), DESKTOP, BASE)
    expect(plan).toEqual({ pictures: [], leftOut: 0 })
  })
})

describe('ownAddress', () => {
  it('is the full address of a picture on this site, else null', () => {
    expect(ownAddress('/api/files/1/content', BASE)).toBe('https://notes.example/api/files/1/content')
    expect(ownAddress('https://notes.example/a.png?v=1', BASE)).toBe('https://notes.example/a.png?v=1')
    expect(ownAddress('https://other.example/a.png', BASE)).toBeNull()
    expect(ownAddress('javascript:alert(1)', BASE)).toBeNull()
  })
})

describe('what a copy that left pictures out says', () => {
  it('counts them', () => {
    expect(picturesLeftOut(1)).toBe("1 picture couldn't be copied. It'll paste only in this app.")
    expect(picturesLeftOut(2)).toBe("2 pictures couldn't be copied. They'll paste only in this app.")
  })
})

describe('PictureCache', () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  const cacheOf = (max: number) => new PictureCache({ by: 'bytes', max }, async (address) => picture(Number(new URL(address).searchParams.get('bytes'))))
  const at = (name: string, bytes: number) => `https://notes.example/${name}?bytes=${bytes}`

  it('keeps what it reads, up to the limit, letting go of the one used longest ago first', async () => {
    const cache = cacheOf(1000)
    cache.want(at('a', 400))
    cache.want(at('b', 400))
    await settle()
    // `a` used again: `b` is now the one used longest ago.
    cache.want(at('a', 400))
    cache.want(at('c', 400))
    await settle()
    expect(cache.get(at('a', 400))).toBeDefined()
    expect(cache.get(at('b', 400))).toBeUndefined()
    expect(cache.get(at('c', 400))).toBeDefined()
  })

  it('never keeps a picture over the limit on its own', async () => {
    const cache = cacheOf(1000)
    cache.want(at('small', 100))
    cache.want(at('huge', 5000))
    await settle()
    expect(cache.get(at('huge', 5000))).toBeUndefined()
    expect(cache.get(at('small', 100))).toBeDefined()
  })
})
