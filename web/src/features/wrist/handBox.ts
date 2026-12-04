import type { Box } from '../../vision/rtm/rtmImage'

type Point = { x: number; y: number; score?: number }

/**
 * First look, from the body model's elbow and wrist (pixels): a square a bit past the wrist,
 * big enough to hold the hand even with the wrist bent 90° to either side (the hand is about
 * 0.75 of the forearm long; the model pads the box by 1.25).
 */
const CENTER_PAST_WRIST = 0.2
const SIZE = 1.3

export function handBox(elbow: Point, wrist: Point): Box {
  const dx = wrist.x - elbow.x
  const dy = wrist.y - elbow.y
  const side = SIZE * Math.hypot(dx, dy)
  const cx = wrist.x + CENTER_PAST_WRIST * dx
  const cy = wrist.y + CENTER_PAST_WRIST * dy
  return { x1: cx - side / 2, y1: cy - side / 2, x2: cx + side / 2, y2: cy + side / 2, score: 1 }
}

/**
 * First look when the forearm points at the camera: the elbow hides behind the hand, so the forearm
 * looks too short to size the box. The upper arm hangs by the side, so the shoulder → wrist distance
 * stands in for its length; a fist seen end-on is about half of it.
 */
const END_ON_SIZE = 0.8

export function endOnHandBox(shoulder: Point, wrist: Point): Box {
  const side = END_ON_SIZE * Math.hypot(wrist.x - shoulder.x, wrist.y - shoulder.y)
  return { x1: wrist.x - side / 2, y1: wrist.y - side / 2, x2: wrist.x + side / 2, y2: wrist.y + side / 2, score: 1 }
}

/** How much room to leave around the hand found last frame, for it to move before the next one. */
const FOLLOW_MARGIN = 1.2

/** Square around a hand found last frame (pixels), so a bent or moving hand stays inside. */
export function boxAround(points: Point[]): Box {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  const side = FOLLOW_MARGIN * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  return { x1: cx - side / 2, y1: cy - side / 2, x2: cx + side / 2, y2: cy + side / 2, score: 1 }
}
