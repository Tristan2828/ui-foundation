// Images uploaded into the rich-text editor: pasted, dropped, or picked
// from the toolbar's Image button, each sent through the app's `upload`
// and inserted as `![](url)` where it was put. Only with `upload` given
// (RichTextEditor's prop): without it, the editor handles none of this.
//
// While a file uploads, a placeholder ("Uploading photo.jpg…") shows where
// it will go. The placeholder is a decoration, not part of the document:
// nothing is saved for it, and an autosave mid-upload saves the text as
// it is. It moves with the text around it, and what's typed at the caret
// meanwhile goes after it, as if the image were already there; when the
// upload resolves, the image goes in where it is now and the placeholder
// goes. An image that lands at the end of its line, the caret just after
// it, leaves the caret on a new line under it, so the words typed next
// are a paragraph of their own. If the upload fails, the placeholder goes and `onError` gets the
// reason; if the text around it was deleted meanwhile, the image is
// dropped.
//
// Several files upload at once and go in in the order they came, each
// waiting for the one before it to land or fail.
//
// A picture pasted as `data:` (rich-text-paste.ts) arrives as an image
// node with a stand-in address (`pasted-image:<n>`), its file held here.
// The plugin's appendTransaction swaps each stand-in for a placeholder in
// the same dispatch, so no state the view or a save sees holds one, and
// one undo takes back the whole paste; the image that lands keeps the
// pasted one's description, title and width, and doesn't split its line.
//
// React-free and DOM-free (but the placeholder's element, made only when
// the view draws it), so its rules are unit tested in node
// (tests/rich-text-image-upload.test.ts).
import { Fragment, Slice, type Node as ProseNode } from '@milkdown/kit/prose/model'
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from '@milkdown/kit/prose/state'
import { canSplit, dropPoint } from '@milkdown/kit/prose/transform'
import { Decoration, DecorationSet } from '@milkdown/kit/prose/view'
import { imageRefusal, uploadFailure, type ImageFileRules, type ImageUpload } from '@/lib/image-file'

// What a placeholder's image lands with: a pasted picture's description,
// title and width (`inPlace`: it doesn't split its line).
type Landing = { alt?: string; title?: string; width?: number | null; inPlace?: boolean }
type PlaceholderSpec = { id: number; name: string } & Landing
// Placeholders added; one taken away (a failure); or one replaced by its
// image, at `at` before the image went in, the ones still waiting there
// moved to `after` it, so the images stay in the order the files came.
type UploadAction =
  | { add: (PlaceholderSpec & { pos: number })[] }
  | { remove: number }
  | { land: number; at: number; after: number }

const uploadKey = new PluginKey<DecorationSet>('rich-text-image-upload')

// The placeholder's element: a muted chip with a spinner, never editable.
function placeholderElement(name: string): HTMLElement {
  const chip = document.createElement('span')
  chip.contentEditable = 'false'
  chip.dataset.slot = 'rich-text-image-upload'
  chip.className =
    'mx-0.5 inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 align-middle type-caption text-foreground'
  const spinner = document.createElement('span')
  spinner.setAttribute('aria-hidden', 'true')
  spinner.className = 'inline-block size-3 animate-spin rounded-full border-2 border-current border-r-transparent'
  chip.append(spinner, `Uploading ${name}…`)
  return chip
}

// A placeholder's decoration. `side: -1`: text typed at its spot goes
// after it, where the image will be.
function placeholder({ pos, ...spec }: PlaceholderSpec & { pos: number }): Decoration {
  return Decoration.widget(pos, () => placeholderElement(spec.name), { ...spec, key: `upload-${spec.id}`, side: -1 })
}

type Queued = { id: number; file: File } | { refusal: string }

/**
 * The plugin that holds and draws the placeholders, and swaps pasted
 * pictures' stand-ins for uploads. `options`: the field's upload, read
 * when a paste lands (none: a stand-in is dropped).
 */
export function imageUploadPlugin(options?: () => ImageUploadOptions | undefined): Plugin<DecorationSet> {
  // Uploads to start, from stand-ins swapped: started by the view (or
  // startPastedUploads) once the state holding their placeholders is in.
  const queued: Queued[] = []
  return new Plugin<DecorationSet>({
    key: uploadKey,
    queued,
    options,
    state: {
      init: () => DecorationSet.empty,
      apply: (tr, set) => {
        const mapped = set.map(tr.mapping, tr.doc)
        const action = tr.getMeta(uploadKey) as UploadAction | undefined
        if (!action) return mapped
        if ('add' in action) return mapped.add(tr.doc, action.add.map(placeholder))
        const id = 'remove' in action ? action.remove : action.land
        const rest = mapped.remove(mapped.find(undefined, undefined, (spec: PlaceholderSpec) => spec.id === id))
        if ('remove' in action) return rest
        const at = tr.mapping.map(action.at, -1)
        const waiting = rest.find(at, at).filter((decoration) => decoration.from === at)
        // Made before `remove`, which empties the array it's given.
        const moved = waiting.map((decoration) => placeholder({ ...(decoration.spec as PlaceholderSpec), pos: action.after }))
        return rest.remove(waiting).add(tr.doc, moved)
      },
    },
    appendTransaction: (transactions, _old, state) => {
      if (held.size === 0 || !transactions.some((tr) => tr.docChanged)) return null
      const found: { pos: number; node: ProseNode }[] = []
      state.doc.descendants((node, pos) => {
        if (node.type.name === 'image' && String(node.attrs.src).startsWith(PASTED_IMAGE)) found.push({ pos, node })
      })
      if (found.length === 0) return null
      const rules = options?.()
      const tr = state.tr
      // From the end, so each one's position still holds when it's taken out.
      for (const { pos, node } of [...found].reverse()) tr.delete(pos, pos + node.nodeSize)
      const add: (PlaceholderSpec & { pos: number })[] = []
      for (const { pos, node } of found) {
        const src = String(node.attrs.src)
        const file = held.get(src)
        held.delete(src)
        if (!file || !rules) continue
        const refusal = imageRefusal(file, rules)
        if (refusal) {
          queued.push({ refusal })
          continue
        }
        const id = ++nextId
        const width = typeof node.attrs.width === 'number' ? node.attrs.width : null
        add.push({ id, name: file.name || 'image', pos: tr.mapping.map(pos), alt: String(node.attrs.alt ?? ''), title: String(node.attrs.title ?? ''), width, inPlace: true })
        queued.push({ id, file })
      }
      return tr.setMeta(uploadKey, { add } satisfies UploadAction)
    },
    view: (view) => {
      startPastedUploads(view)
      return { update: (next) => startPastedUploads(next) }
    },
    props: {
      decorations: (state) => uploadKey.getState(state),
    },
  })
}

/**
 * Starts the uploads of pasted pictures whose stand-ins were swapped for
 * placeholders, and says why of any refused. The view calls it after
 * each update; a test calls it on its stand-in view.
 */
export function startPastedUploads(target: UploadTarget) {
  const plugin = uploadKey.get(target.state)
  const queued = plugin?.spec.queued as Queued[] | undefined
  const rules = (plugin?.spec.options as (() => ImageUploadOptions | undefined) | undefined)?.()
  if (!queued || queued.length === 0) return
  const now = queued.splice(0)
  if (!rules) return
  for (const item of now) if ('refusal' in item) rules.onError(item.refusal)
  const uploads = now.filter((item): item is { id: number; file: File } => 'id' in item)
  if (uploads.length > 0) runUploads(target, uploads, rules)
}

/** The uploads in flight: each placeholder's file name and where it is now, in document order. */
export function uploadPlaceholders(state: EditorState): { id: number; name: string; pos: number }[] {
  return placeholders(state).map(({ id, name, pos }) => ({ id, name, pos }))
}

// Each placeholder, with what its image lands with.
function placeholders(state: EditorState): { id: number; name: string; pos: number; landing: Landing }[] {
  const set = uploadKey.getState(state)
  if (!set) return []
  return set
    .find()
    .map((decoration) => {
      const { id, name, alt, title, width, inPlace } = decoration.spec as PlaceholderSpec
      return { id, name, pos: decoration.from, landing: { alt, title, width, inPlace } }
    })
    .sort((a, b) => a.pos - b.pos)
}

function imageNode(state: EditorState, src: string, landing: Landing = {}): ProseNode {
  const type = state.schema.nodes.image
  const attrs: Record<string, unknown> = { src, alt: landing.alt ?? '', title: landing.title ?? '' }
  if (landing.width != null && 'width' in type.spec.attrs!) attrs.width = landing.width
  return type.create(attrs)
}

/** The start of a pasted picture's stand-in address. */
export const PASTED_IMAGE = 'pasted-image:'

// Pasted pictures' files, by their stand-in address, until the plugin
// swaps them.
const held = new Map<string, File>()

/** Holds pasted pictures' files (by stand-in address) for the plugin to upload once the paste is in. */
export function holdPastedImages(images: ReadonlyMap<string, File>) {
  for (const [src, file] of images) held.set(src, file)
}

// Where an image put at `pos` can go: `pos` itself in text, else the
// nearest place that takes inline content (between two blocks, a new
// paragraph there).
function insertPoint(doc: ProseNode, pos: number, image: ProseNode): number {
  return dropPoint(doc, pos, new Slice(Fragment.from(image), 0, 0)) ?? pos
}

// The caret right after an image that just went in at the end of its line
// (nothing typed after it meanwhile) goes on to a new line under it, so
// what's typed next is a paragraph of its own, not words on the image's
// line. Only where a line may be split into two blocks of their own (the
// text's top level, a quote, a callout): in a list item a second
// paragraph would change the list, and a table cell holds one line.
function lineAfterImage(tr: Transaction, after: number) {
  const { selection } = tr
  if (!selection.empty || selection.from !== after) return
  const $after = tr.doc.resolve(after)
  if ($after.parent.type.name !== 'paragraph' || $after.parentOffset !== $after.parent.content.size) return
  if ($after.depth > 1 && !['blockquote', 'callout'].includes($after.node(-1).type.name)) return
  if (!canSplit(tr.doc, after)) return
  tr.split(after)
  tr.setSelection(TextSelection.create(tr.doc, after + 2))
}

// What the files are uploaded into: the editor's view, or a stand-in in
// a test.
export type UploadTarget = {
  readonly state: EditorState
  dispatch: (tr: Transaction) => void
  readonly isDestroyed?: boolean
}

export type ImageUploadOptions = ImageFileRules & {
  upload: ImageUpload
  /** A file refused before upload (its type, its size), or an upload that failed: why. */
  onError: (message: string) => void
}

let nextId = 0

/**
 * Uploads `files` and inserts each as an image: at `at` (a drop's
 * position), or with `at` null in place of the selection (a paste, the
 * toolbar's button). A file refused by type or size never starts; each
 * refusal's reason goes to `onError`. Returns whether any upload started.
 */
export function uploadImages(target: UploadTarget, files: readonly File[], at: number | null, options: ImageUploadOptions): boolean {
  const accepted: File[] = []
  for (const file of files) {
    const refusal = imageRefusal(file, options)
    if (refusal) options.onError(refusal)
    else accepted.push(file)
  }
  if (accepted.length === 0) return false

  const tr = target.state.tr
  if (at === null && !tr.selection.empty) tr.deleteSelection()
  const pos = insertPoint(tr.doc, at ?? tr.selection.from, imageNode(target.state, ''))
  const uploads = accepted.map((file) => ({ id: ++nextId, file }))
  target.dispatch(tr.setMeta(uploadKey, { add: uploads.map(({ id, file }) => ({ id, name: file.name || 'image', pos })) } satisfies UploadAction))
  runUploads(target, uploads, options)
  return true
}

// Uploads each file whose placeholder is in, and puts its image there:
// every upload starts now, and each lands after the one before it.
function runUploads(target: UploadTarget, uploads: readonly { id: number; file: File }[], options: ImageUploadOptions) {
  type Outcome = { src: string } | { error: unknown }
  const settle = (id: number, outcome: Outcome) => {
    if (target.isDestroyed) return
    const placeholder = placeholders(target.state).find((each) => each.id === id)
    if (!placeholder) return
    const next = target.state.tr
    if ('src' in outcome) {
      const image = imageNode(target.state, outcome.src, placeholder.landing)
      const where = insertPoint(next.doc, placeholder.pos, image)
      next.replaceWith(where, where, image)
      const after = next.mapping.map(where, -1) + image.nodeSize
      next.setMeta(uploadKey, { land: id, at: placeholder.pos, after } satisfies UploadAction)
      if (!placeholder.landing.inPlace) lineAfterImage(next, after)
    } else {
      next.setMeta(uploadKey, { remove: id } satisfies UploadAction)
      options.onError(uploadFailure(outcome.error))
    }
    target.dispatch(next)
  }

  let previous = Promise.resolve()
  for (const { id, file } of uploads) {
    const outcome = new Promise<Outcome>((resolve) => resolve(options.upload(file).then((result) => ({ src: result.url ?? result.thumbUrl })))).catch(
      (error: unknown): Outcome => ({ error }),
    )
    previous = previous.then(() => outcome).then((result) => settle(id, result))
  }
}

type TransferLike = { files?: ArrayLike<File> | null; getData?: (type: string) => string } | null

// Whether pasted HTML has words in it, not just an image. Style and
// script blocks and comments aren't words.
function htmlHasText(html: string): boolean {
  const text = html
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;/g, ' ')
  return text.trim().length > 0
}

/**
 * The files a paste uploads: its files, unless it also carries HTML with
 * words in it. An office app copies a picture of the selection along with
 * its text, and that paste is the text. A screenshot, or an image copied
 * from a page (its HTML just the `<img>`), uploads.
 */
export function pastedImages(data: TransferLike): File[] {
  const files = Array.from(data?.files ?? [])
  if (files.length === 0) return []
  const html = data?.getData?.('text/html') ?? ''
  return html && htmlHasText(html) ? [] : files
}

/** The files a drop uploads: every file dropped from outside the editor. */
export function droppedFiles(data: TransferLike): File[] {
  return Array.from(data?.files ?? [])
}
