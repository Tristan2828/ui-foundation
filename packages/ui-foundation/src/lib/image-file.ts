// Images a person picks, pastes or drops, before they're uploaded: which
// files are accepted, and why one isn't, in words. Shared by ImageField
// and the rich-text editor's upload. The upload itself is the app's (an
// `ImageUpload`): the package knows no endpoint and no storage. Before it
// sends a picture, `shrinkImage` redraws it smaller and without its EXIF.

/** What an app's upload resolves to: the stored file's id and its addresses. */
export type ImageUploadResult<Id extends string | number = string> = {
  /** The stored file's id, what the record keeps (ImageField's value): a string, or a number when the app's upload says so. */
  id: Id
  /** A small version for a thumbnail (ImageField shows it). */
  thumbUrl: string
  /**
   * The full-size image, for text (`![](url)` in the rich-text editor).
   * Without it the editor inserts `thumbUrl`.
   */
  url?: string
}

/**
 * The app's upload: sends one file to its own storage and resolves to
 * where it is, or rejects (an `AppError`, an `Error`: its `message` is
 * shown).
 */
export type ImageUpload<Id extends string | number = string> = (file: File) => Promise<ImageUploadResult<Id>>

/** The image types accepted unless a field says otherwise. */
export const DEFAULT_IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']

export type ImageFileRules = {
  /** MIME types, `image/jpeg`; `image/*` for any image. Defaults to `DEFAULT_IMAGE_TYPES`. */
  accept?: readonly string[]
  /** The largest file accepted, in bytes. No limit when unset. */
  maxSize?: number
}

// How a type is named to a person: "JPEG", not "image/jpeg".
const TYPE_NAMES: Record<string, string> = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'image/gif': 'GIF',
  'image/avif': 'AVIF',
  'image/heic': 'HEIC',
  'image/heif': 'HEIF',
  'image/svg+xml': 'SVG',
  'image/bmp': 'BMP',
  'image/tiff': 'TIFF',
  'application/pdf': 'PDF',
}

function typeName(type: string): string {
  if (TYPE_NAMES[type]) return TYPE_NAMES[type]
  if (type === 'image/*') return 'image'
  const subtype = type.split('/')[1] ?? type
  return subtype.replace(/^x-/, '').toUpperCase()
}

// "JPEG, PNG or WebP".
function listOr(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
}

/** A size as a person reads it: "820 KB", "4.2 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  const mb = bytes / (1024 * 1024)
  return `${mb < 10 ? Math.round(mb * 10) / 10 : Math.round(mb)} MB`
}

function accepts(accept: readonly string[], type: string): boolean {
  return accept.some((allowed) => allowed === type || (allowed.endsWith('/*') && type.startsWith(allowed.slice(0, -1))))
}

// Some pickers (Windows, some Android) hand over a HEIC or HEIF photo with
// an empty `type`. Then the name's extension stands in for it, so the file
// is judged as if it had been typed.
const TYPES_BY_EXTENSION: Record<string, string> = {
  heic: 'image/heic',
  heif: 'image/heif',
}

function fileType(file: { type: string; name?: string }): string {
  if (file.type || !file.name) return file.type
  const extension = file.name.split('.').at(-1)?.toLowerCase()
  return (file.name.includes('.') && extension && TYPES_BY_EXTENSION[extension]) || ''
}

/** The `accept` attribute for a file input: `image/jpeg,image/png,image/webp`. */
export function acceptAttribute(accept: readonly string[] = DEFAULT_IMAGE_TYPES): string {
  return accept.join(',')
}

/**
 * Why a file can't be uploaded, as a sentence to show under the field, or
 * null when it can: a type not accepted, or over the size limit. A file
 * with an empty type is judged by its name's extension (`.heic`, `.heif`).
 */
export function imageRefusal(
  file: Pick<File, 'type' | 'size'> & { name?: string },
  rules: ImageFileRules = {},
): string | null {
  const accept = rules.accept ?? DEFAULT_IMAGE_TYPES
  const type = fileType(file)
  if (!accepts(accept, type)) {
    const wanted = listOr(accept.map(typeName))
    const choose = accept.length === 1 && accept[0] === 'image/*' ? 'Choose an image.' : `Choose a ${wanted} image.`
    // A type with a name people know is named; any other file that isn't
    // an image is just that.
    const named = TYPE_NAMES[type] ?? (type.startsWith('image/') ? typeName(type) : null)
    return named ? `That file is ${article(named)} ${named}. ${choose}` : `That file isn't an image. ${choose}`
  }
  if (rules.maxSize !== undefined && file.size > rules.maxSize) {
    return `That image is ${formatBytes(file.size)}. The limit is ${formatBytes(rules.maxSize)}.`
  }
  return null
}

// "a GIF", "an SVG", "an HEIC": by how the name is said, letter by letter
// when it's an acronym.
function article(name: string): 'a' | 'an' {
  const spelled = /^[A-Z][A-Z0-9]+$/.test(name)
  return (spelled ? /^[AEFHILMNORSX]/ : /^[aeiou]/i).test(name) ? 'an' : 'a'
}

export type ShrinkImageOptions = {
  /** The longest edge, in pixels, the picture is drawn at most. Defaults to 2560. A smaller picture is never enlarged. */
  maxEdge?: number
  /** The type it's written as. Defaults to `image/webp`. */
  type?: string
  /** Quality for a lossy type, 0 to 1. Defaults to 0.85. */
  quality?: number
}

/**
 * A picture redrawn before it's uploaded: turned upright from its EXIF
 * orientation, no longer than `maxEdge` on its long edge, and written as
 * `type` (WebP unless asked otherwise). A phone photo of several
 * megabytes becomes a few hundred kilobytes, and a redraw carries no
 * EXIF, so no location. Resolves to the original file, untouched, when
 * the browser can't: it can't read the file as a picture, or can't write
 * the type. A courtesy, not a defence: the server checks what it's sent
 * either way. An app's `ImageUpload` calls it before it sends the file.
 */
export async function shrinkImage(file: File, options: ShrinkImageOptions = {}): Promise<File> {
  const { maxEdge = 2560, type = 'image/webp', quality = 0.85 } = options
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return file
  }
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return file
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
    // A browser that can't write the type hands back a PNG instead.
    if (!blob || blob.type !== type) return file
    return new File([blob], renamed(file.name, type), { type, lastModified: file.lastModified })
  } finally {
    bitmap.close()
  }
}

const EXTENSIONS: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }

// "IMG_0042.HEIC" written as WebP is "IMG_0042.webp".
function renamed(name: string, type: string): string {
  const extension = EXTENSIONS[type] ?? type.split('/')[1] ?? 'img'
  const stem = name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : name
  return `${stem || 'image'}.${extension}`
}

/** What a failed upload says: the rejection's own `message` (an `AppError`'s), else a generic sentence. */
export function uploadFailure(error: unknown, noun = 'image'): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: unknown }).message
    if (typeof message === 'string' && message.trim()) return message
  }
  return `The ${noun} couldn't be uploaded. Try again.`
}
