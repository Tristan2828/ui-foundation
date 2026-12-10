// What a paste keeps of a link or an image (src/components/app/rich-text-paste.ts
// cleanPasted): the address linkHref makes of the pasted one, never the
// pasted one itself. The browser paste is e2e/rich-text-editor.spec.ts "paste".
import { Fragment, Schema } from '@milkdown/kit/prose/model'
import { describe, expect, it } from 'vitest'
import { cleanFragment } from '../src/components/app/rich-text-paste'
import { linkHref } from '../src/lib/link-href'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    text: { group: 'inline' },
    image: { group: 'inline', inline: true, attrs: { src: { default: '' }, alt: { default: '' } } },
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
