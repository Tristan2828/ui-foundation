// What a paste into the rich-text editor arrives as (milkdown-editor.tsx
// wires each piece in):
//
// - pasteHtml, before ProseMirror reads a paste's HTML: Word's list
//   paragraphs (`mso-list`) become list items, a Notion or GitHub to-do a
//   task item with its tick, and `language-*` on code a code block's
//   language. And whose each picture is (imageSource): a copy out of
//   this editor (rich-text-copy.ts) carries each picture as `data:` and
//   marks it `data-copied-from` with its full address. Pasted back on the
//   same site, the picture is its address again (nothing uploaded); on
//   another, its `data:` is stored there. A picture at a bare path
//   (`/api/files/12/content`), which an app on an older release still
//   sends, is left out: nothing says whose it is, and every app numbers
//   its files its own way. The marker never reaches the document.
// - cleanPasted, on what ProseMirror read from the HTML: raw HTML chips
//   become their text; a link keeps the address linkHref makes of its
//   own (`example.com` gains https://), and one linkHref refuses
//   (`javascript:`) keeps its words, not the link; an image keeps the
//   address linkHref makes of its own, one whose address is refused (or
//   that pasteHtml left out) is dropped and counted, and one carried in
//   the HTML as `data:` stays where it was, with its description and
//   width, under a stand-in address (`pasted-image:<n>`) the image upload
//   swaps for its upload in the same dispatch
//   (rich-text-image-upload.ts), or, without `upload`, is dropped and
//   counted; and in a table cell, the blocks join with spaces, as a GFM
//   cell is one line.
// - pastePlainText, for a paste with no HTML: read as Markdown (still no
//   HTML), its single line breaks kept as hard breaks (an address pasted
//   as three lines stays three lines); a web or email address alone
//   becomes a link, or links the words selected; text into a table cell
//   joins its lines with spaces.
//
// React-free; the DOM only through DOMParser and File. Its rules are unit
// tested in a browser by e2e/rich-text-editor.spec.ts "paste".
import { Fragment, Slice, type Node as ProseNode, type Schema } from '@milkdown/kit/prose/model'
import type { EditorView } from '@milkdown/kit/prose/view'
import { linkHref } from '@/lib/link-href'
import { holdPastedImages, PASTED_IMAGE } from './rich-text-image-upload'

/** What a paste says when it carries images the field can't take. */
export const NO_IMAGES_HERE = "Images can't be added here."

/** What a paste says when pictures in it didn't come with the copy (a field that takes pictures). */
export function picturesMissing(count: number): string {
  return count === 1
    ? "1 picture didn't come with the copy. Copy it from where it is and paste it here."
    : `${count} pictures didn't come with the copy. Copy them from where they are and paste them here.`
}

/** What a paste of `dropped` pictures it couldn't keep says: why, with a count. */
export function droppedImagesMessage(dropped: number, uploads: boolean): string {
  return uploads ? picturesMissing(dropped) : NO_IMAGES_HERE
}

// A web or email address and nothing else (spaces at its ends aside):
// `https://…`, `http://…`, `www.…`, `name@example.com`, or `mailto:`.
const WEB = /^(?:https?:\/\/[^\s<>]+\.?[^\s<>]*|www\.[^\s<>.]+\.[^\s<>]+)$/i
const EMAIL = /^(?:mailto:)?[^\s@<>()[\]]+@[^\s@<>()[\]]+\.[a-z]{2,}$/i

/** The address `text` is, when it is one web or email address alone; else `null`. */
export function addressOf(text: string): string | null {
  const value = text.trim()
  if (!WEB.test(value) && !EMAIL.test(value)) return null
  if (/^https?:\/\/$/i.test(value)) return null
  const href = linkHref(value)
  return href ? href : null
}

/** Whether the caret (or the selection's start) is in a table cell. */
function inTableCell(view: EditorView): boolean {
  const { $from } = view.state.selection
  for (let depth = $from.depth; depth > 0; depth--) {
    const role = $from.node(depth).type.spec.tableRole
    if (role === 'cell' || role === 'header_cell') return true
  }
  return false
}

function inCode(view: EditorView): boolean {
  const { $from, from, to } = view.state.selection
  if ($from.parent.type.spec.code) return true
  let code = false
  view.state.doc.nodesBetween(from, Math.max(to, from + 1), (node) => {
    if (node.marks.some((mark) => mark.type.spec.code)) code = true
  })
  return code || $from.marks().some((mark) => mark.type.spec.code)
}

// ---------------------------------------------------------------- HTML

const MSO_LEVEL = /mso-list:\s*\S+\s+level(\d+)/i

// Word's list marker, for whether its list is numbered: `1.`, `a)`, `iv.`.
function wordMarkerOrdered(marker: string): boolean {
  return /^\(?[0-9a-z]{1,4}[.)]$/i.test(marker.replace(/\s+/g, ''))
}

// Word writes a list as paragraphs, each with its level in its style and
// its marker (`·` and spaces, or `1.`) in a span it hides from itself.
// Each run of them becomes a list, nested by level.
function wordLists(doc: Document) {
  const paragraphs = Array.from(doc.querySelectorAll('p')).filter((p) => MSO_LEVEL.test(p.getAttribute('style') ?? ''))
  const done = new Set<Element>()
  for (const first of paragraphs) {
    if (done.has(first)) continue
    const run: Element[] = []
    let next: Element | null = first
    while (next && next.tagName === 'P' && MSO_LEVEL.test(next.getAttribute('style') ?? '')) {
      run.push(next)
      done.add(next)
      next = next.nextElementSibling
    }
    const root = doc.createElement('div')
    first.before(root)
    // The open lists, one per level.
    const stack: { level: number; list: HTMLElement }[] = []
    for (const paragraph of run) {
      const level = Number(MSO_LEVEL.exec(paragraph.getAttribute('style') ?? '')![1])
      const ignored = Array.from(paragraph.querySelectorAll('span')).filter((span) =>
        /mso-list:\s*ignore/i.test(span.getAttribute('style') ?? ''),
      )
      const marker = ignored.map((span) => span.textContent ?? '').join('').trim()
      ignored.forEach((span) => span.remove())
      const tag = wordMarkerOrdered(marker) ? 'ol' : 'ul'
      while (stack.length > 0 && stack[stack.length - 1].level > level) stack.pop()
      let top = stack[stack.length - 1]
      if (!top || top.level < level || top.list.tagName.toLowerCase() !== tag) {
        if (top && top.level === level) stack.pop()
        const list = doc.createElement(tag)
        const parentItem = stack.length > 0 ? stack[stack.length - 1].list.lastElementChild : null
        ;(parentItem ?? root).append(list)
        top = { level, list }
        stack.push(top)
      }
      const item = doc.createElement('li')
      const words = doc.createElement('p')
      words.append(...Array.from(paragraph.childNodes))
      item.append(words)
      top.list.append(item)
      paragraph.remove()
    }
    root.replaceWith(...Array.from(root.childNodes))
  }
}

// A to-do: Notion's (`ul.to-do-list`, its box a `div.checkbox`, ticked
// `checkbox-on`) or a page's own (`li` holding a checkbox input, as
// GitHub's). Each becomes the task item Milkdown reads, its box gone.
function toDos(doc: Document) {
  for (const item of Array.from(doc.querySelectorAll('li'))) {
    const notionBox = item.querySelector(':scope > .checkbox, :scope > div > .checkbox')
    const input = item.querySelector<HTMLInputElement>(':scope > input[type=checkbox], :scope > p > input[type=checkbox]')
    const notion = item.closest('ul.to-do-list') !== null || notionBox !== null
    if (!notion && !input) continue
    const checked = input
      ? input.checked || input.hasAttribute('checked')
      : Boolean(notionBox?.classList.contains('checkbox-on') || item.querySelector('.to-do-children-checked'))
    notionBox?.remove()
    input?.remove()
    item.setAttribute('data-item-type', 'task')
    item.setAttribute('data-checked', String(checked))
  }
}

// `<pre><code class="language-js">`: the language onto the code block
// (Milkdown reads `pre[data-language]`).
function codeLanguages(doc: Document) {
  for (const pre of Array.from(doc.querySelectorAll('pre'))) {
    if (pre.dataset.language) continue
    const named = [pre, ...Array.from(pre.querySelectorAll('code'))]
      .flatMap((element) => Array.from(element.classList))
      .find((name) => /^(language|lang)-/.test(name))
    const language = named?.replace(/^(language|lang)-/, '').toLowerCase()
    if (language) pre.dataset.language = language
  }
}

/** The attribute a copy out of the editor marks each of its pictures with: the picture's full address. */
export const COPIED_FROM = 'data-copied-from'

/** A `src` linkHref refuses, so `clean` drops and counts the picture. */
export const LEFT_OUT = 'left-out:'

// An http(s) address, read against `base`; `null` for anything else.
function webAddress(value: string, base: string): URL | null {
  try {
    const url = new URL(value, base)
    return /^https?:$/.test(url.protocol) ? url : null
  } catch {
    return null
  }
}

/**
 * Whose a pasted picture is, from its `src` and its `data-copied-from`
 * (none: `null`), on the page at `origin`: the `src` to read it with.
 * The first that fits: copied from this site, its path and query (any
 * `data:` dropped unread); carried as `data:`, kept for `clean` to store;
 * copied from another site and not carried, left out; a full address on
 * this site, its path and query; a path or a relative address, left out;
 * anything else (a picture on another site) as pasted.
 */
export function imageSource(src: string, copiedFrom: string | null, origin: string): string {
  const value = src.trim()
  const marked = copiedFrom?.trim() ?? ''
  const from = /^https?:\/\//i.test(marked) ? webAddress(marked, origin) : null
  if (from && from.origin === origin) return from.pathname + from.search
  if (/^data:/i.test(value)) return src
  if (from) return LEFT_OUT
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    const full = webAddress(value, origin)
    return full && full.origin === origin ? full.pathname + full.search : src
  }
  // `//host/a.png` is another site's (linkHref refuses it); `` is no picture.
  if (value === '' || value.startsWith('//')) return src
  return LEFT_OUT
}

function imageOwners(doc: Document, origin: string) {
  for (const image of Array.from(doc.querySelectorAll('img'))) {
    const copiedFrom = image.getAttribute(COPIED_FROM)
    image.removeAttribute(COPIED_FROM)
    const src = image.getAttribute('src') ?? ''
    const next = imageSource(src, copiedFrom, origin)
    if (next !== src) image.setAttribute('src', next)
  }
}

/** A paste's HTML, before ProseMirror reads it: Word's lists, to-dos, code languages and whose each picture is. */
export function pasteHtml(html: string, origin: string | undefined = globalThis.location?.origin): string {
  if (typeof DOMParser === 'undefined') return html
  if (!/mso-list|checkbox|to-do|language-|lang-|<img/i.test(html)) return html
  const doc = new DOMParser().parseFromString(html, 'text/html')
  wordLists(doc)
  toDos(doc)
  codeLanguages(doc)
  if (origin) imageOwners(doc, origin)
  return doc.body.innerHTML
}

// ---------------------------------------------------------------- slices

// A `data:` image's bytes, as a file to upload; `null` when it isn't an
// image in base64.
function dataImageFile(src: string, index: number): File | null {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]*)$/i.exec(src)
  if (!match) return null
  try {
    const binary = atob(match[2].replace(/\s+/g, ''))
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    const extension = match[1].split('/')[1].replace(/\+.*$/, '')
    return new File([bytes], `pasted-${index + 1}.${extension}`, { type: match[1] })
  } catch {
    return null
  }
}

type Cleaned = { content: Fragment; images: Map<string, File>; droppedImages: number; uploads: boolean }

let pastedCount = 0

/** `clean` on its own, for tests/rich-text-paste.test.ts. Not exported by the package. */
export function cleanFragment(fragment: Fragment, uploads = true): { content: Fragment; images: Map<string, File>; droppedImages: number } {
  const found: Cleaned = { content: Fragment.empty, images: new Map(), droppedImages: 0, uploads }
  const content = clean(fragment, found)
  return { content, images: found.images, droppedImages: found.droppedImages }
}

function clean(fragment: Fragment, found: Cleaned): Fragment {
  const nodes: ProseNode[] = []
  fragment.forEach((pastedNode) => {
    let node = pastedNode
    const schema = node.type.schema
    if (node.type.name === 'html') {
      // Raw HTML as Milkdown's chip becomes the text it shows.
      const value = String(node.attrs.value ?? '')
      if (value) nodes.push(schema.text(value, node.marks))
      return
    }
    if (node.type.name === 'image') {
      const src = String(node.attrs.src ?? '')
      if (/^data:/i.test(src)) {
        // Kept where it was, with its description and width, under a
        // stand-in the image upload swaps for its upload.
        const file = found.uploads ? dataImageFile(src, found.images.size) : null
        if (!file) {
          found.droppedImages++
          return
        }
        const standIn = `${PASTED_IMAGE}${++pastedCount}`
        found.images.set(standIn, file)
        nodes.push(node.type.create({ ...node.attrs, src: standIn }, node.content, node.marks))
        return
      }
      const href = src ? linkHref(src) : null
      if (!href) {
        found.droppedImages++
        return
      }
      if (href !== src) node = node.type.create({ ...node.attrs, src: href }, node.content, node.marks)
    }
    // A link stores the address linkHref returns, never the one pasted (which
    // linkHref may have read as something else); one it refuses, or reads
    // as no address, keeps its words.
    let marks = node.marks
    const link = schema.marks.link
    const pasted = link ? marks.find((mark) => mark.type === link) : undefined
    if (pasted) {
      const href = linkHref(String(pasted.attrs.href ?? ''))
      marks = pasted.removeFromSet(marks)
      if (href) marks = link.create({ ...pasted.attrs, href }).addToSet(marks)
    }
    if (node.isText) nodes.push(schema.text(node.text ?? '', marks))
    else nodes.push(node.type.create(node.attrs, clean(node.content, found), marks))
  })
  return Fragment.fromArray(nodes)
}

// What a cell can hold of a paste: every block's words, joined by spaces
// (a hard break is a space too). A pasted table is left alone: the
// table's own paste puts its cells in place.
function forCell(slice: Slice, schema: Schema): Slice {
  let hasTable = false
  let blocks = 0
  slice.content.descendants((node) => {
    if (node.type.spec.tableRole) hasTable = true
    if (node.isTextblock) blocks++
    return !hasTable
  })
  const onlyParagraph = slice.content.childCount === 1 && slice.content.firstChild?.type === schema.nodes.paragraph
  if (hasTable || (blocks <= 1 && (onlyParagraph || slice.content.firstChild?.isInline))) return slice
  const inline: ProseNode[] = []
  slice.content.descendants((node) => {
    if (!node.isTextblock) return true
    if (node.content.size === 0) return false
    if (inline.length > 0) inline.push(schema.text(' '))
    node.content.forEach((child) => inline.push(child.type.spec.linebreak || child.type.name === 'hardbreak' ? schema.text(' ') : child))
    return false
  })
  if (inline.length === 0) return Slice.empty
  return new Slice(Fragment.from(schema.nodes.paragraph.create(null, inline)), 1, 1)
}

export type PasteImages = {
  /** How many images were left out (no `upload`, an address that's refused, or one that didn't come with the copy). */
  dropped: number
}

/**
 * A paste, as ProseMirror read it, made safe to save: see the file's
 * opening. `uploads`: whether the field takes images; without it a
 * `data:` image is dropped and counted. The `data:` images kept are held
 * for the image upload, which swaps their stand-ins once the paste is in.
 */
export function cleanPasted(view: EditorView, slice: Slice, uploads: boolean): { slice: Slice } & PasteImages {
  const found: Cleaned = { content: Fragment.empty, images: new Map(), droppedImages: 0, uploads }
  const content = clean(slice.content, found)
  let next = new Slice(content, slice.openStart, slice.openEnd)
  if (inTableCell(view)) next = forCell(next, view.state.schema)
  holdPastedImages(found.images)
  return { slice: next, dropped: found.droppedImages }
}

// ---------------------------------------------------------------- plain text

// A paste's soft line breaks (a newline inside a paragraph) as hard
// breaks, so lines pasted as lines stay lines.
function hardBreaks(fragment: Fragment, schema: Schema): Fragment {
  const hard = schema.nodes.hardbreak
  if (!hard) return fragment
  const nodes: ProseNode[] = []
  fragment.forEach((node) => {
    if (node.isText && node.text?.includes('\n')) {
      node.text.split('\n').forEach((part, index) => {
        if (index > 0) nodes.push(hard.create(null, undefined, node.marks.filter((mark) => mark.type.name !== 'link')))
        if (part) nodes.push(schema.text(part, node.marks))
      })
      return
    }
    // Milkdown reads a soft break as an inline hard break, drawn and
    // written as a space and a newline: made a real one.
    if (node.type === hard && node.attrs.isInline) {
      nodes.push(hard.create({ ...node.attrs, isInline: false }, undefined, node.marks))
      return
    }
    if (node.isText || node.isLeaf || node.type.spec.code) nodes.push(node)
    else nodes.push(node.copy(hardBreaks(node.content, schema)))
  })
  return Fragment.fromArray(nodes)
}

/**
 * Lines of plain text pasted into a table cell, joined with spaces (a GFM
 * cell is one line). Called before the table's own paste, which would
 * spread them over the row. Returns whether it was this paste.
 */
export function pasteLinesIntoCell(view: EditorView, text: string): boolean {
  if (!inTableCell(view) || inCode(view) || !/\n/.test(text.trim())) return false
  const line = text.replace(/\s*\r?\n\s*/g, ' ').trimEnd()
  view.dispatch(view.state.tr.insertText(line).scrollIntoView())
  return true
}

export type PlainPaste = {
  /** The editor's Markdown parser. */
  parse: (markdown: string) => ProseNode | string | null | undefined
  /** The clipboard has HTML too: only an address over selected words is this paste's. */
  hasHtml: boolean
  /** Whether the field takes images (`upload`). */
  uploads: boolean
  /** Images the Markdown carried that couldn't be kept, after the paste went in (cleanPasted). */
  onImages: (images: PasteImages) => void
}

/**
 * The paste of `text` (the clipboard's plain text). Returns whether it was
 * handled; else ProseMirror's own paste goes on.
 */
export function pastePlainText(view: EditorView, text: string, { parse, hasHtml, uploads, onImages }: PlainPaste): boolean {
  const { state } = view
  const { selection, schema } = state
  if (!text || inCode(view)) return false
  const address = addressOf(text)
  const link = schema.marks.link

  // An address pasted over selected words links them, the words kept.
  if (address && link && !selection.empty && selection.$from.sameParent(selection.$to) && selection.$from.parent.isTextblock) {
    view.dispatch(state.tr.removeMark(selection.from, selection.to, link).addMark(selection.from, selection.to, link.create({ href: address })).scrollIntoView())
    return true
  }
  if (hasHtml) return false

  // An address alone: a link, its words as pasted.
  if (address && link) {
    const words = text.trim()
    const tr = state.tr.replaceSelectionWith(schema.text(words, [link.create({ href: address })]), false)
    tr.removeStoredMark(link)
    view.dispatch(tr.scrollIntoView())
    return true
  }

  if (pasteLinesIntoCell(view, text)) return true

  const parsed = parse(text.replace(/\r\n?/g, '\n'))
  if (!parsed || typeof parsed === 'string') return false
  // Text with no Markdown in it (one plain line) goes in exactly as typed,
  // spaces at its ends kept.
  const only = parsed.childCount === 1 ? parsed.firstChild : null
  const plainLine =
    only?.type.name === 'paragraph' &&
    only.childCount === 1 &&
    only.firstChild!.isText &&
    only.firstChild!.marks.length === 0 &&
    !text.trim().includes('\n') &&
    only.textContent === text.trim()
  if (plainLine) {
    view.dispatch(state.tr.insertText(text).scrollIntoView())
    return true
  }
  const content = hardBreaks(parsed.content, schema)
  const { slice, dropped } = cleanPasted(view, Slice.maxOpen(content), uploads)
  view.dispatch(state.tr.replaceSelection(slice).scrollIntoView())
  if (dropped > 0) onImages({ dropped })
  return true
}
