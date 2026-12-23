/** Frames in a row the nose must be seen facing the other way before the remembered facing changes. */
export const SWITCH_FRAMES = 5

/**
 * Which way the person faces, remembered: someone holding a rotation doesn't turn round, but the
 * nose can drop out (live: 48% of an external rotation clip had no facing, none wrong). Keeps the last
 * facing while the nose can't be told, and changes only after the other facing is seen
 * SWITCH_FRAMES times in a row.
 */
export class FacingMemory {
  private facing: 1 | -1 | null = null
  private otherWay = 0

  update(seen: 1 | -1 | null): 1 | -1 | null {
    if (seen === null) return this.facing
    if (this.facing === null || seen === this.facing) {
      this.facing = seen
      this.otherWay = 0
    } else if (++this.otherWay >= SWITCH_FRAMES) {
      this.facing = seen
      this.otherWay = 0
    }
    return this.facing
  }

  reset() {
    this.facing = null
    this.otherWay = 0
  }
}
