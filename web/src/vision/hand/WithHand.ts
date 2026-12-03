import type { Side } from '../../features/body/side'
import { boxAround, handBox } from '../../features/wrist/handBox'
import { HAND_MIN_SCORE, HAND_POINTS } from '../../features/wrist/handIndex'
import type { Point3D } from '../../geometry/types'
import { MIN_VISIBILITY } from '../../thresholds'
import type { PoseFrame, PoseTracker } from '../PoseTracker'
import type { Box } from '../rtm/rtmImage'
import { HAND } from '../../features/wrist/handIndex'
import type { HandModel, HandPoints } from './HandModel'

const ELBOW = { left: 13, right: 14 } as const
const WRIST = { left: 15, right: 16 } as const
const BODY_POINTS = 33
const unseen = (): Point3D => ({ x: 0, y: 0, z: 0, visibility: 0 })
/** Points the wrist angle needs (hand wrist and knuckles), numbered within the hand. */
const KEY = [HAND.wrist, HAND.indexKnuckle, HAND.middleKnuckle, HAND.littleKnuckle].map((i) => i - BODY_POINTS)
const confident = (hand: HandPoints | null): hand is HandPoints => !!hand && KEY.every((k) => hand[k].score >= HAND_MIN_SCORE)
/**
 * The hand's wrist must sit on the arm's wrist (within this share of the forearm's length), or
 * it's something else: a face next to the hand looked like a hand in a live test.
 */
const WRIST_MATCH = 0.35

/**
 * Adds one hand's 21 points after the body's 33. The hand is followed from frame to frame: it's
 * looked for where it was last frame, so a bent wrist or a moving hand isn't lost; the first look
 * (or after losing it) uses a box made from that arm's elbow and wrist. Hand scores are rescaled
 * so the usual "seen" threshold fits them (see HAND_MIN_SCORE).
 */
export class WithHand implements PoseTracker {
  /** Which arm's hand to find; the app sets it as the measured arm changes. */
  side: Side = 'left'
  private last: { side: Side; box: Box } | null = null

  constructor(
    private readonly body: PoseTracker,
    private readonly hand: HandModel,
  ) {}

  async track(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null> {
    const frame = await this.body.track(video, timestampMs)
    if (!frame) return null
    const w = video.videoWidth
    const h = video.videoHeight
    const elbow = frame.image[ELBOW[this.side]]
    const wrist = frame.image[WRIST[this.side]]
    let points = Array.from({ length: HAND_POINTS }, unseen)
    if (elbow.visibility >= MIN_VISIBILITY && wrist.visibility >= MIN_VISIBILITY) {
      const fromArm = handBox({ x: elbow.x * w, y: elbow.y * h }, { x: wrist.x * w, y: wrist.y * h })
      const followed = this.last?.side === this.side ? this.last.box : null
      const forearm = Math.hypot((wrist.x - elbow.x) * w, (wrist.y - elbow.y) * h)
      const onArm = (hand: HandPoints | null): hand is HandPoints =>
        !!hand && Math.hypot(hand[0].x - wrist.x * w, hand[0].y - wrist.y * h) <= WRIST_MATCH * forearm
      const good = (hand: HandPoints | null): hand is HandPoints => confident(hand) && onArm(hand)
      let found = await this.hand.find(video, followed ?? fromArm, timestampMs)
      // Lost it where it was: look again from the arm.
      if (followed && !good(found)) found = await this.hand.find(video, fromArm, timestampMs)
      this.last = good(found) ? { side: this.side, box: boxAround(found) } : null
      if (onArm(found)) {
        points = found.map((p) => ({ x: p.x / w, y: p.y / h, z: 0, visibility: Math.min(1, (p.score / HAND_MIN_SCORE) * MIN_VISIBILITY) }))
      }
    } else {
      this.last = null
    }
    return { ...frame, image: [...frame.image.slice(0, BODY_POINTS), ...points] }
  }

  lockAt(x: number, y: number): void {
    this.body.lockAt(x, y)
  }

  /** The body tracker and the hand model belong to their own hooks, which close them. */
  dispose(): void {}
}
