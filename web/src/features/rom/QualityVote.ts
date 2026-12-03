/**
 * Position is only "bad" when most recent frames agree (DIGITS: 60% of the last 5),
 * so a single jittery frame can't restart a hold.
 */
export class QualityVote {
  private recent: boolean[] = []

  constructor(
    private readonly window = 5,
    private readonly failShare = 0.6,
  ) {}

  /** Feed this frame's position check. Returns the agreed result. */
  update(ok: boolean): boolean {
    this.recent.push(ok)
    if (this.recent.length > this.window) this.recent.shift()
    const bad = this.recent.filter((r) => !r).length
    return bad < this.failShare * this.recent.length
  }

  /** The agreed result so far, without adding a frame (true until enough frames say otherwise). */
  current(): boolean {
    const bad = this.recent.filter((r) => !r).length
    return bad < this.failShare * this.recent.length || this.recent.length === 0
  }

  reset(): void {
    this.recent = []
  }
}
