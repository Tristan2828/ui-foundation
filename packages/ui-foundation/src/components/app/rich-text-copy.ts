// A copy out of the rich-text editor carries its pictures, so pasted into
// another app (another site, its own files) each arrives where it was,
// with its description and width (milkdown-editor.tsx wires it in):
//
// - Reading ahead (copyPicturesPlugin, PictureCache): the copy has to be
//   synchronous (the only way a drag can carry anything, no permission
//   asked, and a cut can't delete the words before the clipboard has
//   them), so the pictures' bytes are read before the key is pressed: each
//   picture on this site as it loads in the editor, and again when a
//   selection takes it in or the mouse goes down on it (a drag). It's read
//   from the browser's cache (pictures are sent `immutable`) and kept as a
//   `data:` address by its full address, in one cache for the page, at
//   most the limit's worth, the one used longest ago let go first. Read
//   only when the selection took it in, Ctrl+A then Ctrl+C straight after
//   was too quick for it.
// - The plan (planCopy): in document order, each picture on this site
//   is carried as `data:` if it was read and fits under the limit, else
//   left out; a picture that would pass the limit is left out and a
//   smaller one after it may still go. The limit is 20 MB of pictures; on
//   Android, whose clipboard takes about 1 MB a copy (in two-byte
//   characters) and past it can fail whole, 300,000 characters of `data:`.
// - The HTML (copySerializer, the view's clipboardSerializer): each
//   picture on this site is written with its `data:` as `src` (or its full
//   address, when left out), and `data-copied-from` its full address
//   either way, which a paste reads (rich-text-paste.ts imageSource):
//   back on this site, the address; elsewhere, the `data:` stored there,
//   or nothing for one left out. A picture on another site is written as
//   it is. The text stays Markdown (clipboardTextSerializer), with the
//   pictures' addresses as written.
// - Copy, cut and a drag out all use it. A copy or cut that leaves any
//   picture out says so (onLeftOut); a drag doesn't (most drags stay in
//   the note, and a paste elsewhere says what's missing).
// - Copy Table (rich-text-table.ts copyTable) is asynchronous already:
//   it reads its table's pictures first (readPictures) and serializes
//   with those (withPictures).
//
// Not carried: a picture on another site (its address is pasted), and a
// copy of a read view (<Markdown>), which the browser makes itself.
import { DOMSerializer, type DOMOutputSpec, type Fragment, type Node as ProseNode, type Schema } from '@milkdown/kit/prose/model'
import { Plugin, PluginKey, type EditorState } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { readOwnPicture } from '@/api/gateway/pictures'
import { COPIED_FROM } from './rich-text-paste'

/** How many bytes of pictures one copy carries. */
export const COPY_PICTURE_BYTES = 20 * 1024 * 1024

/** On Android, how many characters of `data:` one copy carries (its clipboard takes about 1 MB). */
export const ANDROID_COPY_CHARACTERS = 300_000

export type CopyLimit = { by: 'bytes' | 'characters'; max: number }

/** The limit for the browser whose user agent this is. */
export function copyLimit(userAgent: string): CopyLimit {
  return /Android/i.test(userAgent) ? { by: 'characters', max: ANDROID_COPY_CHARACTERS } : { by: 'bytes', max: COPY_PICTURE_BYTES }
}

/** What a copy or cut that left pictures out says. */
export function picturesLeftOut(count: number): string {
  return count === 1 ? "1 picture couldn't be copied. It'll paste only in this app." : `${count} pictures couldn't be copied. They'll paste only in this app.`
}

/** A picture read: its `data:` address and how many bytes it is. */
export type ReadPicture = { dataUrl: string; bytes: number }

/** A picture's full address when it's on the site of `base` (the page's address); else `null`. */
export function ownAddress(src: string, base: string): string | null {
  if (!src || /^(data|blob):/i.test(src.trim())) return null
  try {
    const url = new URL(src.trim(), base)
    if (!/^https?:$/.test(url.protocol)) return null
    return url.origin === new URL(base).origin ? url.href : null
  } catch {
    return null
  }
}

/** A picture on this site in a copy: its `src`, its full address, and its `data:` when carried. */
export type CopiedPicture = { src: string; address: string; dataUrl: string | null }

/** What a copy carries: each picture on this site in document order, and how many are left out. */
export type CopyPlan = { pictures: CopiedPicture[]; leftOut: number }

const cost = (picture: ReadPicture, limit: CopyLimit) => (limit.by === 'bytes' ? picture.bytes : picture.dataUrl.length)

/**
 * The plan for copying `fragment`, from the pictures read (by full address) and
 * the limit: see the file's opening. `base`: the page's address.
 */
export function planCopy(fragment: Fragment, read: { get(address: string): ReadPicture | undefined }, limit: CopyLimit, base: string): CopyPlan {
  const pictures: CopiedPicture[] = []
  let used = 0
  let leftOut = 0
  fragment.descendants((node) => {
    if (node.type.name !== 'image') return true
    const src = String(node.attrs.src ?? '')
    const address = ownAddress(src, base)
    if (!address) return false
    const picture = read.get(address)
    if (picture && used + cost(picture, limit) <= limit.max) {
      used += cost(picture, limit)
      pictures.push({ src, address, dataUrl: picture.dataUrl })
    } else {
      leftOut++
      pictures.push({ src, address, dataUrl: null })
    }
    return false
  })
  return { pictures, leftOut }
}

// The image's spec, with `attrs` set on its element.
function withAttrs(spec: DOMOutputSpec, attrs: Record<string, string>): DOMOutputSpec {
  if (!Array.isArray(spec)) return spec
  const [tag, second, ...rest] = spec as readonly [string, ...unknown[]]
  const hasAttrs = second !== null && typeof second === 'object' && !Array.isArray(second) && !('nodeType' in second)
  return hasAttrs ? [tag, { ...(second as Record<string, unknown>), ...attrs }, ...rest] : [tag, attrs, ...(second === undefined ? [] : [second]), ...rest]
}

/**
 * The clipboard's HTML serializer: the schema's own, but each picture on
 * this site carried as its plan says. `plan` is made each time a copy is
 * serialized (`serializeFragment` with no target); `onPlan` hears it.
 */
export function copySerializer(schema: Schema, plan: (fragment: Fragment) => CopyPlan, onPlan?: (plan: CopyPlan) => void): DOMSerializer {
  const base = DOMSerializer.fromSchema(schema)
  let queue: CopiedPicture[] | null = null
  const image = base.nodes.image
  const nodes = { ...base.nodes }
  if (image) {
    nodes.image = (node: ProseNode) => {
      const spec = image(node)
      const next = queue?.[0]
      if (!next || next.src !== String(node.attrs.src ?? '')) return spec
      queue!.shift()
      return withAttrs(spec, { src: next.dataUrl ?? next.address, [COPIED_FROM]: next.address })
    }
  }
  class PicturesSerializer extends DOMSerializer {
    serializeFragment(fragment: Fragment, options: { document?: Document } = {}, target?: HTMLElement | DocumentFragment) {
      if (target) return super.serializeFragment(fragment, options, target)
      const outer = queue
      const made = plan(fragment)
      queue = made.pictures.slice()
      try {
        return super.serializeFragment(fragment, options)
      } finally {
        queue = outer
        onPlan?.(made)
      }
    }
  }
  return new PicturesSerializer(nodes, base.marks)
}

// The page's address, to read pictures' addresses against.
const pageAddress = () => globalThis.location?.href ?? 'http://localhost/'

function asDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/** Reads one picture on this site as `data:`; `null` when it can't be. */
async function readPicture(address: string): Promise<ReadPicture | null> {
  const blob = await readOwnPicture(address)
  if (!blob) return null
  try {
    return { dataUrl: await asDataUrl(blob), bytes: blob.size }
  } catch {
    return null
  }
}

// The pictures on this site in `fragment`: their full addresses, in document order.
function ownPictures(fragment: Fragment, base: string): string[] {
  const found = new Set<string>()
  fragment.descendants((node) => {
    if (node.type.name !== 'image') return true
    const address = ownAddress(String(node.attrs.src ?? ''), base)
    if (address) found.add(address)
    return false
  })
  return [...found]
}

/** Reads every picture on this site in `fragment`, up to the limit, by full address, for a copy made later (Copy Table). */
export async function readPictures(fragment: Fragment, limit: CopyLimit = copyLimit(navigator.userAgent)): Promise<Map<string, ReadPicture>> {
  const read = new Map<string, ReadPicture>()
  let used = 0
  for (const address of ownPictures(fragment, pageAddress())) {
    if (used >= limit.max) break
    const picture = pictureCache.get(address) ?? (await readPicture(address))
    if (!picture) continue
    read.set(address, picture)
    used += cost(picture, limit)
  }
  return read
}

/**
 * The pictures read ahead, for the whole page (every editor on it), by
 * full address: at most the limit's worth, the one used longest ago let go
 * first. A picture is read as it loads in an editor, and again (or kept)
 * when a selection takes it in or the mouse goes down on it.
 */
export class PictureCache {
  private readonly read = new Map<string, ReadPicture>()
  private readonly reading = new Set<string>()
  private used = 0
  private readonly limit: CopyLimit
  private readonly load: (address: string) => Promise<ReadPicture | null>
  constructor(limit: CopyLimit, load: (address: string) => Promise<ReadPicture | null> = readPicture) {
    this.limit = limit
    this.load = load
  }

  get(address: string): ReadPicture | undefined {
    return this.read.get(address)
  }

  /** Reads the picture at `address` if it isn't yet, or marks it used now. */
  want(address: string) {
    const picture = this.read.get(address)
    if (picture) {
      this.read.delete(address)
      this.read.set(address, picture)
      return
    }
    if (this.reading.has(address)) return
    this.reading.add(address)
    void this.load(address).then((next) => {
      this.reading.delete(address)
      if (next && !this.read.has(address)) this.put(address, next)
    })
  }

  private put(address: string, picture: ReadPicture) {
    const size = cost(picture, this.limit)
    if (size > this.limit.max) return
    for (const [oldest, old] of this.read) {
      if (this.used + size <= this.limit.max) break
      this.read.delete(oldest)
      this.used -= cost(old, this.limit)
    }
    this.read.set(address, picture)
    this.used += size
  }
}

const pictureCache = new PictureCache(copyLimit(globalThis.navigator?.userAgent ?? ''))

// Pictures given for one serialization (withPictures), in place of the
// ones read ahead.
let given: ReadonlyMap<string, ReadPicture> | null = null

/** Runs `serialize` with `pictures` (by full address) as the ones read, for a copy that read its own (Copy Table). */
export function withPictures<T>(pictures: ReadonlyMap<string, ReadPicture>, serialize: () => T): T {
  const outer = given
  given = pictures
  try {
    return serialize()
  } finally {
    given = outer
  }
}

const copyKey = new PluginKey('rich-text-copy')

export type CopyPicturesOptions = {
  /** A copy or cut left pictures out: how many. */
  onLeftOut: (count: number) => void
}

/**
 * The plugin that reads the editor's pictures ahead and serializes a copy
 * with them: see the file's opening.
 */
export function copyPicturesPlugin(schema: Schema, { onLeftOut }: CopyPicturesOptions): Plugin {
  const limit = copyLimit(globalThis.navigator?.userAgent ?? '')
  // A copy or cut is being serialized: its plan says what it left out.
  let copying = false

  // A picture element of the editor's, shown: read it.
  const wantShown = (view: EditorView, image: Element | null) => {
    if (!(image instanceof HTMLImageElement) || !view.dom.contains(image)) return
    const address = ownAddress(image.getAttribute('src') ?? '', pageAddress())
    if (address) pictureCache.want(address)
  }
  const wantSelected = (state: EditorState) => {
    if (state.selection.empty) return
    for (const address of ownPictures(state.selection.content().content, pageAddress())) pictureCache.want(address)
  }

  const serializer = copySerializer(
    schema,
    (fragment) => planCopy(fragment, given ?? pictureCache, limit, pageAddress()),
    (plan) => {
      if (copying && plan.leftOut > 0) onLeftOut(plan.leftOut)
      copying = false
    },
  )
  const startCopy = () => {
    copying = true
    setTimeout(() => (copying = false), 0)
    return false
  }

  return new Plugin({
    key: copyKey,
    view: (view) => {
      // Each picture as it loads (a load doesn't bubble: heard on the way down).
      const loaded = (event: Event) => wantShown(view, event.target as Element | null)
      view.dom.addEventListener('load', loaded, true)
      for (const image of Array.from(view.dom.querySelectorAll('img'))) if (image.complete && image.naturalWidth > 0) wantShown(view, image)
      wantSelected(view.state)
      return {
        update: (next, previous) => {
          if (!next.state.selection.eq(previous.selection)) wantSelected(next.state)
        },
        destroy: () => view.dom.removeEventListener('load', loaded, true),
      }
    },
    props: {
      clipboardSerializer: serializer,
      handleDOMEvents: {
        copy: startCopy,
        cut: startCopy,
        // A drag of a picture: read it as the mouse goes down.
        mousedown: (view, event) => {
          wantShown(view, event.target instanceof Element ? event.target.closest('img') : null)
          return false
        },
      },
    },
  })
}
