export type OnProgress = (fraction: number) => void

/** Downloads model files together, reporting overall progress (0–1). */
export async function fetchModels(urls: string[], onProgress?: OnProgress): Promise<Uint8Array[]> {
  const loaded = urls.map(() => 0)
  const totals = urls.map(() => 0)
  const report = () => {
    const total = totals.reduce((a, b) => a + b, 0)
    if (total) onProgress?.(Math.min(1, loaded.reduce((a, b) => a + b, 0) / total))
  }

  return Promise.all(
    urls.map(async (url, i) => {
      const response = await fetch(url)
      if (!response.ok || !response.body) throw new Error(`${url}: HTTP ${response.status}`)
      totals[i] = Number(response.headers.get('content-length')) || 0
      const reader = response.body.getReader()
      const chunks: Uint8Array[] = []
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        loaded[i] += value.length
        report()
      }
      const bytes = new Uint8Array(loaded[i])
      let offset = 0
      for (const chunk of chunks) {
        bytes.set(chunk, offset)
        offset += chunk.length
      }
      return bytes
    }),
  )
}
