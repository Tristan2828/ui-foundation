// A long text's change, small whatever the text's size: what the save sent
// as the page goes carries (`saveChange` on an autosaving field), so it
// fits the browser's `keepalive` budget and is finished after the page is
// gone. The backend applies it with `foundation_backend.text_change`
// (`apply_text_change`), and both are checked against one fixture
// (tests/fixtures/text-changes.json).
//
// One edit: where it starts (`at`), how much of the old text goes
// (`remove`), the new words (`insert`), and a CRC-32 of the text before and
// of the text after. It's found from what the two texts share at the start
// and at the end, so typing in one place is a few hundred bytes. Positions
// and checksums are over the texts' UTF-8 bytes, moved out to whole
// characters, so a browser and Python agree on text with emoji. The
// checksum is worked out at once, with nothing to wait for: a page that's
// going runs nothing that waits.

/** One edit of a long text, over its UTF-8 bytes (`textChange`). */
export type TextChange = {
  /** Where the edit starts: a byte offset into the text before, at a whole character. */
  at: number
  /** How many bytes of the text before go, from `at`, ending at a whole character. */
  remove: number
  /** What goes in their place. */
  insert: string
  /** CRC-32 (zlib's, unsigned) of the text before, as UTF-8. */
  beforeCrc32: number
  /** CRC-32 of the text after. */
  afterCrc32: number
}

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })

let table: Uint32Array | undefined

function crcTable(): Uint32Array {
  if (table) return table
  table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
}

function crc32Bytes(bytes: Uint8Array): number {
  const t = crcTable()
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) crc = t[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/** CRC-32 of a text's UTF-8 bytes, as Python's `zlib.crc32(text.encode())`. */
export function crc32(text: string): number {
  return crc32Bytes(encoder.encode(text))
}

// A UTF-8 continuation byte (10xxxxxx): inside a character, never its start.
const inside = (byte: number | undefined) => byte !== undefined && (byte & 0xc0) === 0x80

/** The change that turns `before` into `after`: one edit, between what they share at either end. */
export function textChange(before: string, after: string): TextChange {
  const a = encoder.encode(before)
  const b = encoder.encode(after)
  const most = Math.min(a.length, b.length)
  let start = 0
  while (start < most && a[start] === b[start]) start++
  // Back to the start of the character it stopped in.
  while (start > 0 && inside(a[start])) start--
  let end = 0
  while (end < most - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  // The shared end starts at a whole character in both.
  while (end > 0 && (inside(a[a.length - end]) || inside(b[b.length - end]))) end--
  return {
    at: start,
    remove: a.length - end - start,
    insert: decoder.decode(b.subarray(start, b.length - end)),
    beforeCrc32: crc32Bytes(a),
    afterCrc32: crc32Bytes(b),
  }
}

const LF = 0x0a
const CR = 0x0d

// Whether a cut at `at` leaves whole lines on both sides: at a line's start,
// or at its end, before the line break (`\r\n` is one).
function betweenLines(bytes: Uint8Array, at: number): boolean {
  if (at === 0 || at === bytes.length || bytes[at - 1] === LF) return true
  if (bytes[at] === LF) return bytes[at - 1] !== CR
  return bytes[at] === CR && bytes[at + 1] === LF
}

/**
 * `textChange`, covering whole lines: what the save sent as the page goes
 * carries. A server that can't make the change (another writer saved since)
 * may keep its `insert` as the only copy of those words, and the smallest
 * change starts wherever the two texts first differ: words typed above a
 * line that begins the same way lose their first letters, and a link's
 * address is cut in two. It's applied as any other change is.
 */
export function textChangeByLine(before: string, after: string): TextChange {
  const a = encoder.encode(before)
  const b = encoder.encode(after)
  const most = Math.min(a.length, b.length)
  let start = 0
  while (start < most && a[start] === b[start]) start++
  while (start > 0 && !(betweenLines(a, start) && betweenLines(b, start))) start--
  // Found again from there: a line put above one that begins the same way
  // is then that line alone.
  let end = 0
  while (end < most - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  while (end > 0 && !(betweenLines(a, a.length - end) && betweenLines(b, b.length - end))) end--
  return {
    at: start,
    remove: a.length - end - start,
    insert: decoder.decode(b.subarray(start, b.length - end)),
    beforeCrc32: crc32Bytes(a),
    afterCrc32: crc32Bytes(b),
  }
}

function applied(bytes: Uint8Array, change: TextChange): string | null {
  const { at, remove } = change
  if (!Number.isInteger(at) || !Number.isInteger(remove) || at < 0 || remove < 0 || at + remove > bytes.length) return null
  if (inside(bytes[at]) || inside(bytes[at + remove])) return null
  const insert = encoder.encode(change.insert)
  const next = new Uint8Array(bytes.length - remove + insert.length)
  next.set(bytes.subarray(0, at), 0)
  next.set(insert, at)
  next.set(bytes.subarray(at + remove), at + insert.length)
  if (crc32Bytes(next) !== change.afterCrc32) return null
  return decoder.decode(next)
}

/**
 * `text` with the change made, as the backend's `apply_text_change` does
 * (an app's mocks use it). `changes` is one, or several made against each
 * text the server may have, all ending at the same text. Already that
 * text: returned as it is. A change whose before is `text`: made, and its
 * result checked. Otherwise null: the server's answer is a 409.
 */
export function applyTextChange(text: string, changes: TextChange | readonly TextChange[]): string | null {
  const candidates: readonly TextChange[] = Array.isArray(changes) ? changes : [changes as TextChange]
  const bytes = encoder.encode(text)
  const crc = crc32Bytes(bytes)
  if (candidates.some((change) => change.afterCrc32 === crc && change.beforeCrc32 !== crc)) return text
  for (const change of candidates) {
    if (change.beforeCrc32 !== crc) continue
    const result = applied(bytes, change)
    if (result !== null) return result
  }
  return null
}
