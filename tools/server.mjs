// Local-only test helper: serves test pictures and saves results sent by the harness page.
// Usage: node server.mjs <dataDir> <outDir>
import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, normalize, extname, basename } from 'node:path'

const [dataDir, outDir] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true })
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' }

createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  const url = new URL(req.url, 'http://localhost')

  if (req.method === 'GET' && url.pathname.startsWith('/data/')) {
    const rel = normalize(decodeURIComponent(url.pathname.slice(6))).replace(/^(\.\.[/\\])+/, '')
    const file = join(dataDir, rel)
    if (!file.startsWith(dataDir) || !existsSync(file)) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' })
    return createReadStream(file).pipe(res)
  }

  if (req.method === 'POST' && url.pathname.startsWith('/results/')) {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      writeFileSync(join(outDir, `${basename(url.pathname)}.json`), body)
      res.writeHead(204).end()
    })
    return
  }

  res.writeHead(404).end()
}).listen(5199, '127.0.0.1')
