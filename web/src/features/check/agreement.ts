/** Agreement between the app and a reference (goniometer), and between repeated measurements. */

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const sd = (xs: number[]) => {
  const m = mean(xs)
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1))
}

/**
 * ICC(2,1), two-way random effects, absolute agreement, single measurement (Shrout & Fleiss).
 * rows = people (or arms), columns = raters or repeats. Null with fewer than 2 rows or no spread.
 */
export function icc21(rows: number[][]): number | null {
  const n = rows.length
  const k = rows[0]?.length ?? 0
  if (n < 2 || k < 2 || rows.some((r) => r.length !== k)) return null
  const grand = mean(rows.flat())
  const rowMeans = rows.map(mean)
  const colMeans = Array.from({ length: k }, (_, j) => mean(rows.map((r) => r[j])))
  const ssRows = k * rowMeans.reduce((a, m) => a + (m - grand) ** 2, 0)
  const ssCols = n * colMeans.reduce((a, m) => a + (m - grand) ** 2, 0)
  const ssTotal = rows.flat().reduce((a, x) => a + (x - grand) ** 2, 0)
  const ssError = ssTotal - ssRows - ssCols
  const msRows = ssRows / (n - 1)
  const msCols = ssCols / (k - 1)
  const msError = ssError / ((n - 1) * (k - 1))
  const denominator = msRows + (k - 1) * msError + (k * (msCols - msError)) / n
  return denominator > 0 ? (msRows - msError) / denominator : null
}

export interface Pair {
  app: number
  reference: number
}

export interface Agreement {
  count: number
  /** Average of app − reference: positive = the app reads high. */
  bias: number
  meanError: number
  worstError: number
  /** Share of readings within 9° of the reference (the requirement). */
  within9: number
  /** Bland–Altman 95% limits of agreement: bias ± 1.96 SD of the differences. */
  limits: [number, number] | null
  /** App vs reference as two raters. */
  icc: number | null
}

export function agreement(pairs: Pair[]): Agreement | null {
  if (!pairs.length) return null
  const diffs = pairs.map((p) => p.app - p.reference)
  const bias = mean(diffs)
  const spread = diffs.length > 1 ? sd(diffs) : null
  return {
    count: pairs.length,
    bias,
    meanError: mean(diffs.map(Math.abs)),
    worstError: Math.max(...diffs.map(Math.abs)),
    within9: diffs.filter((d) => Math.abs(d) < 9).length / diffs.length,
    limits: spread === null ? null : [bias - 1.96 * spread, bias + 1.96 * spread],
    icc: icc21(pairs.map((p) => [p.app, p.reference])),
  }
}
