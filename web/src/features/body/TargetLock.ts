/** A person's box in picture coordinates (0–1). */
export interface PersonBox {
  x1: number
  y1: number
  x2: number
  y2: number
}

const area = (b: PersonBox) => Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1)

export function overlap(a: PersonBox, b: PersonBox): number {
  const inter = area({ x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), x2: Math.min(a.x2, b.x2), y2: Math.min(a.y2, b.y2) })
  const union = area(a) + area(b) - inter
  return union > 0 ? inter / union : 0
}

/** How likely a box is the patient: big (close to the camera) and near the middle of the picture. */
export function prominence(b: PersonBox): number {
  const off = Math.hypot((b.x1 + b.x2) / 2 - 0.5, (b.y1 + b.y2) / 2 - 0.5)
  return area(b) * (1 - 0.6 * Math.min(1, off / 0.71))
}

const contains = (b: PersonBox, x: number, y: number) => x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2

const best = (items: PersonBox[], score: (b: PersonBox) => number) => {
  let index = -1
  let top = -Infinity
  items.forEach((b, i) => {
    const s = score(b)
    if (s > top) [index, top] = [i, s]
  })
  return { index, score: top }
}

/**
 * Keeps following one person when several are in view. The first pick is the biggest,
 * most central person; after that it follows whoever overlaps their last box, so someone
 * walking past can't take over. A tap picks a person directly.
 */
export class TargetLock {
  private target: PersonBox | null = null
  private missed = 0
  private tap: { x: number; y: number } | null = null

  /**
   * @param minOverlap how much a box must overlap the last one to count as the same person
   * @param patience frames to wait for a briefly hidden patient before picking again (~0.5 s)
   */
  constructor(
    private readonly minOverlap = 0.3,
    private readonly patience = 15,
  ) {}

  /** Index of the patient's box this frame, or -1 if they aren't seen (don't use anyone else). */
  choose(boxes: PersonBox[]): number {
    if (this.tap) {
      const { x, y } = this.tap
      this.tap = null
      const hit = best(boxes, (b) => (contains(b, x, y) ? -area(b) : -Infinity))
      if (hit.score > -Infinity) return this.follow(boxes, hit.index)
    }
    if (this.target) {
      const same = best(boxes, (b) => overlap(b, this.target!))
      if (same.index >= 0 && same.score >= this.minOverlap) return this.follow(boxes, same.index)
      if (++this.missed <= this.patience) return -1
      this.target = null
    }
    const pick = best(boxes, prominence)
    return pick.index >= 0 ? this.follow(boxes, pick.index) : -1
  }

  /** Follow the person at this point (picture coordinates 0–1) from the next frame. */
  lockAt(x: number, y: number): void {
    this.tap = { x, y }
  }

  reset(): void {
    this.target = null
    this.missed = 0
    this.tap = null
  }

  private follow(boxes: PersonBox[], index: number) {
    this.target = boxes[index]
    this.missed = 0
    return index
  }
}
