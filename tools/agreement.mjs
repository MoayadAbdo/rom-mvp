// Agreement numbers shared by the scoring tools.

const finite = (xs) => xs.filter(Number.isFinite)
export const median = (xs) => {
  const f = finite(xs).sort((a, b) => a - b)
  return f.length ? f[f.length >> 1] : NaN
}
export const share = (xs, f) => (xs.length ? xs.filter(f).length / xs.length : NaN)
export const fmt = (x, digits = 1) => (Number.isFinite(x) ? x.toFixed(digits) : '-')
export const pct = (x) => (Number.isFinite(x) ? `${Math.round(100 * x)}%` : '-')

/**
 * ICC(2,1): two-way random effects, absolute agreement, one measurement (Shrout & Fleiss).
 * rows = one per subject (here: a picture or a clip), each with the same number of measurements.
 */
export function icc21(rows) {
  const n = rows.length
  const k = rows[0]?.length ?? 0
  if (n < 3 || k < 2) return NaN
  const all = rows.flat()
  const mean = all.reduce((a, b) => a + b, 0) / all.length
  const rowMeans = rows.map((r) => r.reduce((a, b) => a + b, 0) / k)
  const colMeans = Array.from({ length: k }, (_, j) => rows.reduce((a, r) => a + r[j], 0) / n)
  const ssRows = k * rowMeans.reduce((a, m) => a + (m - mean) ** 2, 0)
  const ssCols = n * colMeans.reduce((a, m) => a + (m - mean) ** 2, 0)
  const ssTotal = all.reduce((a, x) => a + (x - mean) ** 2, 0)
  const msRows = ssRows / (n - 1)
  const msCols = ssCols / (k - 1)
  const msError = (ssTotal - ssRows - ssCols) / ((n - 1) * (k - 1))
  return (msRows - msError) / (msRows + (k - 1) * msError + (k * (msCols - msError)) / n)
}
