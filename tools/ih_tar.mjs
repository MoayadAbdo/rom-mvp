// Reads InterHand2.6M's split image tar on S3 with range requests, so only chosen folders are fetched.
// The tar is cut into 1.9 GB parts; a file can start in one part and end in the next.
// Usage:
//   node tools/ih_tar.mjs map <fps>                       first file in each part
//   node tools/ih_tar.mjs find <fps> <path prefix>        byte range of all files under the prefix
//   node tools/ih_tar.mjs get <fps> <start> <end> <outDir> [path filter regex]   fetch that range and extract .jpg files
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, normalize, isAbsolute } from 'node:path'

const PART = 1_900_000_000
const BASE = (fps) => `https://fb-baas-f32eacb9-8abb-11eb-b2b8-4857dd089e15.s3.amazonaws.com/InterHand2.6M/InterHand2.6M.images.${fps}.fps.v1.0/InterHand2.6M.images.${fps}.fps.v1.0.tar.part`
const PARTS = { 5: 44, 30: 0 }
const partName = (i) => String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26))

async function partCount(fps) {
  if (PARTS[fps]) return PARTS[fps]
  const html = await (await fetch(BASE(fps).replace(/InterHand2[^/]*part$/, 'index.html'))).text()
  return (PARTS[fps] = new Set(html.match(/tar\.part[a-z]{2}/g)).size)
}

/** Bytes [start, end) of the whole tar, across parts. */
async function bytes(fps, start, end) {
  const chunks = []
  for (let at = start; at < end; ) {
    const i = Math.floor(at / PART)
    const from = at - i * PART
    const to = Math.min(end - i * PART, PART) - 1
    for (let tries = 0; ; tries++) {
      try {
        const r = await fetch(BASE(fps) + partName(i), { headers: { Range: `bytes=${from}-${to}` } })
        if (r.status === 416) return Buffer.concat(chunks)
        if (r.status !== 206) throw new Error(`status ${r.status}`)
        const b = Buffer.from(await r.arrayBuffer())
        chunks.push(b)
        at += b.length
        if (b.length < to - from + 1) return Buffer.concat(chunks)
        break
      } catch (e) {
        if (tries > 4) throw e
        await new Promise((res) => setTimeout(res, 2000 * (tries + 1)))
      }
    }
  }
  return Buffer.concat(chunks)
}

const octal = (b) => parseInt(b.toString('latin1').replace(/\0.*$/, '').trim() || '0', 8)
function header(buf, at) {
  if (at + 512 > buf.length) return null
  const h = buf.subarray(at, at + 512)
  if (h.toString('latin1', 257, 262) !== 'ustar') return null
  let sum = 0
  for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : h[i]
  if (sum !== octal(h.subarray(148, 156))) return null
  const name = h.toString('latin1', 0, 100).replace(/\0.*$/, '')
  const prefix = h.toString('latin1', 345, 500).replace(/\0.*$/, '')
  return { name: prefix ? `${prefix}/${name}` : name, size: octal(h.subarray(124, 136)), type: String.fromCharCode(h[156] || 48) }
}

/** The first file header at or after `offset` (whole-tar bytes), and its offset. */
async function fileAt(fps, offset) {
  for (let span = 1 << 16; span <= 1 << 23; span <<= 2) {
    const buf = await bytes(fps, offset, offset + span)
    for (let i = (512 - (offset % 512)) % 512; i + 512 <= buf.length; i += 512) {
      const h = header(buf, i)
      if (h && h.type !== 'L') return { ...h, offset: offset + i }
    }
  }
  return null
}

async function total(fps) {
  const n = await partCount(fps)
  const r = await fetch(BASE(fps) + partName(n - 1), { method: 'HEAD' })
  return (n - 1) * PART + Number(r.headers.get('content-length'))
}

/** Smallest offset whose next file sorts at or after `key` (tar order assumed sorted at the folder level we search). */
async function lowerBound(fps, key, before) {
  let lo = 0
  let hi = await total(fps)
  while (hi - lo > 1 << 20) {
    const mid = Math.floor((lo + hi) / 2 / 512) * 512
    const f = await fileAt(fps, mid)
    if (!f || !before(f.name, key)) hi = mid
    else lo = mid
  }
  return lo
}

async function main() {
  const [cmd, fpsArg, ...rest] = process.argv.slice(2)
  const fps = Number(fpsArg)
  if (cmd === 'map') {
    const n = await partCount(fps)
    for (let i = 0; i < n; i++) {
      const f = await fileAt(fps, i * PART)
      console.log(partName(i), f?.name)
    }
  } else if (cmd === 'sample') {
    // Folder (up to the sequence) every <step> bytes from <start> to <end>: where each sequence lies.
    const [start, end, step] = rest.map(Number)
    const offsets = []
    for (let at = start; at < end; at += step) offsets.push(at)
    const out = new Array(offsets.length)
    let next = 0
    await Promise.all(
      Array.from({ length: 16 }, async () => {
        while (next < offsets.length) {
          const k = next++
          const f = await fileAt(fps, offsets[k])
          out[k] = f ? { offset: f.offset, seq: f.name.split('/').slice(2, 5).join('/') } : null
        }
      }),
    )
    let last = ''
    for (const o of out) {
      if (o && o.seq !== last) console.log(o.offset, o.seq)
      if (o) last = o.seq
    }
  } else if (cmd === 'refine') {
    // Bisect between samples of a 'sample' map (made with <start> <step>) until <least> bytes apart,
    // finding folders the coarse samples skipped. Prints every sample: position, header offset, folder.
    const [mapFile, startArg, stepArg, leastArg] = rest
    const [start, step, least] = [startArg, stepArg, leastArg].map(Number)
    const lines = (await import('node:fs')).readFileSync(mapFile, 'utf8').trim().split('\n').map((l) => l.split(' '))
    const samples = new Map()
    const seqAt = async (pos) => {
      if (!samples.has(pos)) {
        const f = await fileAt(fps, pos)
        samples.set(pos, f ? { offset: f.offset, seq: f.name.split('/').slice(2, 5).join('/') } : { offset: pos, seq: '' })
      }
      return samples.get(pos).seq
    }
    const jobs = []
    for (let i = 1; i < lines.length; i++) {
      const hi = start + Math.floor((Number(lines[i][0]) - start) / step) * step
      samples.set(hi, { offset: Number(lines[i][0]), seq: lines[i][1] })
      samples.set(hi - step, samples.get(hi - step) ?? { offset: hi - step, seq: lines[i - 1][1] })
      jobs.push([hi - step, hi])
    }
    const bisect = async (lo, hi) => {
      if (hi - lo <= least) return
      const mid = lo + Math.floor((hi - lo) / 2 / 512) * 512
      const [a, m, b] = [await seqAt(lo), await seqAt(mid), await seqAt(hi)]
      if (m !== a) await bisect(lo, mid)
      if (m !== b) await bisect(mid, hi)
    }
    let next = 0
    await Promise.all(Array.from({ length: 16 }, async () => { while (next < jobs.length) { const [lo, hi] = jobs[next++]; await bisect(lo, hi) } }))
    for (const [pos, s] of [...samples].sort((p, q) => p[0] - q[0])) console.log(pos, s.offset, s.seq)
  } else if (cmd === 'at') {
    console.log(await fileAt(fps, Number(rest[0])))
  } else if (cmd === 'scan') {
    // Walk headers from an offset for a number of files, print folder changes.
    let at = Number(rest[0])
    const limit = Number(rest[1] ?? 1e9)
    const end = Number(rest[2] ?? Infinity)
    let last = ''
    let buf = Buffer.alloc(0)
    let bufStart = at
    for (let k = 0; k < limit && at < end; k++) {
      if (at + 512 > bufStart + buf.length) {
        buf = await bytes(fps, at, at + (1 << 24))
        bufStart = at
        if (buf.length < 512) break
      }
      const h = header(buf, at - bufStart)
      if (!h) {
        if (buf.subarray(at - bufStart, at - bufStart + 512).every((x) => x === 0)) { at += 512; continue }
        console.log('lost at', at)
        break
      }
      const folder = h.name.split('/').slice(0, -1).join('/')
      if (folder !== last) {
        console.log(at, folder)
        last = folder
      }
      at += 512 + Math.ceil(h.size / 512) * 512
    }
    console.log('end', at)
  } else if (cmd === 'get') {
    const [start, end, outDir, filter] = rest
    const re = filter ? new RegExp(filter) : null
    const buf = await bytes(fps, Number(start), Number(end))
    let at = (512 - (Number(start) % 512)) % 512
    let n = 0
    while (at + 512 <= buf.length) {
      const h = header(buf, at)
      if (!h) {
        at += 512
        continue
      }
      const data = buf.subarray(at + 512, at + 512 + h.size)
      at += 512 + Math.ceil(h.size / 512) * 512
      if (h.type !== '0' || !h.name.endsWith('.jpg') || data.length < h.size) continue
      if (re && !re.test(h.name)) continue
      const rel = normalize(h.name)
      if (isAbsolute(rel) || rel.split('/').includes('..')) throw new Error(`unsafe path ${h.name}`)
      const file = join(outDir, rel)
      mkdirSync(join(file, '..'), { recursive: true })
      writeFileSync(file, data)
      n++
    }
    console.log(`wrote ${n} files from ${buf.length} bytes`)
  }
}

main()
