// What a paste keeps of a link or an image (src/components/app/rich-text-paste.ts
// cleanPasted): the address linkHref makes of the pasted one, never the
// pasted one itself. The browser paste is e2e/rich-text-editor.spec.ts "paste".
import { Fragment, Schema } from '@milkdown/kit/prose/model'
import { describe, expect, it } from 'vitest'
import { cleanFragment, imageSource, LEFT_OUT, picturesMissing } from '../src/components/app/rich-text-paste'
import { linkHref } from '../src/lib/link-href'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    text: { group: 'inline' },
    image: { group: 'inline', inline: true, attrs: { src: { default: '' }, alt: { default: '' }, title: { default: '' }, width: { default: null } } },
  },
  marks: { link: { attrs: { href: {}, title: { default: null } } } },
})

const linked = (href: string, words = 'words') => schema.text(words, [schema.marks.link.create({ href, title: 'Its title' })])
const paragraph = (...inline: Parameters<typeof Fragment.from>[0][]) => schema.nodes.paragraph.create(null, inline.flat() as never)

function hrefsAfterPaste(...hrefs: string[]) {
  const { content } = cleanFragment(Fragment.from(paragraph(...hrefs.map((href) => linked(href)))))
  const out: (string | null)[] = []
  content.firstChild!.forEach((node) => out.push((node.marks.find((mark) => mark.type.name === 'link')?.attrs.href as string | undefined) ?? null))
  return out
}

describe('a pasted link', () => {
  it('stores the address linkHref returns, not the one pasted', () => {
    // A scheme followed by a digit reads as a host and port to linkHref.
    const sneaky = 'javascript:0;alert(1)'
    expect(linkHref(sneaky)).toBe('https://javascript:0;alert(1)')
    expect(hrefsAfterPaste(sneaky, 'example.com/guide', 'https://ok.example/')).toEqual([
      'https://javascript:0;alert(1)',
      'https://example.com/guide',
      'https://ok.example/',
    ])
  })

  it('keeps its title', () => {
    const { content } = cleanFragment(Fragment.from(paragraph(linked('example.com'))))
    expect(content.firstChild!.firstChild!.marks[0].attrs).toEqual({ href: 'https://example.com', title: 'Its title' })
  })

  it('that linkHref refuses, or reads as no address, keeps its words without the link', () => {
    const { content } = cleanFragment(Fragment.from(paragraph(linked('javascript:alert(1)', 'evil'), linked('  ', 'blank'))))
    expect(content.firstChild!.textContent).toBe('evilblank')
    expect(content.firstChild!.firstChild!.marks).toEqual([])
  })
})

describe('a pasted image', () => {
  const image = (src: string) => schema.nodes.image.create({ src, alt: 'a' })

  it('stores the address linkHref returns', () => {
    const { content, droppedImages } = cleanFragment(Fragment.from(paragraph(image('javascript:0;x'), image('cdn.example/a.png'))))
    const srcs: string[] = []
    content.firstChild!.forEach((node) => srcs.push(node.attrs.src as string))
    expect(srcs).toEqual(['https://javascript:0;x', 'https://cdn.example/a.png'])
    expect(droppedImages).toBe(0)
  })

  it('whose address is refused is dropped', () => {
    const { content, droppedImages } = cleanFragment(Fragment.from(paragraph(image('javascript:alert(1)'), image(''))))
    expect(content.firstChild!.childCount).toBe(0)
    expect(droppedImages).toBe(2)
  })
})

// A 1×1 PNG, as a copy out of the editor carries a picture.
const DATA_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

describe('whose a pasted picture is (imageSource)', () => {
  const HERE = 'https://notes.example'
  const ELSEWHERE = 'https://home.example'

  it('copied from this site: its path and query, any data: dropped unread', () => {
    expect(imageSource(DATA_PNG, `${HERE}/api/files/12/content?v=2`, HERE)).toBe('/api/files/12/content?v=2')
    expect(imageSource(`${HERE}/api/files/12/content`, `${HERE}/api/files/12/content`, HERE)).toBe('/api/files/12/content')
  })

  it('carried as data: from another site: kept, for the paste to store', () => {
    expect(imageSource(DATA_PNG, `${ELSEWHERE}/api/files/3/content`, HERE)).toBe(DATA_PNG)
    expect(imageSource(DATA_PNG, null, HERE)).toBe(DATA_PNG)
  })

  it('copied from another site and not carried: left out', () => {
    expect(imageSource(`${ELSEWHERE}/api/files/3/content`, `${ELSEWHERE}/api/files/3/content`, HERE)).toBe(LEFT_OUT)
  })

  it("a full address on this site (a browser's own copy of a read view): its path and query", () => {
    expect(imageSource(`${HERE}/api/files/7/content`, null, HERE)).toBe('/api/files/7/content')
  })

  it('a path or a relative address: left out, as nothing says whose it is', () => {
    expect(imageSource('/api/files/12/content', null, HERE)).toBe(LEFT_OUT)
    expect(imageSource('a.png', null, HERE)).toBe(LEFT_OUT)
  })

  it("a picture on another site, or a marker that isn't an address, is as pasted", () => {
    expect(imageSource('https://cdn.example/a.png', null, HERE)).toBe('https://cdn.example/a.png')
    expect(imageSource('https://cdn.example/a.png', 'javascript:alert(1)', HERE)).toBe('https://cdn.example/a.png')
  })

  it('left out is a src the paste drops and counts', () => {
    const { content, droppedImages } = cleanFragment(Fragment.from(paragraph(schema.nodes.image.create({ src: LEFT_OUT }))))
    expect(content.firstChild!.childCount).toBe(0)
    expect(droppedImages).toBe(1)
  })
})

describe('a picture pasted as data:', () => {
  const pasted = () => schema.nodes.image.create({ src: DATA_PNG, alt: 'A desk', title: 'Desk', width: 320 })

  it('stays where it was, under a stand-in address, with its description, title and width; its file by that address', () => {
    const { content, images, droppedImages } = cleanFragment(Fragment.from(paragraph(schema.text('Before '), pasted(), schema.text(' after'))))
    const line = content.firstChild!
    expect(line.childCount).toBe(3)
    const image = line.child(1)
    expect(String(image.attrs.src)).toMatch(/^pasted-image:\d+$/)
    expect(image.attrs).toMatchObject({ alt: 'A desk', title: 'Desk', width: 320 })
    expect([...images.keys()]).toEqual([image.attrs.src])
    expect(images.get(String(image.attrs.src))!.type).toBe('image/png')
    expect(droppedImages).toBe(0)
  })

  it('without `upload`, is dropped and counted', () => {
    const { content, images, droppedImages } = cleanFragment(Fragment.from(paragraph(schema.text('Words '), pasted())), false)
    expect(content.firstChild!.textContent).toBe('Words ')
    expect(content.firstChild!.childCount).toBe(1)
    expect(images.size).toBe(0)
    expect(droppedImages).toBe(1)
  })

  it("that isn't an image in base64 is dropped and counted", () => {
    const { images, droppedImages } = cleanFragment(Fragment.from(paragraph(schema.nodes.image.create({ src: 'data:text/html,<b>x</b>' }))))
    expect(images.size).toBe(0)
    expect(droppedImages).toBe(1)
  })
})

describe('what a paste says of pictures that did not come', () => {
  it('counts them', () => {
    expect(picturesMissing(1)).toBe("1 picture didn't come with the copy. Copy it from where it is and paste it here.")
    expect(picturesMissing(2)).toBe("2 pictures didn't come with the copy. Copy them from where they are and paste them here.")
  })
})
