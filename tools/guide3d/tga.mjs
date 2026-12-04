// Minimal TGA reader and PNG writer (uncompressed 24/32-bit TGA only), for the model conversion.
import { deflateSync } from 'node:zlib'

/** Reads an uncompressed true-colour TGA into RGBA rows, top row first. */
export function readTga(buf) {
  const idLength = buf[0]
  const type = buf[2]
  const width = buf.readUInt16LE(12)
  const height = buf.readUInt16LE(14)
  const bpp = buf[16]
  const topFirst = (buf[17] & 0x20) !== 0
  if (type !== 2 || (bpp !== 24 && bpp !== 32)) throw new Error(`unsupported TGA type ${type} bpp ${bpp}`)
  const step = bpp / 8
  const data = new Uint8Array(width * height * 4)
  let p = 18 + idLength
  for (let row = 0; row < height; row++) {
    const y = topFirst ? row : height - 1 - row
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4
      data[o] = buf[p + 2]
      data[o + 1] = buf[p + 1]
      data[o + 2] = buf[p]
      data[o + 3] = step === 4 ? buf[p + 3] : 255
      p += step
    }
  }
  return { width, height, data }
}

/** Box-filter downscale by an integer factor. */
export function shrink(img, factor) {
  const w = img.width / factor
  const h = img.height / factor
  const data = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 4; c++) {
        let s = 0
        for (let dy = 0; dy < factor; dy++)
          for (let dx = 0; dx < factor; dx++) s += img.data[((y * factor + dy) * img.width + x * factor + dx) * 4 + c]
        data[(y * w + x) * 4 + c] = Math.round(s / (factor * factor))
      }
  return { width: w, height: h, data }
}

const CRC = new Int32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})
const crc32 = (bytes) => {
  let c = -1
  for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}
function chunk(type, body) {
  const out = Buffer.alloc(12 + body.length)
  out.writeUInt32BE(body.length, 0)
  out.write(type, 4, 'ascii')
  body.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length)
  return out
}

/** Encodes RGBA (or RGB when alpha = false) as PNG. */
export function writePng(img, alpha = true) {
  const n = alpha ? 4 : 3
  const raw = Buffer.alloc((img.width * n + 1) * img.height)
  for (let y = 0; y < img.height; y++) {
    raw[y * (img.width * n + 1)] = 0
    for (let x = 0; x < img.width; x++)
      for (let c = 0; c < n; c++) raw[y * (img.width * n + 1) + 1 + x * n + c] = img.data[(y * img.width + x) * 4 + c]
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(img.width, 0)
  head.writeUInt32BE(img.height, 4)
  head[8] = 8
  head[9] = alpha ? 6 : 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}
