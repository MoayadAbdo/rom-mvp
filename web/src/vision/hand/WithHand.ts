import type { Side } from '../../features/body/side'
import { boxAround, endOnHandBox, handBox } from '../../features/wrist/handBox'
import { END_ON_MIN_SCORE, HAND_MIN_SCORE, HAND_POINTS } from '../../features/wrist/handIndex'
import type { Point3D } from '../../geometry/types'
import { MIN_VISIBILITY } from '../../thresholds'
import type { HandFrame, PoseFrame, PoseTracker } from '../PoseTracker'
import type { Box } from '../rtm/rtmImage'
import { HAND } from '../../features/wrist/handIndex'
import type { FoundHand, HandFinder, HandModel } from './HandModel'

const SHOULDER = { left: 11, right: 12 } as const
const ELBOW = { left: 13, right: 14 } as const
const WRIST = { left: 15, right: 16 } as const
const BODY_POINTS = 33
const unseen = (): Point3D => ({ x: 0, y: 0, z: 0, visibility: 0 })
/**
 * Points that must be sure to follow the hand, numbered within the hand: the wrist angle's (hand
 * wrist and knuckles), or just the knuckles end-on, where the wrist hides behind the fist.
 */
const KNUCKLES = [HAND.indexKnuckle, HAND.middleKnuckle, HAND.littleKnuckle].map((i) => i - BODY_POINTS)
const KEY = [HAND.wrist - BODY_POINTS, ...KNUCKLES]
/** Hand score that counts as seen (see HAND_MIN_SCORE and END_ON_MIN_SCORE). */
const minScore = (endOn: boolean) => (endOn ? END_ON_MIN_SCORE : HAND_MIN_SCORE)
const confident = (hand: FoundHand | null, endOn: boolean): hand is FoundHand =>
  !!hand && (endOn ? KNUCKLES : KEY).every((k) => hand.points[k].score >= minScore(endOn))
/** Wrist → middle knuckle, in pixels. */
const handLength = ({ points: p }: FoundHand) => Math.hypot(p[9].x - p[0].x, p[9].y - p[0].y)
/**
 * The hand's wrist must sit on the arm's wrist (within this share of the arm part sizing the box:
 * the forearm, or shoulder → wrist end-on), or it's something else: a face next to the hand looked
 * like a hand in a live test. On 51 COCO hands bent over 40°, 95% of real hands were within
 * 0.47 (0.35 dropped 1 in 10).
 */
const WRIST_MATCH = 0.5
/**
 * With no arm in view (a close-up of the hand, for fingers), a hand found in the middle of the
 * picture is only taken if it's clear (wrist and knuckles seen, and most other points: side-on, the
 * far fingers hide) and big: wrist → middle knuckle at least this share of the picture height (the
 * finger setups ask for 0.12), so a face or a far hand isn't taken.
 */
const CLOSE_UP_MIN_SIZE = 0.1
const CLOSE_UP_MIN_SEEN = 0.75
const clearCloseUp = (hand: FoundHand | null, h: number): hand is FoundHand =>
  confident(hand, false) &&
  hand.points.filter((p) => p.score >= HAND_MIN_SCORE).length >= CLOSE_UP_MIN_SEEN * hand.points.length &&
  handLength(hand) >= CLOSE_UP_MIN_SIZE * h

/** The found hand whose centre is nearest a point, if it's within reach. */
export function nearest(boxes: Box[], at: { x: number; y: number }, reach: number): Box | null {
  const centre = (b: Box) => ({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 })
  const ranked = boxes.map((b) => ({ b, d: Math.hypot(centre(b).x - at.x, centre(b).y - at.y) })).sort((p, q) => p.d - q.d)
  return ranked.length && ranked[0].d <= reach ? ranked[0].b : null
}

/** The biggest hand found (nearest the camera), for a close-up with no arm in view. */
export const biggest = (boxes: Box[]): Box | null =>
  boxes.length ? boxes.reduce((p, q) => ((q.x2 - q.x1) * (q.y2 - q.y1) > (p.x2 - p.x1) * (p.y2 - p.y1) ? q : p)) : null

/** With the hand finder, a found hand only has to be sure of its wrist and knuckles, and not tiny (a far hand). */
const CLOSE_UP_LEAST = 0.05
const closeUpHand = (hand: FoundHand | null, h: number): hand is FoundHand => confident(hand, false) && handLength(hand) >= CLOSE_UP_LEAST * h

/** A square in the middle of the picture, as tall as the picture: where a close-up hand is. */
const middleOf = (w: number, h: number): Box => {
  const side = Math.min(w, h)
  return { x1: (w - side) / 2, y1: (h - side) / 2, x2: (w + side) / 2, y2: (h + side) / 2, score: 1 }
}

/**
 * Adds one hand's 21 points after the body's 33. The hand is followed from frame to frame: it's
 * looked for where it was last frame, so a bent wrist or a moving hand isn't lost. The first look
 * (or after losing it) asks the hand finder: the hand nearest that arm's wrist, or, with no arm in
 * view (fingers, close to the camera), the biggest hand. Without a finder, or when it finds none near
 * the wrist, a box made from the arm's elbow and wrist is used (shoulder and wrist when the forearm
 * points at the camera). Hand scores are rescaled so the usual "seen" threshold fits them (see
 * HAND_MIN_SCORE and END_ON_MIN_SCORE).
 */
export class WithHand implements PoseTracker {
  /** Which arm's hand to find; the app sets it as the measured arm changes. */
  side: Side = 'left'
  /** Forearm pointing at the camera (forearm rotation): the elbow hides behind the hand. */
  endOn = false
  /** Finger movements: with no arm in view, look for a big, clear hand in the middle of the picture. */
  lookWithoutArm = false
  private last: { side: Side; endOn: boolean; box: Box } | null = null

  constructor(
    private readonly body: PoseTracker,
    private readonly hand: HandModel,
    /** Finds hands anywhere in the picture; used only when the hand isn't being followed. */
    private readonly finder?: HandFinder,
  ) {}

  async track(video: HTMLVideoElement, timestampMs: number): Promise<PoseFrame | null> {
    const frame = await this.body.track(video, timestampMs)
    const w = video.videoWidth
    const h = video.videoHeight
    const endOn = this.endOn
    const body = frame?.image.slice(0, BODY_POINTS) ?? Array.from({ length: BODY_POINTS }, unseen)
    // The arm part the first look is made from: elbow → wrist, or shoulder → wrist seen end-on.
    const from = body[(endOn ? SHOULDER : ELBOW)[this.side]]
    const wrist = body[WRIST[this.side]]
    const followed = this.last?.side === this.side && this.last.endOn === endOn ? this.last.box : null
    const remember = (hand: FoundHand | null, ok: boolean) => {
      this.last = ok && hand ? { side: this.side, endOn, box: boxAround(hand.points) } : null
    }
    let points = Array.from({ length: HAND_POINTS }, unseen)
    let facts: HandFrame | undefined
    const keep = ({ points: found, ...rest }: FoundHand) => {
      const least = minScore(endOn)
      // z = 0: picture points are flat. It isn't depth; the model's 3D guess stays in its own space (facts.world).
      points = found.map((p) => ({ x: p.x / w, y: p.y / h, z: 0, visibility: Math.min(1, (p.score / least) * MIN_VISIBILITY) }))
      facts = rest
    }
    if (this.lookWithoutArm && this.finder) {
      // A close-up of the hand (fingers, the hand test): the arm doesn't matter, and this close the
      // forearm points at the camera and looks too short to tell whether a hand is on it.
      let found = followed ? await this.hand.find(video, followed, timestampMs) : null
      if (!closeUpHand(found, h)) {
        const box = this.measuredHand(await this.handsFound(video, w, h), body, w, h)
        found = box ? await this.hand.find(video, box, timestampMs) : null
      }
      remember(found, closeUpHand(found, h))
      if (closeUpHand(found, h)) keep(found)
    } else if (from.visibility >= MIN_VISIBILITY && wrist.visibility >= MIN_VISIBILITY) {
      const a = { x: from.x * w, y: from.y * h }
      const b = { x: wrist.x * w, y: wrist.y * h }
      const fromArm = endOn ? endOnHandBox(a, b) : handBox(a, b)
      const armPart = Math.hypot(b.x - a.x, b.y - a.y)
      const onArm = (hand: FoundHand | null): hand is FoundHand =>
        !!hand && Math.hypot(hand.points[0].x - b.x, hand.points[0].y - b.y) <= WRIST_MATCH * armPart
      const good = (hand: FoundHand | null): hand is FoundHand => confident(hand, endOn) && onArm(hand)
      let found = followed ? await this.hand.find(video, followed, timestampMs) : null
      // Not following it (or lost it): the found hand nearest this wrist, else (or if that hand
      // turns out not to be on this arm) the box from the arm.
      if (!good(found)) {
        const near = nearest(await this.handsFound(video, w, h), b, armPart)
        found = await this.hand.find(video, near ?? fromArm, timestampMs)
        if (near && !good(found)) found = await this.hand.find(video, fromArm, timestampMs)
      }
      remember(found, good(found))
      if (onArm(found)) keep(found)
    } else if (followed) {
      // The arm (or the whole body) can leave the picture when the hand comes close to the camera,
      // as for fingers: keep following the hand found before. Finding it the first time needs the arm.
      const found = await this.hand.find(video, followed, timestampMs)
      remember(found, confident(found, endOn))
      if (confident(found, endOn)) keep(found)
    } else if (this.lookWithoutArm) {
      const box = this.finder ? biggest(await this.handsFound(video, w, h)) : middleOf(w, h)
      const found = box ? await this.hand.find(video, box, timestampMs) : null
      remember(found, clearCloseUp(found, h))
      if (clearCloseUp(found, h)) keep(found)
    } else {
      this.last = null
    }
    if (!frame && !this.last) return null
    return { ...(frame ?? { people: 0 }), image: [...body, ...points], ...(facts ? { hand: facts } : {}) }
  }

  /**
   * Of the hands found close up, the one on the measured side: nearest that side's wrist when the
   * body model sees it, else the biggest hand not on the other wrist (a hand that is plainly the
   * other one is still returned when it's all there is, so the app can say which hand to use).
   */
  private measuredHand(boxes: Box[], body: Point3D[], w: number, h: number): Box | null {
    const seen = (p: Point3D) => p.visibility >= MIN_VISIBILITY
    const px = (p: Point3D) => ({ x: p.x * w, y: p.y * h })
    const same = body[WRIST[this.side]]
    const other = body[WRIST[this.side === 'left' ? 'right' : 'left']]
    if (seen(same)) return nearest(boxes, px(same), h) ?? biggest(boxes)
    if (seen(other)) {
      const otherHand = nearest(boxes, px(other), 0.15 * h)
      return biggest(boxes.filter((b) => b !== otherHand)) ?? otherHand
    }
    return biggest(boxes)
  }

  private handsFound(video: HTMLVideoElement, w: number, h: number): Promise<Box[]> {
    return this.finder ? this.finder.findAll(video, w, h) : Promise.resolve([])
  }

  lockAt(x: number, y: number): void {
    this.body.lockAt(x, y)
  }

  /** The body tracker and the hand model belong to their own hooks, which close them. */
  dispose(): void {}
}
