// A picture's width, kept as a comment straight after it
// (src/lib/markdown-image-widths.ts): the comment's form, the sizes a drag
// catches on, the remark plugin both renderers use, <Markdown>'s picture,
// and the merge. The editor's half is e2e/images.spec.ts "a picture's width".
import { renderToStaticMarkup } from 'react-dom/server'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { describe, expect, it } from 'vitest'
import { Markdown } from '../src/components/app/markdown'
import { mergeMarkdown } from '../src/lib/markdown-merge'
import { catchImageWidth, formatImageWidth, imageSizeName, parseImageWidth, remarkImageWidths } from '../src/lib/markdown-image-widths'

describe('formatImageWidth and parseImageWidth', () => {
  it('writes pixels and reads them back', () => {
    expect(formatImageWidth(320)).toBe('<!-- image width: 320 -->')
    expect(parseImageWidth('<!-- image width: 320 -->')).toBe(320)
    expect(parseImageWidth('<!--image width:320-->')).toBe(320)
  })
  it('reads only its own comment', () => {
    expect(parseImageWidth('<!-- a note -->')).toBeNull()
    expect(parseImageWidth('<!-- image width: wide -->')).toBeNull()
    expect(parseImageWidth('<!-- table widths: Item=140 -->')).toBeNull()
  })
})

describe('catchImageWidth', () => {
  it('catches on Small, Medium and Large within 16 pixels, and is free elsewhere', () => {
    expect(catchImageWidth(470)).toEqual({ width: 480, size: 'Medium' })
    expect(catchImageWidth(250)).toEqual({ width: 240, size: 'Small' })
    expect(catchImageWidth(600)).toEqual({ width: 600, size: null })
  })
  it('is never wider than the most it may be, nor catches on a size past it', () => {
    expect(catchImageWidth(900, 640)).toEqual({ width: 640, size: null })
    expect(catchImageWidth(715, 700)).toEqual({ width: 700, size: null })
    expect(catchImageWidth(10)).toEqual({ width: 48, size: null })
  })
  it('names a size', () => {
    expect(imageSizeName(720)).toBe('Large')
    expect(imageSizeName(500)).toBeNull()
    expect(imageSizeName(null)).toBeNull()
  })
})

describe('remarkImageWidths', () => {
  type Tree = { children: { type: string; children?: { type: string; width?: number; value?: string }[] }[] }
  const tree = (markdown: string) => {
    const processor = unified().use(remarkParse).use(remarkImageWidths)
    return processor.runSync(processor.parse(markdown)) as unknown as Tree
  }

  it('takes the comment off the tree and puts the width on the picture', () => {
    const paragraph = tree('![Fuse box](/f.png)<!-- image width: 320 -->\n').children[0]
    expect(paragraph.children!.map((node) => node.type)).toEqual(['image'])
    expect(paragraph.children![0].width).toBe(320)
  })
  it('in a line of words too, each picture its own', () => {
    const paragraph = tree('See ![a](/a.png)<!-- image width: 240 --> and ![b](/b.png) here.\n').children[0]
    expect(paragraph.children!.map((node) => node.type)).toEqual(['text', 'image', 'text', 'image', 'text'])
    expect(paragraph.children![1].width).toBe(240)
    expect(paragraph.children![3].width).toBeUndefined()
  })
  it('leaves any other comment, and one after no picture or apart from it', () => {
    expect(tree('![a](/a.png)<!-- a note -->\n').children[0].children!.map((node) => node.type)).toEqual(['image', 'html'])
    expect(tree('Words<!-- image width: 320 -->\n').children[0].children!.map((node) => node.type)).toEqual(['text', 'html'])
    expect(tree('![a](/a.png) <!-- image width: 320 -->\n').children[0].children!.map((node) => node.type)).toEqual(['image', 'text', 'html'])
    // On its own line, it's a block of HTML of its own.
    expect(tree('![a](/a.png)\n<!-- image width: 320 -->\n').children.map((node) => node.type)).toEqual(['paragraph', 'html'])
  })
})

describe('Markdown', () => {
  it('draws the picture at its width, inside the column, and never the comment', () => {
    const html = renderToStaticMarkup(<Markdown>{'![Fuse box](/f.png)<!-- image width: 320 -->\n'}</Markdown>)
    expect(html).not.toContain('image width')
    expect(html).toMatch(/<img[^>]* width="320"/)
    expect(html).toMatch(/<img[^>]* data-width="320"/)
    expect(html).toMatch(/<img[^>]*class="[^"]*max-w-full/)
    expect(html).toMatch(/<img[^>]*class="[^"]*h-auto/)
  })
  it('a picture with no comment has no width', () => {
    expect(renderToStaticMarkup(<Markdown>{'![a](/a.png)\n'}</Markdown>)).not.toContain('width=')
  })
  it('still shows another comment after a picture as its characters', () => {
    expect(renderToStaticMarkup(<Markdown>{'![a](/a.png)<!-- a note -->\n'}</Markdown>)).toContain('&lt;!-- a note --&gt;')
  })
})

describe('mergeMarkdown, a picture with a width', () => {
  const original = 'Before.\n\n![Fuse box](/f.png)<!--  image width:320  -->\n\nAfter.\n'
  const baseline = 'Before.\n\n![Fuse box](/f.png)<!-- image width: 320 -->\n\nAfter.\n'

  it('an edit elsewhere keeps the picture and its comment as written', () => {
    const current = 'Before, edited.\n\n![Fuse box](/f.png)<!-- image width: 320 -->\n\nAfter.\n'
    expect(mergeMarkdown(original, baseline, current)).toBe('Before, edited.\n\n![Fuse box](/f.png)<!--  image width:320  -->\n\nAfter.\n')
  })
  it('a changed width is an edit to its line', () => {
    const current = 'Before.\n\n![Fuse box](/f.png)<!-- image width: 480 -->\n\nAfter.\n'
    expect(mergeMarkdown(original, baseline, current)).toBe(current)
  })
  it('a width set adds the comment, and put back to its own size takes it off', () => {
    const plain = 'Before.\n\n![Fuse box](/f.png)\n\nAfter.\n'
    expect(mergeMarkdown(plain, plain, baseline)).toBe(baseline)
    expect(mergeMarkdown(baseline, baseline, plain)).toBe(plain)
  })
})
