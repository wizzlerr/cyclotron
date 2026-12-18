import { inflateRawSync } from 'node:zlib'

// Garmin serves an activity's original file as a zip holding one .fit. Just enough of the zip
// format to get it out: local file headers, stored or deflated entries (no zip64, no encryption).

const LOCAL_HEADER = 0x04034b50
const CENTRAL_HEADER = 0x02014b50

/** The first `.fit` entry of a zip; a bare FIT file passes through. Undefined if neither. */
export function fitFromDownload(bytes: Uint8Array): Uint8Array | undefined {
  if (isFit(bytes)) return bytes
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const sizes = centralSizes(buf)
  let at = 0
  while (at + 30 <= buf.length && buf.readUInt32LE(at) === LOCAL_HEADER) {
    const flags = buf.readUInt16LE(at + 6)
    const method = buf.readUInt16LE(at + 8)
    const nameLen = buf.readUInt16LE(at + 26)
    const extraLen = buf.readUInt16LE(at + 28)
    const name = buf.toString('utf8', at + 30, at + 30 + nameLen)
    const start = at + 30 + nameLen + extraLen
    // With flag bit 3 the sizes are only in the central directory (and a trailing descriptor).
    let size = buf.readUInt32LE(at + 18)
    if (flags & 0x08 || size === 0) size = sizes.get(name) ?? 0
    const data = buf.subarray(start, start + size)
    if (/\.fit$/i.test(name)) {
      const out = method === 0 ? data : method === 8 ? inflateRawSync(data) : undefined
      if (out && isFit(out)) return new Uint8Array(out)
    }
    at = start + size + (flags & 0x08 ? descriptorLength(buf, start + size) : 0)
  }
  return undefined
}

/** FIT header: size 12 or 14, ".FIT" at bytes 8–11. */
function isFit(b: Uint8Array): boolean {
  return (
    b.length > 14 &&
    (b[0] === 12 || b[0] === 14) &&
    b[8] === 0x2e &&
    b[9] === 0x46 &&
    b[10] === 0x49 &&
    b[11] === 0x54
  )
}

/** Compressed size of each entry, from the central directory. */
function centralSizes(buf: Buffer): Map<string, number> {
  const out = new Map<string, number>()
  // End of central directory: signature 0x06054b50 within the last 64 KiB + 22 bytes.
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) !== 0x06054b50) continue
    let at = buf.readUInt32LE(i + 16)
    const count = buf.readUInt16LE(i + 10)
    for (let n = 0; n < count && at + 46 <= buf.length; n++) {
      if (buf.readUInt32LE(at) !== CENTRAL_HEADER) break
      const size = buf.readUInt32LE(at + 20)
      const nameLen = buf.readUInt16LE(at + 28)
      const extraLen = buf.readUInt16LE(at + 30)
      const commentLen = buf.readUInt16LE(at + 32)
      out.set(buf.toString('utf8', at + 46, at + 46 + nameLen), size)
      at += 46 + nameLen + extraLen + commentLen
    }
    break
  }
  return out
}

/** Data descriptor after an entry: 12 bytes, or 16 with its optional signature. */
function descriptorLength(buf: Buffer, at: number): number {
  return at + 4 <= buf.length && buf.readUInt32LE(at) === 0x08074b50 ? 16 : 12
}
