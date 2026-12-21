/** How many times a file is asked for, and the wait before each new try (it doubles). */
export interface Retries {
  tries: number
  waitMs: number
}

/**
 * A file's bytes, asking again after a failed download (a first visit's download sometimes fails
 * once). Throws the last failure after the last try.
 */
export async function fetchWithRetries(
  url: string,
  { tries, waitMs }: Retries,
  get: (url: string) => Promise<Response> = (u) => fetch(u),
  wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<ArrayBuffer> {
  let last: unknown = null
  for (let i = 0; i < tries; i++) {
    if (i > 0) await wait(waitMs * 2 ** (i - 1))
    try {
      const response = await get(url)
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
      return await response.arrayBuffer()
    } catch (e) {
      last = e
    }
  }
  throw last
}
