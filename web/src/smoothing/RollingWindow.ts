export class RollingWindow {
  private values: number[] = []

  constructor(private readonly size: number) {}

  push(value: number): void {
    if (!Number.isFinite(value)) return
    this.values.push(value)
    if (this.values.length > this.size) this.values.shift()
  }

  median(): number {
    if (this.values.length === 0) return NaN
    const sorted = [...this.values].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  }

  reset(): void {
    this.values = []
  }
}
